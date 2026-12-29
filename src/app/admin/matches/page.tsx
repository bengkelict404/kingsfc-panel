"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Calendar,
  MapPin,
  CheckCircle,
  AlertTriangle,
  Pencil,
  Trash2,
  ScanText,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { ImageToListModal } from "@/components/ImageToListModal";
import { formatDateId, formatRupiah } from "@/lib/utils";

interface AdminMatchRow {
  id: string;
  title: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  venueName: string;
  totalRentalCost: number;
  feePerPlayer: number;
  paymentDeadline: string | null;
  maxPlayers: number;
  notes: string | null;
  status: string;
  counts: { total: number; verified: number; pending: number; unpaid: number; rejected: number };
  verifiedRevenue: number;
}

const EMPTY_FORM = {
  title: "",
  matchDate: new Date().toISOString().slice(0, 10),
  startTime: "19:00",
  endTime: "21:00",
  venueName: "",
  totalRentalCost: "1200000",
  feePerPlayer: "75000",
  paymentDeadline: "",
  maxPlayers: "16",
  notes: "",
  status: "OPEN",
};

function toDateTimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function AdminMatchesPage() {
  const router = useRouter();
  const [matches, setMatches] = useState<AdminMatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [ocrMatch, setOcrMatch] = useState<AdminMatchRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);

  async function loadMatches() {
    setLoading(true);
    const res = await fetch("/api/admin/matches");
    if (res.status === 401) {
      router.push("/admin/login");
      return;
    }
    const data = await res.json();
    setMatches(data.matches || []);
    setLoading(false);
  }

  useEffect(() => {
    loadMatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openCreateForm() {
    setEditingId(null);
    setError(null);
    setForm({ ...EMPTY_FORM, matchDate: new Date().toISOString().slice(0, 10) });
    setShowForm(true);
  }

  function openEditForm(m: AdminMatchRow) {
    setEditingId(m.id);
    setError(null);
    setForm({
      title: m.title,
      matchDate: m.matchDate,
      startTime: m.startTime,
      endTime: m.endTime,
      venueName: m.venueName,
      totalRentalCost: String(m.totalRentalCost),
      feePerPlayer: String(m.feePerPlayer),
      paymentDeadline: toDateTimeLocalValue(m.paymentDeadline),
      maxPlayers: String(m.maxPlayers),
      notes: m.notes || "",
      status: m.status,
    });
    setShowForm(true);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: form.title,
        matchDate: form.matchDate,
        startTime: form.startTime,
        endTime: form.endTime,
        venueName: form.venueName,
        totalRentalCost: Number(form.totalRentalCost),
        feePerPlayer: Number(form.feePerPlayer),
        maxPlayers: Number(form.maxPlayers),
        paymentDeadline: form.paymentDeadline || null,
        notes: form.notes || null,
        ...(editingId ? { status: form.status } : {}),
      };

      const url = editingId ? `/api/admin/matches/${editingId}` : "/api/admin/matches";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error || (editingId ? "Gagal menyimpan revisi jadwal." : "Gagal membuat jadwal.")
        );
        return;
      }
      closeForm();
      await loadMatches();
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(id: string, status: string) {
    const label = status === "COMPLETED" ? "SELESAI" : status;
    if (!window.confirm(`Ubah status jadwal menjadi ${label}?`)) return;
    await fetch(`/api/admin/matches/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadMatches();
  }

  async function handleDeleteMatch(m: AdminMatchRow) {
    if (
      !window.confirm(
        `Hapus permanen jadwal "${m.title}" beserta daftar pemain dan data pembayarannya?`
      )
    ) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/admin/matches/${m.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menghapus jadwal.");
      return;
    }
    await loadMatches();
  }

  return (
    <AdminShell>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Manajemen Jadwal</h1>
            <p className="text-xs text-slate-500">
              Buat, revisi, hapus jadwal, atau import screenshot list pemain (Image to Text).
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="btn-primary shrink-0 px-3.5 py-2.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            Jadwal Baru
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {showForm && (
          <form onSubmit={handleSubmit} className="card space-y-4 border-pitch-700/30">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? "Edit / Revisi Jadwal" : "Buat Jadwal Bermain Baru"}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Tutup form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Nama Kegiatan *</label>
                <input
                  type="text"
                  required
                  className="input"
                  placeholder="Contoh: Fun Match Sabtu Malam"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Tanggal Bermain *</label>
                <input
                  type="date"
                  required
                  className="input"
                  value={form.matchDate}
                  onChange={(e) => setForm({ ...form, matchDate: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Mulai *</label>
                  <input
                    type="time"
                    required
                    className="input"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Selesai *</label>
                  <input
                    type="time"
                    required
                    className="input"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label">Nama Lapangan / Tempat *</label>
                <input
                  type="text"
                  required
                  className="input"
                  placeholder="Contoh: Lapangan Mini Soccer Senayan"
                  value={form.venueName}
                  onChange={(e) => setForm({ ...form, venueName: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Total Biaya Sewa (Rp) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  className="input"
                  value={form.totalRentalCost}
                  onChange={(e) => setForm({ ...form, totalRentalCost: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Iuran per Pemain (Rp) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  className="input"
                  value={form.feePerPlayer}
                  onChange={(e) => setForm({ ...form, feePerPlayer: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Jumlah Maksimal Pemain *</label>
                <input
                  type="number"
                  required
                  min={2}
                  max={100}
                  className="input"
                  value={form.maxPlayers}
                  onChange={(e) => setForm({ ...form, maxPlayers: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Batas Waktu Bayar (Opsional)</label>
                <input
                  type="datetime-local"
                  className="input"
                  value={form.paymentDeadline}
                  onChange={(e) => setForm({ ...form, paymentDeadline: e.target.value })}
                />
              </div>
              {editingId && (
                <div className="sm:col-span-2">
                  <label className="label">Status Jadwal</label>
                  <select
                    className="input"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="OPEN">OPEN (Dibuka)</option>
                    <option value="CLOSED">CLOSED (Ditutup)</option>
                    <option value="COMPLETED">COMPLETED (Selesai)</option>
                    <option value="CANCELLED">CANCELLED (Dibatalkan)</option>
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="label">Catatan Tambahan (Opsional)</label>
                <textarea
                  rows={2}
                  className="input"
                  placeholder="Aturan jersey, titik kumpul, dll."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeForm} className="btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving
                  ? "Menyimpan..."
                  : editingId
                  ? "Simpan Perubahan"
                  : "Simpan Jadwal"}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="card py-10 text-center text-sm text-slate-500">Memuat jadwal...</div>
        ) : matches.length === 0 ? (
          <div className="card py-10 text-center text-sm text-slate-500">
            Belum ada jadwal dibuat.
          </div>
        ) : (
          <div className="space-y-3">
            {matches.map((m) => (
              <div key={m.id} className="card space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{m.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          m.status === "OPEN"
                            ? "bg-green-100 text-green-800"
                            : m.status === "COMPLETED"
                            ? "bg-slate-200 text-slate-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <div className="mt-1 space-y-0.5 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        {formatDateId(m.matchDate)} • {m.startTime}–{m.endTime}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {m.venueName}
                      </div>
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="text-slate-500">Terkumpul (Verified)</div>
                    <div className="text-sm font-bold text-pitch-900">
                      {formatRupiah(m.verifiedRevenue)}
                    </div>
                    <div className="text-slate-400">
                      dari sewa {formatRupiah(m.totalRentalCost)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEditForm(m)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Jadwal
                  </button>
                  <Link
                    href={`/admin/matches/${m.id}`}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Kelola Pemain ({m.counts.total}/{m.maxPlayers})
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOcrMatch(m)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-pitch-200 bg-pitch-50 px-3 py-1.5 text-xs font-semibold text-pitch-900 transition hover:bg-pitch-100"
                  >
                    <ScanText className="h-3.5 w-3.5" />
                    Image to Text
                  </button>
                  {m.status === "OPEN" && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(m.id, "COMPLETED")}
                      className="inline-flex items-center gap-1 rounded-xl border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-100"
                    >
                      <CheckCircle className="h-3.5 w-3.5" />
                      Tandai Selesai
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteMatch(m)}
                    className="ml-auto inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {ocrMatch && (
        <ImageToListModal
          matchId={ocrMatch.id}
          matchTitle={ocrMatch.title}
          onClose={() => setOcrMatch(null)}
          onImported={() => {
            loadMatches();
          }}
        />
      )}
    </AdminShell>
  );
}
