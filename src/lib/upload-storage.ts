import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import { normalizeSlug } from "@/utils/slug";

export type StoredUpload = {
  url: string;
  filename: string;
  mimeType: string | null;
  size: number;
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".pdf",
  ".doc",
  ".docx",
  ".txt",
]);

const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".webp": ["image/webp"],
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword", "application/octet-stream"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
    "application/octet-stream",
  ],
  ".txt": ["text/plain"],
};

function matchesMagicBytes(ext: string, bytes: Buffer): boolean {
  if (bytes.length < 4) {
    return ext === ".txt";
  }

  switch (ext) {
    case ".png":
      return (
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      );
    case ".jpg":
    case ".jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case ".webp":
      return (
        bytes.length >= 12 &&
        bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case ".pdf":
      return bytes.subarray(0, 5).toString("ascii") === "%PDF-";
    case ".docx":
      return (
        bytes[0] === 0x50 &&
        bytes[1] === 0x4b &&
        (bytes[2] === 0x03 || bytes[2] === 0x05) &&
        (bytes[3] === 0x04 || bytes[3] === 0x06)
      );
    case ".doc":
      return (
        bytes[0] === 0xd0 &&
        bytes[1] === 0xcf &&
        bytes[2] === 0x11 &&
        bytes[3] === 0xe0
      );
    case ".txt":
      return !bytes.includes(0x00);
    default:
      return false;
  }
}

export function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return typeof File !== "undefined" && value instanceof File && value.size > 0;
}

export function getUploadTitle(value: FormDataEntryValue | null) {
  if (!isUploadedFile(value)) {
    return "";
  }

  return path.parse(value.name).name.replace(/[-_]+/g, " ").trim();
}

function cleanFilename(value: string, fallback = "upload") {
  const parsed = path.parse(value || fallback);
  const safeName = normalizeSlug(parsed.name || fallback) || fallback;
  const safeExt = parsed.ext.toLowerCase().replace(/[^a-z0-9.]/g, "");

  return {
    safeName,
    safeExt,
  };
}

function sanitizeFolder(folder: string): string {
  const cleaned = folder
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .map((segment) => segment.replace(/[^a-zA-Z0-9_-]/g, ""));

  if (cleaned.length === 0) {
    throw new Error("INVALID_UPLOAD_FOLDER");
  }

  return cleaned.join("/");
}

export function isVercelDeployment(): boolean {
  return process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
}

export function isUploadStorageAvailable(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim()) || !isVercelDeployment();
}

export async function saveUploadedFile(
  value: FormDataEntryValue | null,
  folder: string
): Promise<StoredUpload | null> {
  if (!isUploadedFile(value)) {
    return null;
  }

  if (value.size > MAX_UPLOAD_BYTES) {
    throw new Error("UPLOAD_TOO_LARGE");
  }

  const { safeName, safeExt } = cleanFilename(value.name);
  if (!safeExt || !ALLOWED_EXTENSIONS.has(safeExt)) {
    throw new Error("UNSUPPORTED_FILE_TYPE");
  }

  const normalizedMime = (value.type || "").toLowerCase().split(";")[0].trim();
  const allowedMimes = ALLOWED_MIME_TYPES[safeExt] || [];
  if (normalizedMime && !allowedMimes.includes(normalizedMime)) {
    throw new Error("UNSUPPORTED_MIME_TYPE");
  }

  const bytes = Buffer.from(await value.arrayBuffer());
  if (!matchesMagicBytes(safeExt, bytes)) {
    throw new Error("INVALID_FILE_SIGNATURE");
  }

  const safeFolder = sanitizeFolder(folder);
  const filename = `${Date.now()}-${randomUUID().slice(0, 8)}-${safeName}${safeExt}`;
  const key = `${safeFolder}/${filename}`;
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  if (blobToken) {
    try {
      const blob = await put(key, bytes, {
        access: "public",
        addRandomSuffix: true,
        contentType: normalizedMime || allowedMimes[0],
      });

      return {
        url: blob.url,
        filename,
        mimeType: normalizedMime || allowedMimes[0] || null,
        size: value.size,
      };
    } catch {
      throw new Error("BLOB_UPLOAD_FAILED");
    }
  }

  if (isVercelDeployment()) {
    throw new Error("UPLOAD_STORAGE_UNAVAILABLE");
  }

  const baseDir = path.resolve(process.cwd(), "public", "uploads");
  const uploadDir = path.resolve(baseDir, safeFolder);
  const outputPath = path.resolve(uploadDir, filename);

  if (!uploadDir.startsWith(baseDir + path.sep) || !outputPath.startsWith(uploadDir + path.sep)) {
    throw new Error("INVALID_UPLOAD_PATH");
  }

  await mkdir(uploadDir, { recursive: true });
  await writeFile(outputPath, bytes);

  return {
    url: `/uploads/${safeFolder}/${filename}`.replace(/\\/g, "/"),
    filename,
    mimeType: normalizedMime || allowedMimes[0] || null,
    size: value.size,
  };
}

