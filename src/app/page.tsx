import Link from "next/link";
import { Calendar, Clock, MapPin, ArrowRight, Search, History } from "lucide-react";
import { prisma } from "@/lib/db";
import { PublicHeader } from "@/components/PublicHeader";
import { HeroMatchCard } from "@/components/HeroMatchCard";
import { formatDateId, formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const matches = await prisma.match.findMany({
    where: { status: { in: ["OPEN", "CLOSED"] } },
    orderBy: [{ matchDate: "asc" }, { startTime: "asc" }],
    include: {
      matchPlayers: {
        select: { paymentStatus: true },
      },
    },
  });

  const primaryMatch = matches[0] ?? null;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <PublicHeader />

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-5">
        {/* Hero Jadwal Hari Ini + Absen Main */}
        <HeroMatchCard
          match={
            primaryMatch
              ? {
                  id: primaryMatch.id,
                  title: primaryMatch.title,
                  matchDate: primaryMatch.matchDate,
                  startTime: primaryMatch.startTime,
                  endTime: primaryMatch.endTime,
                  venueName: primaryMatch.venueName,
                  status: primaryMatch.status,
                }
              : null
          }
        />

        {/* Quick Links */}
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/status"
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Search className="h-4 w-4 text-pitch-800" />
            Cek Status
          </Link>
          <Link
            href="/history"
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <History className="h-4 w-4 text-pitch-800" />
            Riwayat Jadwal
          </Link>
        </div>

        {/* Active Matches */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
              Jadwal Bermain Aktif
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {matches.length} jadwal
            </span>
          </div>

          {matches.length === 0 ? (
            <div className="card text-center">
              <p className="text-sm font-medium text-slate-600">
                Belum ada jadwal bermain aktif saat ini.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Tunggu admin membuat jadwal baru.
              </p>
            </div>
          ) : (
            matches.map((m) => {
              let verified = 0;
              let pending = 0;
              let unpaid = 0;
              let rejected = 0;
              for (const mp of m.matchPlayers) {
                if (mp.paymentStatus === "VERIFIED") verified++;
                else if (mp.paymentStatus === "PENDING") pending++;
                else if (mp.paymentStatus === "REJECTED") rejected++;
                else unpaid++;
              }
              const total = m.matchPlayers.length;

              return (
                <Link
                  key={m.id}
                  href={`/matches/${m.id}`}
                  className="card block transition hover:border-pitch-700/40 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {m.title}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            m.status === "OPEN"
                              ? "bg-green-100 text-green-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {m.status === "OPEN" ? "Dibuka" : "Ditutup"}
                        </span>
                      </div>
                      <div className="mt-2 space-y-1 text-xs text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          <span>{formatDateId(m.matchDate)}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          <span>
                            {m.startTime} – {m.endTime} WIB
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          <span>{m.venueName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-[11px] font-medium text-slate-500">
                        Iuran / pemain
                      </div>
                      <div className="text-sm font-bold text-pitch-900">
                        {formatRupiah(m.feePerPlayer)}
                      </div>
                    </div>
                  </div>

                  {/* Summary counters (pending count is admin-only) */}
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-slate-100 px-2 py-2 text-center">
                      <div className="text-base font-bold text-slate-900">{total}</div>
                      <div className="text-[10px] font-semibold text-slate-500">Total</div>
                    </div>
                    <div className="rounded-xl bg-green-50 px-2 py-2 text-center">
                      <div className="text-base font-bold text-green-700">{verified}</div>
                      <div className="text-[10px] font-semibold text-green-700">Lunas</div>
                    </div>
                    <div className="rounded-xl bg-red-50 px-2 py-2 text-center">
                      <div className="text-base font-bold text-red-700">
                        {pending + unpaid + rejected}
                      </div>
                      <div className="text-[10px] font-semibold text-red-700">Belum Lunas</div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-pitch-900">
                    <span>
                      Kuota: {total}/{m.maxPlayers} pemain
                    </span>
                    <span className="inline-flex items-center gap-1">
                      Lihat Detail
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })
          )}
        </section>

        {/* Legend */}
        <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Keterangan Warna Status
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-4">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-green-600" />
              Sudah Lunas
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Pending
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
              Belum Bayar
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-gray-500" />
              Ditolak
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
