import crypto from "crypto";
import fs from "fs";
import path from "path";

const ALLOWED_PROOF_TYPES: Record<string, { ext: string; magic: number[][] }> = {
  "image/jpeg": {
    ext: ".jpg",
    magic: [[0xff, 0xd8, 0xff]],
  },
  "image/png": {
    ext: ".png",
    magic: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  },
  "application/pdf": {
    ext: ".pdf",
    magic: [[0x25, 0x50, 0x44, 0x46]], // %PDF
  },
};

const ALLOWED_QRIS_TYPES: Record<string, { ext: string; magic: number[][] }> = {
  "image/jpeg": ALLOWED_PROOF_TYPES["image/jpeg"],
  "image/png": ALLOWED_PROOF_TYPES["image/png"],
};

function getSupabaseConfig(): { url: string; serviceKey: string } | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && serviceKey) {
    return { url, serviceKey };
  }
  return null;
}

export function getStorageRoot(): string {
  const envDir = process.env.STORAGE_DIR || "./storage";
  return path.resolve(process.cwd(), envDir);
}

export function getMaxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_MB || "5");
  return (Number.isFinite(mb) && mb > 0 ? mb : 5) * 1024 * 1024;
}

function matchesMagic(buffer: Buffer, signatures: number[][]): boolean {
  return signatures.some((sig) => {
    if (buffer.length < sig.length) return false;
    return sig.every((byte, idx) => buffer[idx] === byte);
  });
}

function splitBucketAndKey(relativePath: string): { bucket: string; objectKey: string } | null {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const slashIdx = normalized.indexOf("/");
  if (slashIdx <= 0) return null;
  const bucket = normalized.slice(0, slashIdx);
  const objectKey = normalized.slice(slashIdx + 1);
  if (!bucket || !objectKey || objectKey.includes("..")) return null;
  return { bucket, objectKey };
}

export async function savePrivateFile(
  file: File,
  folder: "proofs" | "qris"
): Promise<{
  storagePath: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  fileSha256: string;
}> {
  const maxBytes = getMaxUploadBytes();
  if (file.size === 0) {
    throw new Error("File kosong tidak diperbolehkan.");
  }
  if (file.size > maxBytes) {
    throw new Error(`Ukuran file maksimal ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }

  const allowedMap = folder === "qris" ? ALLOWED_QRIS_TYPES : ALLOWED_PROOF_TYPES;
  const spec = allowedMap[file.type];
  if (!spec) {
    const allowedText = folder === "qris" ? "JPG, JPEG, atau PNG" : "JPG, JPEG, PNG, atau PDF";
    throw new Error(`Format file tidak didukung. Gunakan ${allowedText}.`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!matchesMagic(buffer, spec.magic)) {
    throw new Error("Isi file tidak sesuai dengan format yang diizinkan.");
  }

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const safeFileName = `${crypto.randomUUID()}${spec.ext}`;
  const relativePath = `${folder}/${safeFileName}`;

  const supabase = getSupabaseConfig();
  if (supabase) {
    const uploadUrl = `${supabase.url}/storage/v1/object/${folder}/${safeFileName}`;
    const doUpload = () =>
      fetch(uploadUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${supabase.serviceKey}`,
          apikey: supabase.serviceKey,
          "Content-Type": file.type,
          "x-upsert": "false",
        },
        body: new Uint8Array(buffer),
      });

    let res = await doUpload();
    if (res.status === 404 || res.status === 400) {
      // Auto-create private bucket if it doesn't exist yet
      await fetch(`${supabase.url}/storage/v1/bucket`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${supabase.serviceKey}`,
          apikey: supabase.serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: folder, name: folder, public: false }),
      }).catch(() => null);
      res = await doUpload();
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Supabase Storage upload error:", res.status, errText);
      throw new Error(
        `Gagal mengunggah file ke storage cloud (${res.status}). Pastikan bucket "${folder}" sudah dibuat.`
      );
    }
  } else {
    const root = getStorageRoot();
    const targetDir = path.join(root, folder);
    fs.mkdirSync(targetDir, { recursive: true });

    const absTarget = path.resolve(root, relativePath);
    if (!absTarget.startsWith(root)) {
      throw new Error("Invalid storage path.");
    }

    fs.writeFileSync(absTarget, buffer);
  }

  return {
    storagePath: relativePath,
    originalFilename: path.basename(file.name).slice(0, 200),
    mimeType: file.type,
    fileSizeBytes: buffer.length,
    fileSha256: sha256,
  };
}

export async function readPrivateFile(relativePath: string): Promise<Buffer | null> {
  const supabase = getSupabaseConfig();
  if (supabase) {
    const parsed = splitBucketAndKey(relativePath);
    if (!parsed) return null;
    const downloadUrl = `${supabase.url}/storage/v1/object/authenticated/${parsed.bucket}/${parsed.objectKey}`;
    const res = await fetch(downloadUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${supabase.serviceKey}`,
        apikey: supabase.serviceKey,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  }

  const root = getStorageRoot();
  const normalized = relativePath.replace(/\\/g, "/");
  const absPath = path.resolve(root, normalized);
  if (!absPath.startsWith(root)) return null;
  if (!fs.existsSync(absPath)) return null;
  return fs.readFileSync(absPath);
}

export async function deletePrivateFile(relativePath: string): Promise<void> {
  const supabase = getSupabaseConfig();
  if (supabase) {
    try {
      const parsed = splitBucketAndKey(relativePath);
      if (!parsed) return;
      const deleteUrl = `${supabase.url}/storage/v1/object/${parsed.bucket}/${parsed.objectKey}`;
      await fetch(deleteUrl, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${supabase.serviceKey}`,
          apikey: supabase.serviceKey,
        },
      });
    } catch {
      // Ignore cleanup errors
    }
    return;
  }

  try {
    const root = getStorageRoot();
    const absPath = path.resolve(root, relativePath.replace(/\\/g, "/"));
    if (absPath.startsWith(root) && fs.existsSync(absPath)) {
      fs.unlinkSync(absPath);
    }
  } catch {
    // Ignore cleanup errors
  }
}
