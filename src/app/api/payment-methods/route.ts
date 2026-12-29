import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const bankAccounts = await prisma.bankAccount.findMany({
      where: { isActive: true },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      select: {
        id: true,
        bankName: true,
        accountNumber: true,
        accountHolderName: true,
        isPrimary: true,
      },
    });

    const qris = await prisma.qrisSetting.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        label: true,
        merchantName: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      bankAccounts,
      qris: qris
        ? {
            ...qris,
            imageUrl: `/api/qris-image/${qris.id}?v=${new Date(qris.updatedAt).getTime()}`,
          }
        : null,
    });
  } catch (err) {
    console.error("GET /api/payment-methods error:", err);
    return NextResponse.json({ error: "Gagal memuat metode pembayaran." }, { status: 500 });
  }
}
