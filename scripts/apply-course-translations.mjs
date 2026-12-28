import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { Client } = require("pg");

function resolveSafeDatabaseTarget() {
  const envFile = {};
  if (fs.existsSync(".env")) {
    for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) envFile[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
    }
  }
  const procUrl = process.env.DATABASE_URL?.trim();
  const fileUrl = envFile.DATABASE_URL?.trim();

  if (procUrl && fileUrl && procUrl !== fileUrl) {
    throw new Error("Ambiguous target database: process.env.DATABASE_URL differs from .env DATABASE_URL.");
  }
  const urlString = procUrl || fileUrl;
  if (!urlString) {
    throw new Error("No DATABASE_URL found in process environment or .env.");
  }

  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new Error("Invalid DATABASE_URL format.");
  }
  return {
    connectionString: urlString,
    targetHost: parsed.hostname,
    targetDatabase: parsed.pathname.replace(/^\//, "") || "(default)",
  };
}

const confirm = process.argv.includes("--confirm");
const filePath = path.join(process.cwd(), "content", "drafts", "course-translations-review.json");
const pkg = JSON.parse(fs.readFileSync(filePath, "utf8"));
const preservedSet = new Set(pkg.existingTranslatedCoursesPreserved || []);
const dbTarget = resolveSafeDatabaseTarget();

const client = new Client({ connectionString: dbTarget.connectionString });
await client.connect();

let updated = 0;
let skipped = 0;

try {
  if (confirm) await client.query("BEGIN");

  for (const item of pkg.coursesPendingTranslationReview) {
    if (preservedSet.has(item.slug)) {
      skipped += 1;
      continue;
    }
    const res = await client.query(
      `SELECT id, title, description, content, "localeContent" FROM "Course" WHERE slug = $1 LIMIT 1`,
      [item.slug]
    );
    if (res.rows.length === 0) {
      skipped += 1;
      continue;
    }
    const row = res.rows[0];
    const lc = row.localeContent && typeof row.localeContent === "object" ? { ...row.localeContent } : {};

    // Non-destructive merge: only fill missing ur/ar fields, never overwrite existing non-empty values
    lc.title = {
      en: lc.title?.en || row.title || item.en.title,
      ur: lc.title?.ur || item.ur.title,
      ar: lc.title?.ar || item.ar.title,
    };
    lc.description = {
      en: lc.description?.en || row.description || item.en.description,
      ur: lc.description?.ur || item.ur.description,
      ar: lc.description?.ar || item.ar.description,
    };
    const urContent = [...item.ur.outcomes, ...item.ur.curriculum].join("\n");
    const arContent = [...item.ar.outcomes, ...item.ar.curriculum].join("\n");
    lc.content = {
      en: lc.content?.en || row.content || "",
      ur: lc.content?.ur || urContent,
      ar: lc.content?.ar || arContent,
    };

    updated += 1;
    if (confirm) {
      await client.query(`UPDATE "Course" SET "localeContent" = $1::jsonb, "updatedAt" = NOW() WHERE id = $2`, [
        JSON.stringify(lc),
        row.id,
      ]);
    }
  }

  if (confirm) await client.query("COMMIT");
} catch (err) {
  if (confirm) await client.query("ROLLBACK").catch(() => {});
  throw err;
} finally {
  await client.end();
}

console.log(
  JSON.stringify({
    mode: confirm ? "APPLIED_NON_DESTRUCTIVE" : "DRY_RUN",
    targetHost: dbTarget.targetHost,
    targetDatabase: dbTarget.targetDatabase,
    coursesTargeted: pkg.coursesPendingTranslationReview.length,
    updatedOrEligible: updated,
    skipped,
  })
);
