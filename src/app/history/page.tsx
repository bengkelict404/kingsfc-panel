import Link from "next/link";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";
import { prisma } from "@/lib/db";
import { PublicHeader } from "@/components/PublicHeader";
import { formatDateId, formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const matches = await prisma.match.findMany({
    where: { status: { in: ["COMPLETED", "CANCELLED"] } },
    orderBy: [{ matchDate: "desc" }],
    include: {
      matchPlayers: { select: { paymentStatus: true } },
      payments: {
        where: { status: "VERIFIED" },
        select: { expectedAmount: true },
      },
    },
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PublicHeader />
      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Dashboard
        </Link>

        <h1 className="text-xl font-bold text-slate-900">Riwayat Jadwal Selesai</h1>

        {matches.length === 0 ? (
          <div className="card py-8 text-center text-sm text-slate-500">
            Belum ada riwayat jadwal yang selesai.
          </div>
        ) : (
          <div className="space-y-3">
            {matches.map((m) => {
              const verifiedRevenue = m.payments.reduce((s, p) => s + p.expectedAmount, 0);
              const verifiedCount = m.matchPlayers.filter(
                (mp) => mp.paymentStatus === "VERIFIED"
              ).length;
              return (
                <Link
                  key={m.id}
                  href={`/matches/${m.id}`}
                  className="card block transition hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">{m.title}</h2>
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
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {m.status === "COMPLETED" ? "Selesai" : "Dibatalkan"}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                    <span className="text-slate-600">
                      Lunas: <strong>{verifiedCount}</strong> / {m.matchPlayers.length} pemain
                    </span>
                    <span className="font-bold text-pitch-900">
                      Terkumpul: {formatRupiah(verifiedRevenue)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
