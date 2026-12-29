"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, Clock, MapPin, UserPlus, Wallet, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { formatDateId } from "@/lib/utils";

interface HeroMatch {
  id: string;
  title: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  venueName: string;
  status: string;
}

export function HeroMatchCard({ match }: { match: HeroMatch | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [invitedByName, setInvitedByName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!match) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/matches/${match.id}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          invitedByName: invitedByName.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan absen.");
        return;
      }
      setSuccessMsg(data.message || "Berhasil absen main!");
      setFullName("");
      setInvitedByName("");
      router.refresh();
    } catch {
      setError("Koneksi gagal. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="rounded-2xl bg-gradient-to-br from-pitch-900 to-pitch-800 p-5 text-white shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-pitch-200">
          Jadwal Hari Ini
        </p>

        {match ? (
          <>
            <h1 className="mt-1.5 flex items-start gap-2 text-xl font-bold tracking-tight sm:text-2xl">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-pitch-300" />
              <span>{match.venueName}</span>
            </h1>

            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-pitch-100/95">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-pitch-300" />
                <span>{formatDateId(match.matchDate)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-pitch-300" />
                <span>
                  {match.startTime} – {match.endTime} WIB
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link
                href={match.status === "OPEN" ? `/pay?matchId=${match.id}` : "/pay"}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-3 text-xs font-bold text-pitch-950 shadow-sm transition hover:bg-pitch-50 active:scale-[0.99] sm:text-sm"
              >
                <Wallet className="h-4 w-4 shrink-0 text-pitch-800" />
                <span>BAYAR SEKARANG</span>
              </Link>

              <button
                type="button"
                disabled={match.status !== "OPEN"}
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  setOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 py-3 text-xs font-bold text-white backdrop-blur transition hover:bg-white/25 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                <span>Absen Main!</span>
              </button>
            </div>
          </>
        ) : (
          <div className="mt-2">
            <h1 className="text-lg font-bold">Belum Ada Jadwal Aktif</h1>
            <p className="mt-1 text-xs text-pitch-100/80">
              Tunggu admin membuat jadwal bermain terbaru.
            </p>
          </div>
        )}
      </section>

      {/* Modal Absen Main */}
      {open && match && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-sm space-y-4 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Absen Main!</h2>
                <p className="text-xs text-slate-500">
                  {match.venueName} • {formatDateId(match.matchDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="space-y-3 rounded-xl border border-green-200 bg-green-50 p-3.5 text-xs text-green-900">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-700" />
                  <span className="font-semibold">{successMsg}</span>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/matches/${match.id}`}
                    className="btn-secondary flex-1 py-2 text-xs"
                  >
                    Lihat List Pemain
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessMsg(null);
                      setError(null);
                    }}
                    className="btn-primary flex-1 py-2 text-xs"
                  >
                    Tambah Lagi
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="label">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  autoFocus
                  className="input"
                  placeholder="Masukkan nama kamu"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Diajak Oleh (Opsional)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Contoh: Teman Budi"
                  value={invitedByName}
                  onChange={(e) => setInvitedByName(e.target.value)}
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? "Menyimpan..." : "Masuk ke List Pemain"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
