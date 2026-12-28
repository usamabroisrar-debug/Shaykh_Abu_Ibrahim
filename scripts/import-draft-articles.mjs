import crypto from "node:crypto";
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
const draftsPath = path.join(process.cwd(), "content", "drafts", "articles-editorial-drafts.json");
const data = JSON.parse(fs.readFileSync(draftsPath, "utf8"));
const dbTarget = resolveSafeDatabaseTarget();

const client = new Client({ connectionString: dbTarget.connectionString });
await client.connect();

let wouldInsert = 0;
let skippedExisting = 0;

try {
  if (confirm) await client.query("BEGIN");

  for (const article of data.articles) {
    if (article.status !== "DRAFT") {
      throw new Error(`Refusing non-DRAFT article status for slug: ${article.slug}`);
    }
    const existing = await client.query(`SELECT id FROM "Blog" WHERE slug = $1 LIMIT 1`, [article.slug]);
    if (existing.rows.length > 0) {
      skippedExisting += 1;
      continue;
    }
    wouldInsert += 1;
    if (confirm) {
      const id = `draft_${crypto.randomUUID()}`;
      const body = `${article.content}\n\n## Outline\n${article.h2Outline.map((h) => `- ${h}`).join("\n")}\n\n## References (Pending Scholar Review)\n${article.references.map((r) => `- ${r}`).join("\n")}`;
      const localeContent = {
        title: { en: article.h1 },
        excerpt: { en: article.metaDescription },
        content: { en: body },
        seoTitle: { en: article.seoTitle },
        seoDescription: { en: article.metaDescription },
        primaryLanguage: "en",
        tags: [article.primaryKeyword, ...article.secondaryKeywords],
        authorName: article.author,
      };
      await client.query(
        `INSERT INTO "Blog" (id, title, slug, excerpt, content, "localeContent", status, "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6::jsonb, 'DRAFT', NOW(), NOW())`,
        [id, article.h1, article.slug, article.metaDescription, body, JSON.stringify(localeContent)]
      );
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
    mode: confirm ? "APPLIED_AS_DRAFT" : "DRY_RUN",
    targetHost: dbTarget.targetHost,
    targetDatabase: dbTarget.targetDatabase,
    totalDrafts: data.articles.length,
    wouldInsertOrInserted: wouldInsert,
    skippedExisting,
  })
);
