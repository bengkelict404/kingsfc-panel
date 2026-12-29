import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { matchId } = await context.params;
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        matchPlayers: {
          orderBy: { createdAt: "asc" },
          include: {
            player: { select: { fullName: true } },
            currentPayment: {
              select: {
                transactionCode: true,
                paymentMethod: true,
                verifiedAt: true,
                rejectionReason: true,
              },
            },
          },
        },
        payments: {
          select: {
            status: true,
            expectedAmount: true,
          },
        },
      },
    });

    if (!match) {
      return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    const counts = {
      totalPlayers: match.matchPlayers.length,
      verifiedCount: 0,
      pendingCount: 0,
      unpaidCount: 0,
      rejectedCount: 0,
    };

    for (const mp of match.matchPlayers) {
      if (mp.paymentStatus === "VERIFIED") counts.verifiedCount++;
      else if (mp.paymentStatus === "PENDING") counts.pendingCount++;
      else if (mp.paymentStatus === "REJECTED") counts.rejectedCount++;
      else counts.unpaidCount++;
    }

    // ONLY VERIFIED payments are counted toward total received
    const totalVerifiedReceived = match.payments
      .filter((p) => p.status === "VERIFIED")
      .reduce((sum, p) => sum + p.expectedAmount, 0);

    const totalExpectedFromRoster = counts.totalPlayers * match.feePerPlayer;
    const totalRemainingFromRoster = Math.max(0, totalExpectedFromRoster - totalVerifiedReceived);
    const totalRemainingFromRental = Math.max(0, match.totalRentalCost - totalVerifiedReceived);

    return NextResponse.json({
      match: {
        id: match.id,
        title: match.title,
        matchDate: match.matchDate,
        startTime: match.startTime,
        endTime: match.endTime,
        venueName: match.venueName,
        totalRentalCost: match.totalRentalCost,
        feePerPlayer: match.feePerPlayer,
        status: match.status,
      },
      summary: {
        ...counts,
        totalVerifiedReceived,
        totalExpectedFromRoster,
        totalRemainingFromRoster,
        totalRemainingFromRental,
      },
      players: match.matchPlayers.map((mp) => ({
        id: mp.id,
        fullName: mp.player.fullName,
        paymentStatus: mp.paymentStatus,
        fee: match.feePerPlayer,
        transactionCode: mp.currentPayment?.transactionCode ?? null,
        paymentMethod: mp.currentPayment?.paymentMethod ?? null,
        verifiedAt: mp.currentPayment?.verifiedAt ?? null,
        rejectionReason: mp.currentPayment?.rejectionReason ?? null,
      })),
    });
  } catch (err) {
    console.error("GET /api/admin/reports/[matchId] error:", err);
    return NextResponse.json({ error: "Gagal memuat laporan keuangan." }, { status: 500 });
  }
}
