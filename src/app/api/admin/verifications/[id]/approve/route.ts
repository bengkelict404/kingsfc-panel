import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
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
      include: { items: true },
    });

    if (!payment) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }
    if (payment.status === "VERIFIED") {
      return NextResponse.json({ error: "Transaksi sudah berstatus VERIFIED." }, { status: 400 });
    }

    const previousStatus = payment.status;
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "VERIFIED",
          rejectionReason: null,
          verifiedById: admin.id,
          verifiedAt: now,
        },
      });

      for (const item of payment.items) {
        await tx.matchPlayer.update({
          where: { id: item.matchPlayerId },
          data: {
            paymentStatus: "VERIFIED",
            currentPaymentId: payment.id,
          },
        });
      }

      await tx.paymentVerificationLog.create({
        data: {
          paymentId: payment.id,
          adminId: admin.id,
          previousStatus,
          newStatus: "VERIFIED",
          reason: "Dikonfirmasi setelah pengecekan mutasi oleh admin",
        },
      });

      await tx.activityLog.create({
        data: {
          actorId: admin.id,
          action: "PAYMENT_APPROVED",
          entityType: "PAYMENT",
          entityId: payment.id,
          metadata: JSON.stringify({
            transactionCode: payment.transactionCode,
            expectedAmount: payment.expectedAmount,
          }),
        },
      });

      return p;
    });

    return NextResponse.json({ payment: updated });
  } catch (err) {
    console.error("POST /api/admin/verifications/[id]/approve error:", err);
    return NextResponse.json({ error: "Gagal menyetujui pembayaran." }, { status: 500 });
  }
}
