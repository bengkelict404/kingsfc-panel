"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTimeId, formatRupiah } from "@/lib/utils";

interface VerificationRow {
  id: string;
  transactionCode: string;
  status: string;
  paymentMethod: string;
  expectedAmount: number;
  claimedAmount: number;
  senderName: string;
  senderBankOrApp: string;
  createdAt: string;
  match: { title: string };
  players: string[];
  duplicateProofWarning: boolean;
  amountMismatch: boolean;
}

const TABS = [
  { key: "PENDING", label: "Pending" },
  { key: "VERIFIED", label: "Lunas" },
  { key: "REJECTED", label: "Ditolak" },
  { key: "ALL", label: "Semua" },
];

export default function AdminVerificationsPage() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [payments, setPayments] = useState<VerificationRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const url =
        statusFilter === "ALL"
          ? "/api/admin/verifications"
          : `/api/admin/verifications?status=${statusFilter}`;
      const res = await fetch(url);
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (active) {
        setPayments(data.payments || []);
        setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [statusFilter, router]);

  return (
    <AdminShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Verifikasi Pembayaran</h1>
          <p className="text-xs text-slate-500">
            Selalu cocokkan nominal dan pengirim dengan mutasi rekening aktual sebelum menyetujui.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === t.key
                  ? "bg-pitch-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="card py-10 text-center text-sm text-slate-500">Memuat data...</div>
        ) : payments.length === 0 ? (
          <div className="card py-10 text-center text-sm text-slate-500">
            Tidak ada pembayaran pada kategori ini.
          </div>
        ) : (
          <div className="space-y-2.5">
            {payments.map((p) => (
              <Link
                key={p.id}
                href={`/admin/verifications/${p.id}`}
                className="card block transition hover:border-pitch-700/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {p.transactionCode}
                      </span>
                      <StatusBadge status={p.status} />
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {p.paymentMethod === "QRIS" ? "QRIS" : "Transfer"}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {p.players.join(", ")}
                    </div>
                    <div className="text-xs text-slate-500">
                      {p.match.title} • Pengirim: {p.senderName} ({p.senderBankOrApp})
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Upload: {formatDateTimeId(p.createdAt)}
                    </div>

                    {(p.duplicateProofWarning || p.amountMismatch) && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {p.duplicateProofWarning && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-800">
                            <ShieldAlert className="h-3 w-3" />
                            File Bukti Duplikat
                          </span>
                        )}
                        {p.amountMismatch && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            <AlertTriangle className="h-3 w-3" />
                            Klaim: {formatRupiah(p.claimedAmount)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-base font-bold text-pitch-900">
                      {formatRupiah(p.expectedAmount)}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-pitch-800">
                      Periksa →
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
