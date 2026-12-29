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
  const root = getStorageRoot();
  const targetDir = path.join(root, folder);
  fs.mkdirSync(targetDir, { recursive: true });

  const absTarget = path.resolve(root, relativePath);
  if (!absTarget.startsWith(root)) {
    throw new Error("Invalid storage path.");
  }

  fs.writeFileSync(absTarget, buffer);

  return {
    storagePath: relativePath,
    originalFilename: path.basename(file.name).slice(0, 200),
    mimeType: file.type,
    fileSizeBytes: buffer.length,
    fileSha256: sha256,
  };
}

export function readPrivateFile(relativePath: string): Buffer | null {
  const root = getStorageRoot();
  const normalized = relativePath.replace(/\\/g, "/");
  const absPath = path.resolve(root, normalized);
  if (!absPath.startsWith(root)) return null;
  if (!fs.existsSync(absPath)) return null;
  return fs.readFileSync(absPath);
}

export function deletePrivateFile(relativePath: string): void {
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
