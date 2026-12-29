import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckSquare, CalendarPlus, CreditCard, AlertCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTimeId, formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  const [pendingCount, openMatchesCount, verifiedPaymentsAgg, recentPending] =
    await Promise.all([
      prisma.payment.count({ where: { status: "PENDING" } }),
      prisma.match.count({ where: { status: "OPEN" } }),
      prisma.payment.aggregate({
        where: { status: "VERIFIED" },
        _sum: { expectedAmount: true },
        _count: { id: true },
      }),
      prisma.payment.findMany({
        where: { status: "PENDING" },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
          match: { select: { title: true } },
          items: {
            include: { matchPlayer: { include: { player: { select: { fullName: true } } } } },
          },
        },
      }),
    ]);

  const totalVerifiedRevenue = verifiedPaymentsAgg._sum.expectedAmount ?? 0;

  return (
    <AdminShell adminName={admin.fullName}>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard Admin</h1>
          <p className="text-xs text-slate-500">
            Ringkasan antrean verifikasi dan keuangan KINGS FC.
          </p>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card">
            <div className="text-xs font-medium text-slate-500">Menunggu Verifikasi</div>
            <div className="mt-1 text-2xl font-bold text-amber-600">{pendingCount}</div>
          </div>
          <div className="card">
            <div className="text-xs font-medium text-slate-500">Jadwal Aktif</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{openMatchesCount}</div>
          </div>
          <div className="card">
            <div className="text-xs font-medium text-slate-500">Transaksi Lunas</div>
            <div className="mt-1 text-2xl font-bold text-green-700">
              {verifiedPaymentsAgg._count.id}
            </div>
          </div>
          <div className="card">
            <div className="text-xs font-medium text-slate-500">Uang Terverifikasi</div>
            <div className="mt-1 text-lg font-bold text-pitch-900">
              {formatRupiah(totalVerifiedRevenue)}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            href="/admin/verifications?status=PENDING"
            className="card flex items-center gap-3 transition hover:border-pitch-700/40"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <CheckSquare className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">Verifikasi Bukti</div>
              <div className="text-xs text-slate-500">{pendingCount} transaksi pending</div>
            </div>
          </Link>
          <Link
            href="/admin/matches"
            className="card flex items-center gap-3 transition hover:border-pitch-700/40"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pitch-100 text-pitch-800">
              <CalendarPlus className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">Kelola Jadwal</div>
              <div className="text-xs text-slate-500">Buat & atur pemain</div>
            </div>
          </Link>
          <Link
            href="/admin/payment-settings"
            className="card flex items-center gap-3 transition hover:border-pitch-700/40"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">Rekening & QRIS</div>
              <div className="text-xs text-slate-500">Atur tujuan transfer</div>
            </div>
          </Link>
        </div>

        {/* Pending Queue */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
              Antrean Verifikasi Terbaru
            </h2>
            <Link
              href="/admin/verifications"
              className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-900 hover:underline"
            >
              Lihat Semua
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentPending.length === 0 ? (
            <div className="card py-8 text-center text-sm text-slate-500">
              Tidak ada pembayaran yang menunggu verifikasi.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentPending.map((p) => (
                <Link
                  key={p.id}
                  href={`/admin/verifications/${p.id}`}
                  className="card flex items-center justify-between gap-3 transition hover:border-amber-400"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {p.transactionCode}
                      </span>
                      <StatusBadge status={p.status} />
                    </div>
                    <div className="mt-1 truncate text-sm font-bold text-slate-900">
                      {p.items.map((i) => i.matchPlayer.player.fullName).join(", ")}
                    </div>
                    <div className="text-xs text-slate-500">
                      {p.match.title} • Pengirim: {p.senderName} •{" "}
                      {formatDateTimeId(p.createdAt)}
                    </div>
                    {p.claimedAmount !== p.expectedAmount && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                        <AlertCircle className="h-3.5 w-3.5" />
                        Selisih nominal klaim ({formatRupiah(p.claimedAmount)})
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-bold text-pitch-900">
                      {formatRupiah(p.expectedAmount)}
                    </div>
                    <div className="text-[11px] font-semibold text-pitch-800">Periksa →</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
