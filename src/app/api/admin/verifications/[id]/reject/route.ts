import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rejectPaymentSchema } from "@/lib/validators";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = rejectPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Alasan penolakan wajib diisi." },
        { status: 400 }
      );
    }

    const { id } = await context.params;
    const payment = await prisma.payment.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!payment) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }
    if (payment.status === "REJECTED") {
      return NextResponse.json({ error: "Transaksi sudah berstatus REJECTED." }, { status: 400 });
    }

    const previousStatus = payment.status;
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "REJECTED",
          rejectionReason: parsed.data.reason,
          verifiedById: admin.id,
          verifiedAt: now,
        },
      });

      for (const item of payment.items) {
        await tx.matchPlayer.update({
          where: { id: item.matchPlayerId },
          data: {
            paymentStatus: "REJECTED",
            currentPaymentId: payment.id,
          },
        });
      }

      await tx.paymentVerificationLog.create({
        data: {
          paymentId: payment.id,
          adminId: admin.id,
          previousStatus,
          newStatus: "REJECTED",
          reason: parsed.data.reason,
        },
      });

      await tx.activityLog.create({
        data: {
          actorId: admin.id,
          action: "PAYMENT_REJECTED",
          entityType: "PAYMENT",
          entityId: payment.id,
          metadata: JSON.stringify({
            transactionCode: payment.transactionCode,
            reason: parsed.data.reason,
          }),
        },
      });

      return p;
    });

    return NextResponse.json({ payment: updated });
  } catch (err) {
    console.error("POST /api/admin/verifications/[id]/reject error:", err);
    return NextResponse.json({ error: "Gagal menolak pembayaran." }, { status: 500 });
  }
}
