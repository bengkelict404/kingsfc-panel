"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  FileText,
  ExternalLink,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTimeId, formatRupiah } from "@/lib/utils";

interface ProofItem {
  id: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  uploadedAt: string;
}

interface PaymentDetail {
  id: string;
  transactionCode: string;
  status: string;
  paymentMethod: string;
  expectedAmount: number;
  claimedAmount: number;
  senderName: string;
  senderBankOrApp: string;
  paidAt: string;
  playerNote: string | null;
  rejectionReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
  match: { id: string; title: string; matchDate: string; venueName: string };
  bankAccount: { bankName: string; accountNumber: string; accountHolderName: string } | null;
  qrisSetting: { label: string; merchantName: string | null } | null;
  verifiedBy: { fullName: string } | null;
  players: { matchPlayerId: string; fullName: string; amount: number; currentStatus: string }[];
  proofs: ProofItem[];
  amountMismatch: boolean;
  duplicateProofs: {
    proofId: string;
    paymentId: string;
    transactionCode: string;
    status: string;
    senderName: string;
  }[];
  verificationLogs: {
    id: string;
    previousStatus: string;
    newStatus: string;
    reason: string | null;
    createdAt: string;
    admin: { fullName: string };
  }[];
}

export default function AdminVerificationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [payment, setPayment] = useState<PaymentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  async function loadDetail() {
    setLoading(true);
    const res = await fetch(`/api/admin/verifications/${params.id}`);
    if (res.status === 401) {
      router.push("/admin/login");
      return;
    }
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Transaksi tidak ditemukan.");
      setLoading(false);
      return;
    }
    setPayment(data.payment);
    setLoading(false);
  }

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function handleApprove() {
    if (!payment) return;
    if (
      !window.confirm(
        `Pastikan uang sebesar ${formatRupiah(payment.expectedAmount)} benar-benar sudah masuk di mutasi rekening. Lanjutkan KONFIRMASI?`
      )
    ) {
      return;
    }
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/verifications/${payment.id}/approve`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyetujui pembayaran.");
        return;
      }
      await loadDetail();
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReject(e: React.FormEvent) {
    e.preventDefault();
    if (!payment) return;
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/verifications/${payment.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menolak pembayaran.");
        return;
      }
      setShowRejectModal(false);
      setRejectReason("");
      await loadDetail();
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-4">
        <Link
          href="/admin/verifications"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Antrean
        </Link>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading || !payment ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            {loading ? "Memuat detail transaksi..." : "Transaksi tidak tersedia."}
          </div>
        ) : (
          <>
            {/* Warning Banner */}
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <strong>Peringatan Anti-Fraud:</strong> Screenshot transfer tidak membuktikan uang sudah masuk. Pastikan Anda sudah mencocokkan transaksi dengan <strong>mutasi rekening atau riwayat QRIS aktual</strong> sebelum menekan Konfirmasi Pembayaran.
              </div>
            </div>

            {payment.duplicateProofs.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <div>
                  <strong>File Bukti Duplikat Terdeteksi!</strong> File identik (hash SHA-256 sama) juga digunakan pada transaksi:{" "}
                  {payment.duplicateProofs.map((d) => `${d.transactionCode} (${d.senderName} - ${d.status})`).join(", ")}
                </div>
              </div>
            )}

            <div className="card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs font-bold text-slate-500">
                    {payment.transactionCode}
                  </div>
                  <h1 className="text-lg font-bold text-slate-900">{payment.match.title}</h1>
                  <div className="text-xs text-slate-500">
                    Upload: {formatDateTimeId(payment.createdAt)}
                  </div>
                </div>
                <StatusBadge status={payment.status} />
              </div>

              <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <div className="text-xs text-slate-500">Pemain ({payment.players.length})</div>
                  <div className="font-semibold text-slate-900">
                    {payment.players.map((p) => p.fullName).join(", ")}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Metode Pembayaran</div>
                  <div className="font-semibold text-slate-900">
                    {payment.paymentMethod === "QRIS"
                      ? `QRIS (${payment.qrisSetting?.label || "Resmi"})`
                      : `Transfer Bank (${payment.bankAccount?.bankName || "-"} ${payment.bankAccount?.accountNumber || ""})`}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Nominal Tagihan Sistem</div>
                  <div className="text-base font-bold text-pitch-900">
                    {formatRupiah(payment.expectedAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Nominal Klaim Pemain</div>
                  <div
                    className={`text-base font-bold ${
                      payment.amountMismatch ? "text-red-700" : "text-slate-900"
                    }`}
                  >
                    {formatRupiah(payment.claimedAmount)}
                    {payment.amountMismatch && " (Selisih!)"}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Nama Pengirim</div>
                  <div className="font-semibold text-slate-900">{payment.senderName}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Bank / App Pengirim</div>
                  <div className="font-semibold text-slate-900">{payment.senderBankOrApp}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Tanggal Bayar</div>
                  <div className="font-semibold text-slate-900">{payment.paidAt}</div>
                </div>
                {payment.playerNote && (
                  <div>
                    <div className="text-xs text-slate-500">Catatan Pemain</div>
                    <div className="text-slate-800">{payment.playerNote}</div>
                  </div>
                )}
              </div>

              {payment.status === "REJECTED" && payment.rejectionReason && (
                <div className="rounded-xl bg-slate-100 p-3.5 text-sm text-slate-700">
                  <strong>Alasan Penolakan:</strong> {payment.rejectionReason}
                </div>
              )}

              {payment.verifiedBy && payment.verifiedAt && (
                <div className="text-xs text-slate-500">
                  Diverifikasi oleh <strong>{payment.verifiedBy.fullName}</strong> pada{" "}
                  {formatDateTimeId(payment.verifiedAt)}.
                </div>
              )}

              {/* Proof Viewer */}
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Bukti Transfer (Akses Privat Admin)
                </h2>
                {payment.proofs.length === 0 ? (
                  <p className="text-xs text-slate-500">Tidak ada file bukti terlampir.</p>
                ) : (
                  payment.proofs.map((pr) => {
                    const fileUrl = `/api/admin/proofs/${pr.id}/file`;
                    const isPdf = pr.mimeType === "application/pdf";
                    return (
                      <div
                        key={pr.id}
                        className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-semibold text-slate-700">
                            {pr.originalFilename}
                          </span>
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-semibold text-pitch-900 hover:underline"
                          >
                            Buka Penuh
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                        {isPdf ? (
                          <div className="flex items-center gap-2 rounded-lg bg-white p-4 text-sm text-slate-700">
                            <FileText className="h-6 w-6 text-red-600" />
                            <span>File PDF — klik &quot;Buka Penuh&quot; untuk memeriksa.</span>
                          </div>
                        ) : (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={fileUrl}
                            alt={pr.originalFilename}
                            className="max-h-96 w-auto rounded-lg border border-slate-200 bg-white object-contain"
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Action Buttons */}
              {payment.status !== "VERIFIED" && (
                <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row">
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleApprove}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-green-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-green-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    KONFIRMASI PEMBAYARAN
                  </button>
                  {payment.status !== "REJECTED" && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => setShowRejectModal(true)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      TOLAK PEMBAYARAN
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Verification Audit History */}
            {payment.verificationLogs.length > 0 && (
              <div className="card space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Riwayat Verifikasi
                </h2>
                <div className="space-y-2">
                  {payment.verificationLogs.map((log) => (
                    <div key={log.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                      <div className="flex justify-between font-semibold text-slate-800">
                        <span>
                          {log.previousStatus} → {log.newStatus}
                        </span>
                        <span className="text-slate-500">{formatDateTimeId(log.createdAt)}</span>
                      </div>
                      <div className="mt-0.5 text-slate-600">Oleh: {log.admin.fullName}</div>
                      {log.reason && <div className="mt-1 text-slate-700">{log.reason}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleReject} className="card w-full max-w-md space-y-4 p-5">
            <h2 className="text-lg font-bold text-slate-900">Tolak Pembayaran</h2>
            <p className="text-xs text-slate-600">
              Wajib cantumkan alasan penolakan agar pemain dapat memperbaiki dan mengunggah ulang bukti pembayaran.
            </p>
            <div>
              <label className="label">Alasan Penolakan *</label>
              <textarea
                rows={3}
                required
                minLength={5}
                className="input"
                placeholder="Contoh: Dana belum masuk di mutasi rekening / nominal kurang / bukti buram."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="btn-secondary"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="inline-flex items-center justify-center rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {actionLoading ? "Menyimpan..." : "Konfirmasi Tolak"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
