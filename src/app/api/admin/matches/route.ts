import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createMatchSchema } from "@/lib/validators";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const matches = await prisma.match.findMany({
    orderBy: [{ matchDate: "desc" }, { startTime: "asc" }],
    include: {
      matchPlayers: { select: { paymentStatus: true } },
      payments: {
        where: { status: "VERIFIED" },
        select: { expectedAmount: true },
      },
    },
  });

  return NextResponse.json({
    matches: matches.map((m) => {
      const counts = { total: m.matchPlayers.length, verified: 0, pending: 0, unpaid: 0, rejected: 0 };
      for (const mp of m.matchPlayers) {
        if (mp.paymentStatus === "VERIFIED") counts.verified++;
        else if (mp.paymentStatus === "PENDING") counts.pending++;
        else if (mp.paymentStatus === "REJECTED") counts.rejected++;
        else counts.unpaid++;
      }
      return {
        ...m,
        counts,
        verifiedRevenue: m.payments.reduce((s, p) => s + p.expectedAmount, 0),
        matchPlayers: undefined,
        payments: undefined,
      };
    }),
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createMatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data jadwal tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const match = await prisma.match.create({
      data: {
        title: d.title,
        matchDate: d.matchDate,
        startTime: d.startTime,
        endTime: d.endTime,
        venueName: d.venueName,
        totalRentalCost: d.totalRentalCost,
        feePerPlayer: d.feePerPlayer,
        paymentDeadline: d.paymentDeadline ? new Date(d.paymentDeadline) : null,
        maxPlayers: d.maxPlayers,
        notes: d.notes || null,
        status: "OPEN",
        createdById: admin.id,
      },
    });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "MATCH_CREATED",
        entityType: "MATCH",
        entityId: match.id,
        metadata: JSON.stringify({ title: match.title, matchDate: match.matchDate }),
      },
    });

    return NextResponse.json({ match }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/matches error:", err);
    return NextResponse.json({ error: "Gagal membuat jadwal baru." }, { status: 500 });
  }
}
