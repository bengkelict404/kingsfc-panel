import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();

    if (!q || q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const qUpper = q.toUpperCase();
    const qLower = q.toLowerCase();

    const payments = await prisma.payment.findMany({
      where: {
        OR: [
          { transactionCode: { contains: qUpper } },
          { senderName: { contains: q } },
          {
            items: {
              some: {
                matchPlayer: {
                  player: {
                    normalizedName: { contains: qLower },
                  },
                },
              },
            },
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        transactionCode: true,
        status: true,
        paymentMethod: true,
        expectedAmount: true,
        claimedAmount: true,
        senderName: true,
        paidAt: true,
        rejectionReason: true,
        verifiedAt: true,
        createdAt: true,
        match: {
          select: {
            id: true,
            title: true,
            matchDate: true,
            venueName: true,
          },
        },
        items: {
          select: {
            matchPlayer: {
              select: {
                player: {
                  select: { fullName: true },
                },
              },
            },
          },
        },
      },
    });

    const results = payments.map((p) => ({
      id: p.id,
      transactionCode: p.transactionCode,
      status: p.status,
      paymentMethod: p.paymentMethod,
      expectedAmount: p.expectedAmount,
      claimedAmount: p.claimedAmount,
      senderName: p.senderName,
      paidAt: p.paidAt,
      rejectionReason: p.rejectionReason,
      verifiedAt: p.verifiedAt,
      createdAt: p.createdAt,
      match: p.match,
      players: p.items.map((it) => it.matchPlayer.player.fullName),
    }));

    return NextResponse.json({ results });
  } catch (err) {
    console.error("GET /api/payments/status error:", err);
    return NextResponse.json({ error: "Gagal mencari status pembayaran." }, { status: 500 });
  }
}
