"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateId, formatRupiah } from "@/lib/utils";

interface MatchSummaryOption {
  id: string;
  title: string;
  matchDate: string;
  status: string;
}

interface ReportPayload {
  match: {
    id: string;
    title: string;
    matchDate: string;
    venueName: string;
    totalRentalCost: number;
    feePerPlayer: number;
  };
  summary: {
    totalPlayers: number;
    verifiedCount: number;
    pendingCount: number;
    unpaidCount: number;
    rejectedCount: number;
    totalVerifiedReceived: number;
    totalExpectedFromRoster: number;
    totalRemainingFromRoster: number;
    totalRemainingFromRental: number;
  };
  players: {
    id: string;
    fullName: string;
    paymentStatus: string;
    fee: number;
    transactionCode: string | null;
  }[];
}

export default function AdminReportsPage() {
  const router = useRouter();
  const [matches, setMatches] = useState<MatchSummaryOption[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMatches() {
      const res = await fetch("/api/admin/matches");
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      const list: MatchSummaryOption[] = data.matches || [];
      setMatches(list);
      if (list.length > 0) setSelectedId(list[0].id);
      setLoading(false);
    }
    loadMatches();
  }, [router]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    async function loadReport() {
      const res = await fetch(`/api/admin/reports/${selectedId}`);
      const data = await res.json();
      if (active && res.ok) setReport(data);
    }
    loadReport();
    return () => {
      active = false;
    };
  }, [selectedId]);

  return (
    <AdminShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Rekap & Laporan Keuangan</h1>
            <p className="text-xs text-slate-500">
              Total uang diterima hanya menghitung transaksi berstatus VERIFIED.
            </p>
          </div>
          {report && (
            <a
              href={`/api/admin/reports/${report.match.id}/export`}
              className="btn-primary px-4 py-2 text-xs"
            >
              <Download className="h-4 w-4" />
              Export CSV (Excel)
            </a>
          )}
        </div>

        <div className="card">
          <label className="label">Pilih Jadwal Bermain</label>
          <select
            className="input"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} — {formatDateId(m.matchDate)} ({m.status})
              </option>
            ))}
          </select>
        </div>

        {loading || !report ? (
          <div className="card py-10 text-center text-sm text-slate-500">
            {loading ? "Memuat laporan..." : "Belum ada jadwal tersedia."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="card">
                <div className="text-xs text-slate-500">Total Pemain</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {report.summary.totalPlayers}
                </div>
              </div>
              <div className="card">
                <div className="text-xs text-green-700">Sudah Bayar</div>
                <div className="mt-1 text-2xl font-bold text-green-700">
                  {report.summary.verifiedCount}
                </div>
              </div>
              <div className="card">
                <div className="text-xs text-amber-700">Pending</div>
                <div className="mt-1 text-2xl font-bold text-amber-600">
                  {report.summary.pendingCount}
                </div>
              </div>
              <div className="card">
                <div className="text-xs text-red-700">Belum / Ditolak</div>
                <div className="mt-1 text-2xl font-bold text-red-700">
                  {report.summary.unpaidCount + report.summary.rejectedCount}
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="card">
                <div className="text-xs text-slate-500">Biaya Sewa Lapangan</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {formatRupiah(report.match.totalRentalCost)}
                </div>
              </div>
              <div className="card border-green-200 bg-green-50/50">
                <div className="text-xs font-semibold text-green-800">
                  Total Uang Diterima (Verified)
                </div>
                <div className="mt-1 text-lg font-bold text-green-800">
                  {formatRupiah(report.summary.totalVerifiedReceived)}
                </div>
              </div>
              <div className="card border-red-200 bg-red-50/50">
                <div className="text-xs font-semibold text-red-800">
                  Belum Diterima (Sisa Sewa)
                </div>
                <div className="mt-1 text-lg font-bold text-red-800">
                  {formatRupiah(report.summary.totalRemainingFromRental)}
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {report.players.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {idx + 1}. {p.fullName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatRupiah(p.fee)}
                      {p.transactionCode && ` • ${p.transactionCode}`}
                    </div>
                  </div>
                  <StatusBadge status={p.paymentStatus} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
