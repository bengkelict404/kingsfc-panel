import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, MapPin, Wallet, Users, AlertCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { PublicHeader } from "@/components/PublicHeader";
import { MatchPlayerFilterList } from "@/components/MatchPlayerFilterList";
import { formatDateId, formatDateTimeId, formatRupiah } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const match = await prisma.match.findUnique({
    where: { id },
    include: {
      matchPlayers: {
        orderBy: { createdAt: "asc" },
        include: {
          player: { select: { fullName: true } },
          currentPayment: {
            select: {
              transactionCode: true,
              rejectionReason: true,
            },
          },
        },
      },
    },
  });

  if (!match) notFound();

  const players = match.matchPlayers.map((mp) => ({
    id: mp.id,
    fullName: mp.player.fullName,
    invitedByName: mp.invitedByName,
    paymentStatus: mp.paymentStatus,
    transactionCode: mp.currentPayment?.transactionCode ?? null,
    rejectionReason:
      mp.paymentStatus === "REJECTED" ? mp.currentPayment?.rejectionReason ?? null : null,
  }));

  const verified = players.filter((p) => p.paymentStatus === "VERIFIED").length;
  const notVerified = players.length - verified;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <PublicHeader />

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Dashboard
        </Link>

        <section className="card space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">{match.title}</h1>
              <div className="mt-2 space-y-1.5 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-pitch-800" />
                  <span>{formatDateId(match.matchDate)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-pitch-800" />
                  <span>
                    {match.startTime} – {match.endTime} WIB
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-pitch-800" />
                  <span>{match.venueName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-pitch-800" />
                  <span>
                    Terdaftar: <strong>{players.length}</strong> / {match.maxPlayers} pemain
                  </span>
                </div>
              </div>
            </div>

            <div className="shrink-0 rounded-xl bg-pitch-50 px-3 py-2 text-right">
              <div className="text-[11px] font-semibold text-pitch-800">Iuran / orang</div>
              <div className="text-base font-bold text-pitch-950">
                {formatRupiah(match.feePerPlayer)}
              </div>
            </div>
          </div>

          {match.paymentDeadline && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Batas waktu pembayaran: {formatDateTimeId(match.paymentDeadline)}
            </div>
          )}

          {match.notes && (
            <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              {match.notes}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rounded-xl bg-slate-100 p-2 text-center">
              <div className="text-lg font-bold text-slate-900">{players.length}</div>
              <div className="text-[10px] font-semibold text-slate-600">Total</div>
            </div>
            <div className="rounded-xl bg-green-50 p-2 text-center">
              <div className="text-lg font-bold text-green-700">{verified}</div>
              <div className="text-[10px] font-semibold text-green-700">Lunas</div>
            </div>
            <div className="rounded-xl bg-red-50 p-2 text-center">
              <div className="text-lg font-bold text-red-700">{notVerified}</div>
              <div className="text-[10px] font-semibold text-red-700">Belum Lunas</div>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            Daftar Pemain & Status
          </h2>
          <MatchPlayerFilterList players={players} />
        </section>
      </main>

      {match.status === "OPEN" && (
        <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white/95 p-3 backdrop-blur">
          <div className="mx-auto max-w-2xl">
            <Link href={`/pay?matchId=${match.id}`} className="btn-primary w-full py-3.5">
              <Wallet className="h-4 w-4" />
              BAYAR SEKARANG
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
