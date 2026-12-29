"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, ScanText, AlertTriangle } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { ImageToListModal } from "@/components/ImageToListModal";
import { formatDateId, formatRupiah } from "@/lib/utils";

interface MatchReportData {
  match: {
    id: string;
    title: string;
    matchDate: string;
    startTime: string;
    endTime: string;
    venueName: string;
    totalRentalCost: number;
    feePerPlayer: number;
    status: string;
  };
  summary: {
    totalPlayers: number;
    verifiedCount: number;
    pendingCount: number;
    unpaidCount: number;
    rejectedCount: number;
    totalVerifiedReceived: number;
    totalRemainingFromRental: number;
  };
  players: {
    id: string;
    fullName: string;
    paymentStatus: string;
    fee: number;
    transactionCode: string | null;
    rejectionReason: string | null;
  }[];
}

export default function AdminMatchDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<MatchReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [showOcrModal, setShowOcrModal] = useState(false);

  async function loadReport() {
    setLoading(true);
    const res = await fetch(`/api/admin/reports/${params.id}`);
    if (res.status === 401) {
      router.push("/admin/login");
      return;
    }
    const json = await res.json();
    if (res.ok) setData(json);
    else setError(json.error || "Gagal memuat jadwal.");
    setLoading(false);
  }

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function handleAddPlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/matches/${params.id}/players`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: newName.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menambah pemain.");
        return;
      }
      setNewName("");
      await loadReport();
    } finally {
      setAdding(false);
    }
  }

  async function handleRemovePlayer(matchPlayerId: string, fullName: string) {
    if (!window.confirm(`Hapus "${fullName}" dari jadwal ini?`)) return;
    const res = await fetch(`/api/admin/matches/${params.id}/players/${matchPlayerId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const json = await res.json();
      setError(json.error || "Gagal menghapus pemain.");
      return;
    }
    await loadReport();
  }

  return (
    <AdminShell>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/admin/matches"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Daftar Jadwal
          </Link>
          {data && (
            <button
              type="button"
              onClick={() => setShowOcrModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-pitch-200 bg-pitch-50 px-3 py-1.5 text-xs font-semibold text-pitch-900 transition hover:bg-pitch-100"
            >
              <ScanText className="h-3.5 w-3.5" />
              Image to Text
            </button>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading || !data ? (
          <div className="card py-10 text-center text-sm text-slate-500">Memuat...</div>
        ) : (
          <>
            <div className="card space-y-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900">{data.match.title}</h1>
                <p className="text-xs text-slate-500">
                  {formatDateId(data.match.matchDate)} • {data.match.startTime}–
                  {data.match.endTime} • {data.match.venueName}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-100 p-3">
                  <div className="text-[11px] text-slate-500">Total Pemain</div>
                  <div className="text-lg font-bold text-slate-900">
                    {data.summary.totalPlayers}
                  </div>
                </div>
                <div className="rounded-xl bg-green-50 p-3">
                  <div className="text-[11px] text-green-700">Lunas (Verified)</div>
                  <div className="text-lg font-bold text-green-700">
                    {data.summary.verifiedCount}
                  </div>
                </div>
                <div className="rounded-xl bg-pitch-50 p-3">
                  <div className="text-[11px] text-pitch-800">Uang Diterima</div>
                  <div className="text-sm font-bold text-pitch-950">
                    {formatRupiah(data.summary.totalVerifiedReceived)}
                  </div>
                </div>
                <div className="rounded-xl bg-red-50 p-3">
                  <div className="text-[11px] text-red-700">Kurang dari Sewa</div>
                  <div className="text-sm font-bold text-red-800">
                    {formatRupiah(data.summary.totalRemainingFromRental)}
                  </div>
                </div>
              </div>
            </div>

            {/* Add Player */}
            <form onSubmit={handleAddPlayer} className="card flex gap-2">
              <input
                type="text"
                className="input"
                placeholder="Tambah nama pemain ke jadwal ini..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <button type="submit" disabled={adding} className="btn-primary shrink-0 px-4">
                <Plus className="h-4 w-4" />
                Tambah
              </button>
            </form>

            {/* Player List */}
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {data.players.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  Belum ada pemain terdaftar.
                </div>
              ) : (
                data.players.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        {idx + 1}. {p.fullName}
                      </div>
                      <div className="text-xs text-slate-500">
                        Iuran: {formatRupiah(p.fee)}
                        {p.transactionCode && ` • ${p.transactionCode}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={p.paymentStatus} />
                      <button
                        type="button"
                        onClick={() => handleRemovePlayer(p.id, p.fullName)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Hapus pemain"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {showOcrModal && data && (
        <ImageToListModal
          matchId={data.match.id}
          matchTitle={data.match.title}
          onClose={() => setShowOcrModal(false)}
          onImported={() => loadReport()}
        />
      )}
    </AdminShell>
  );
}
