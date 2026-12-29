import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const match = await prisma.match.findUnique({
      where: { id },
      include: {
        matchPlayers: {
          orderBy: { createdAt: "asc" },
          include: {
            player: {
              select: {
                id: true,
                fullName: true,
              },
            },
            currentPayment: {
              select: {
                id: true,
                transactionCode: true,
                status: true,
                rejectionReason: true,
              },
            },
          },
        },
      },
    });

    if (!match) {
      return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    const counts = {
      total: match.matchPlayers.length,
      verified: 0,
      notVerified: 0,
    };

    const players = match.matchPlayers.map((mp) => {
      if (mp.paymentStatus === "VERIFIED") counts.verified++;
      else counts.notVerified++;

      return {
        id: mp.id,
        playerId: mp.player.id,
        fullName: mp.player.fullName,
        invitedByName: mp.invitedByName,
        paymentStatus: mp.paymentStatus,
        transactionCode: mp.currentPayment?.transactionCode ?? null,
        rejectionReason:
          mp.paymentStatus === "REJECTED" ? mp.currentPayment?.rejectionReason ?? null : null,
      };
    });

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
        paymentDeadline: match.paymentDeadline,
        maxPlayers: match.maxPlayers,
        notes: match.notes,
        status: match.status,
        counts,
        players,
      },
    });
  } catch (err) {
    console.error("GET /api/matches/[id] error:", err);
    return NextResponse.json({ error: "Gagal memuat detail jadwal." }, { status: 500 });
  }
}
