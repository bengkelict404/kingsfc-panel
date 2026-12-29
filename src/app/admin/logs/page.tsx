"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { formatDateTimeId, formatRupiah } from "@/lib/utils";

interface VerificationLogItem {
  id: string;
  previousStatus: string;
  newStatus: string;
  reason: string | null;
  createdAt: string;
  admin: { fullName: string };
  payment: { transactionCode: string; expectedAmount: number };
}

interface ActivityLogItem {
  id: string;
  action: string;
  entityType: string;
  metadata: string;
  createdAt: string;
  actor: { fullName: string; role: string } | null;
}

export default function AdminLogsPage() {
  const router = useRouter();
  const [vLogs, setVLogs] = useState<VerificationLogItem[]>([]);
  const [aLogs, setALogs] = useState<ActivityLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/admin/logs");
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      setVLogs(data.verificationLogs || []);
      setALogs(data.activityLogs || []);
      setLoading(false);
    }
    load();
  }, [router]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Audit Log</h1>
          <p className="text-xs text-slate-500">
            Catatan persetujuan/penolakan pembayaran dan aktivitas penting sistem.
          </p>
        </div>

        {loading ? (
          <div className="card py-10 text-center text-sm text-slate-500">Memuat log...</div>
        ) : (
          <>
            <section className="space-y-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                Log Verifikasi Pembayaran
              </h2>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {vLogs.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Belum ada riwayat verifikasi.
                  </div>
                ) : (
                  vLogs.map((l) => (
                    <div key={l.id} className="p-3.5 text-xs">
                      <div className="flex flex-wrap justify-between gap-2 font-semibold text-slate-900">
                        <span>
                          {l.payment.transactionCode} ({formatRupiah(l.payment.expectedAmount)}):{" "}
                          {l.previousStatus} → {l.newStatus}
                        </span>
                        <span className="text-slate-400">{formatDateTimeId(l.createdAt)}</span>
                      </div>
                      <div className="mt-0.5 text-slate-500">Admin: {l.admin.fullName}</div>
                      {l.reason && <div className="mt-1 text-slate-700">{l.reason}</div>}
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
                Log Aktivitas Sistem
              </h2>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {aLogs.map((l) => (
                  <div key={l.id} className="p-3 text-xs">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-mono font-bold text-pitch-900">{l.action}</span>
                      <span className="text-slate-400">{formatDateTimeId(l.createdAt)}</span>
                    </div>
                    <div className="mt-0.5 text-slate-500">
                      {l.actor ? `${l.actor.fullName} (${l.actor.role})` : "Pemain / Sistem"} •{" "}
                      {l.entityType}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
