import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        match: true,
        bankAccount: true,
        qrisSetting: { select: { id: true, label: true, merchantName: true } },
        verifiedBy: { select: { fullName: true, email: true } },
        items: {
          include: {
            matchPlayer: {
              include: { player: { select: { id: true, fullName: true } } },
            },
          },
        },
        proofs: true,
        verificationLogs: {
          orderBy: { createdAt: "desc" },
          include: { admin: { select: { fullName: true } } },
        },
      },
    });

    if (!payment) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    const hashes = payment.proofs.map((pr) => pr.fileSha256);
    const otherProofs =
      hashes.length > 0
        ? await prisma.paymentProof.findMany({
            where: {
              fileSha256: { in: hashes },
              paymentId: { not: payment.id },
            },
            include: {
              payment: {
                select: { id: true, transactionCode: true, status: true, senderName: true },
              },
            },
          })
        : [];

    return NextResponse.json({
      payment: {
        ...payment,
        players: payment.items.map((it) => ({
          matchPlayerId: it.matchPlayerId,
          fullName: it.matchPlayer.player.fullName,
          amount: it.amount,
          currentStatus: it.matchPlayer.paymentStatus,
        })),
        amountMismatch: payment.claimedAmount !== payment.expectedAmount,
        duplicateProofs: otherProofs.map((op) => ({
          proofId: op.id,
          paymentId: op.payment.id,
          transactionCode: op.payment.transactionCode,
          status: op.payment.status,
          senderName: op.payment.senderName,
        })),
      },
    });
  } catch (err) {
    console.error("GET /api/admin/verifications/[id] error:", err);
    return NextResponse.json({ error: "Gagal memuat detail transaksi." }, { status: 500 });
  }
}
