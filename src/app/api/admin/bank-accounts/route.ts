import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { bankAccountSchema } from "@/lib/validators";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bankAccounts = await prisma.bankAccount.findMany({
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ bankAccounts });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = bankAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data rekening tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const bankAccount = await prisma.$transaction(async (tx) => {
      if (d.isPrimary) {
        await tx.bankAccount.updateMany({ data: { isPrimary: false } });
      }
      return tx.bankAccount.create({
        data: {
          bankName: d.bankName.trim(),
          accountNumber: d.accountNumber.trim(),
          accountHolderName: d.accountHolderName.trim(),
          isActive: d.isActive ?? true,
          isPrimary: d.isPrimary ?? false,
          updatedById: admin.id,
        },
      });
    });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "BANK_CREATED",
        entityType: "BANK_ACCOUNT",
        entityId: bankAccount.id,
        metadata: JSON.stringify({ bankName: bankAccount.bankName }),
      },
    });

    return NextResponse.json({ bankAccount }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/bank-accounts error:", err);
    return NextResponse.json({ error: "Gagal menambahkan rekening bank." }, { status: 500 });
  }
}