export async function savePrivateUploadedFile(
  value: FormDataEntryValue | null,
  folder: string
): Promise<StoredUpload | null> {
  if (!isUploadedFile(value)) {
    return null;
  }

  if (value.size > MAX_UPLOAD_BYTES) {
    throw new Error("UPLOAD_TOO_LARGE");
  }

  const { safeName, safeExt } = cleanFilename(value.name);
  if (!safeExt || !ALLOWED_EXTENSIONS.has(safeExt)) {
    throw new Error("UNSUPPORTED_FILE_TYPE");
  }

  const normalizedMime = (value.type || "").toLowerCase().split(";")[0].trim();
  const allowedMimes = ALLOWED_MIME_TYPES[safeExt] || [];
  if (normalizedMime && !allowedMimes.includes(normalizedMime)) {
    throw new Error("UNSUPPORTED_MIME_TYPE");
  }

  const bytes = Buffer.from(await value.arrayBuffer());
  if (!matchesMagicBytes(safeExt, bytes)) {
    throw new Error("INVALID_FILE_SIGNATURE");
  }

  const safeFolder = sanitizeFolder(folder);
  const filename = `${Date.now()}-${randomUUID().slice(0, 8)}-${safeName}${safeExt}`;
  const key = `${safeFolder}/${filename}`;
  const privateToken = process.env.PRIVATE_READ_WRITE_TOKEN?.trim();

  if (privateToken) {
    try {
      const blob = await put(key, bytes, {
        access: "private",
        token: privateToken,
        addRandomSuffix: true,
        contentType: normalizedMime || allowedMimes[0],
      });

      return {
        url: blob.url,
        filename,
        mimeType: normalizedMime || allowedMimes[0] || null,
        size: value.size,
      };
    } catch {
      throw new Error("BLOB_UPLOAD_FAILED");
    }
  }

  if (isVercelDeployment()) {
    throw new Error("PRIVATE_UPLOAD_STORAGE_UNAVAILABLE");
  }

  const baseDir = path.resolve(process.cwd(), "private-uploads");
  const uploadDir = path.resolve(baseDir, safeFolder);
  const outputPath = path.resolve(uploadDir, filename);

  if (!uploadDir.startsWith(baseDir + path.sep) || !outputPath.startsWith(uploadDir + path.sep)) {
    throw new Error("INVALID_UPLOAD_PATH");
  }

  await mkdir(uploadDir, { recursive: true });
  await writeFile(outputPath, bytes);

  return {
    url: `private://${safeFolder}/${filename}`,
    filename,
    mimeType: normalizedMime || allowedMimes[0] || null,
    size: value.size,
  };
}

export async function readPrivateUploadedFile(urlOrPath: string): Promise<{
  bytes: Buffer;
  contentType: string;
} | null> {
  if (urlOrPath.startsWith("private://")) {
    const rel = urlOrPath.slice("private://".length);
    const baseDir = path.resolve(process.cwd(), "private-uploads");
    const target = path.resolve(baseDir, rel);
    if (!target.startsWith(baseDir + path.sep)) {
      return null;
    }
    const bytes = await readFile(target).catch(() => null);
    if (!bytes) return null;
    return { bytes, contentType: "application/octet-stream" };
  }

  const privateToken = process.env.PRIVATE_READ_WRITE_TOKEN?.trim();
  if (urlOrPath.startsWith("https://") && privateToken) {
    try {
      const result = await get(urlOrPath, {
        access: "private",
        token: privateToken,
      });
      if (result && result.stream) {
        const arrayBuf = await new Response(result.stream).arrayBuffer();
        return {
          bytes: Buffer.from(arrayBuf),
          contentType: result.blob.contentType || "application/octet-stream",
        };
      }
    } catch {
      // Fall through
    }
  }

  return null;
}

export async function deleteStoredUpload(url?: string | null): Promise<void> {
  const value = url?.trim();
  if (!value) return;

  if (value.startsWith("/uploads/")) {
    const baseDir = path.resolve(process.cwd(), "public", "uploads");
    const relative = value.replace(/^\/uploads\//, "").replace(/\//g, path.sep);
    const targetPath = path.resolve(baseDir, relative);
    if (!targetPath.startsWith(baseDir + path.sep)) {
      return;
    }
    try {
      await unlink(targetPath);
    } catch {
      // Ignore missing local files during cleanup.
    }
    return;
  }

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (blobToken && /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//i.test(value)) {
    try {
      await del(value, { token: blobToken });
    } catch {
      // Non-fatal cleanup failure.
    }
  }
}
