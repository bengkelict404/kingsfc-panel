import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status");

    const where =
      statusFilter === "history"
        ? { status: { in: ["COMPLETED", "CANCELLED"] } }
        : statusFilter === "active"
        ? { status: { in: ["OPEN", "CLOSED"] } }
        : {};

    const matches = await prisma.match.findMany({
      where,
      orderBy: [{ matchDate: statusFilter === "history" ? "desc" : "asc" }, { startTime: "asc" }],
      include: {
        matchPlayers: {
          select: {
            paymentStatus: true,
          },
        },
        payments: {
          where: { status: "VERIFIED" },
          select: { expectedAmount: true },
        },
      },
    });

    const data = matches.map((m) => {
      const counts = {
        total: m.matchPlayers.length,
        verified: 0,
        notVerified: 0,
      };
      for (const mp of m.matchPlayers) {
        if (mp.paymentStatus === "VERIFIED") counts.verified++;
        else counts.notVerified++;
      }
      const verifiedRevenue = m.payments.reduce((sum, p) => sum + p.expectedAmount, 0);

      return {
        id: m.id,
        title: m.title,
        matchDate: m.matchDate,
        startTime: m.startTime,
        endTime: m.endTime,
        venueName: m.venueName,
        totalRentalCost: m.totalRentalCost,
        feePerPlayer: m.feePerPlayer,
        paymentDeadline: m.paymentDeadline,
        maxPlayers: m.maxPlayers,
        notes: m.notes,
        status: m.status,
        counts,
        verifiedRevenue,
      };
    });

    return NextResponse.json({ matches: data });
  } catch (err) {
    console.error("GET /api/matches error:", err);
    return NextResponse.json({ error: "Gagal memuat jadwal." }, { status: 500 });
  }
}
