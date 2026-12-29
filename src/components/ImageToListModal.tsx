"use client";

import { useEffect, useState } from "react";
import { createWorker } from "tesseract.js";
import {
  X,
  UploadCloud,
  ScanText,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";

function cleanExtractedText(raw: string): string[] {
  const lines = raw.split(/\r?\n/);
  const cleaned: string[] = [];

  for (const line of lines) {
    let s = line
      .trim()
      // remove common leading list numbers / bullets / checkboxes / emojis
      .replace(/^[\[\(]?\s*[xX✓✔✅☑☐•\-*–—]+\s*[\]\)]?\s*/g, "")
      .replace(/^\d{1,3}\s*[\.\)\-:,]\s*/g, "")
      .replace(/^[^\p{L}\p{N}]+/gu, "")
      // remove trailing symbols like checkmarks
      .replace(/[\u2705\u2713\u2714\u2611\u2610]+/g, "")
      .replace(/\s+/g, " ")
      .trim();

    // Ignore pure numbers or very short noise
    if (s.length < 2) continue;
    if (/^\d+$/.test(s)) continue;
    // Ignore common WA header noise
    if (/^(list main|list pemain|absen|tanggal|jam|lapangan|venue|slot)\s*:?$/i.test(s)) {
      continue;
    }

    cleaned.push(s);
  }

  return cleaned;
}

export function ImageToListModal({
  matchId,
  matchTitle,
  onClose,
  onImported,
}: {
  matchId: string;
  matchTitle: string;
  onClose: () => void;
  onImported: () => void;
}) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [textAreaValue, setTextAreaValue] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const parsedNames = textAreaValue
    .split(/\r?\n/)
    .map((n) => n.trim())
    .filter((n) => n.length >= 2);

  async function handleScanImage(file: File) {
    setImageFile(file);
    setScanning(true);
    setProgress(0);
    setError(null);
    setResultMsg(null);

    try {
      const worker = await createWorker("eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            setProgress(Math.round(m.progress * 100));
          }
        },
      });
      const { data } = await worker.recognize(file);
      await worker.terminate();

      const names = cleanExtractedText(data.text || "");
      if (names.length === 0) {
        setError(
          "Tidak ada nama yang terbaca jelas dari gambar. Coba gambar yang lebih terang/tajam, atau ketik/paste manual di bawah."
        );
      } else {
        setTextAreaValue(names.join("\n"));
      }
    } catch (err) {
      console.error("OCR error:", err);
      setError("Gagal membaca gambar (OCR). Pastikan koneksi internet aktif saat pertama kali memuat model OCR, atau paste teks manual.");
    } finally {
      setScanning(false);
      setProgress(100);
    }
  }

  function handleCopyText() {
    if (!textAreaValue.trim()) return;
    navigator.clipboard.writeText(textAreaValue);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleImport() {
    if (parsedNames.length === 0) {
      setError("Daftar nama masih kosong.");
      return;
    }
    setSaving(true);
    setError(null);
    setResultMsg(null);
    try {
      const res = await fetch(`/api/admin/matches/${matchId}/players/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names: parsedNames }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memasukkan daftar pemain.");
        return;
      }
      setResultMsg(data.message || "Berhasil diimpor!");
      onImported();
    } catch {
      setError("Koneksi gagal saat menyimpan daftar pemain.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="card flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ScanText className="h-5 w-5 text-pitch-800" />
              Image to Text — List Absen Main
            </h2>
            <p className="text-xs text-slate-500">
              Upload screenshot daftar pemain untuk <strong>{matchTitle}</strong>. Teks otomatis dibaca lalu dimasukkan ke list absen.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Upload Screenshot */}
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-pitch-700 hover:bg-pitch-50/40">
          <UploadCloud className="h-7 w-7 text-pitch-800" />
          <span className="mt-1.5 text-sm font-semibold text-slate-800">
            {imageFile ? imageFile.name : "Pilih Screenshot List Pemain"}
          </span>
          <span className="mt-0.5 text-xs text-slate-500">
            JPG, PNG, atau WebP (baca otomatis dengan OCR)
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={scanning}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleScanImage(f);
            }}
          />
        </label>

        {previewUrl && (
          <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Preview screenshot list"
              className="max-h-40 w-auto rounded-lg object-contain"
            />
          </div>
        )}

        {scanning && (
          <div className="space-y-1.5 rounded-xl bg-pitch-50 p-3 text-xs text-pitch-900">
            <div className="flex items-center gap-2 font-semibold">
              <Loader2 className="h-4 w-4 animate-spin" />
              Membaca teks dari gambar... {progress}%
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-pitch-200">
              <div
                className="h-full bg-pitch-800 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {resultMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-3 py-2.5 text-xs font-semibold text-green-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{resultMsg}</span>
          </div>
        )}

        {/* Editable Text Output */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="label mb-0">
              Hasil Teks ({parsedNames.length} nama) — boleh diedit
            </label>
            <button
              type="button"
              onClick={handleCopyText}
              disabled={!textAreaValue.trim()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-green-600" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Salin Teks
                </>
              )}
            </button>
          </div>
          <textarea
            rows={7}
            className="input font-mono text-xs leading-relaxed"
            placeholder={"Satu nama per baris, contoh:\nAndika Kurnia\nRizky Pratama\nBudi Santoso"}
            value={textAreaValue}
            onChange={(e) => setTextAreaValue(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary text-xs">
            Tutup
          </button>
          <button
            type="button"
            disabled={saving || scanning || parsedNames.length === 0}
            onClick={handleImport}
            className="btn-primary text-xs"
          >
            {saving
              ? "Menyimpan..."
              : `Masukkan ${parsedNames.length} Nama ke List Absen`}
          </button>
        </div>
      </div>
    </div>
  );
}
