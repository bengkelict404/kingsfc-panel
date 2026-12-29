import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateBankAccountSchema } from "@/lib/validators";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateBankAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data rekening tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.bankAccount.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Rekening tidak ditemukan." }, { status: 404 });
    }

    const d = parsed.data;
    const bankAccount = await prisma.$transaction(async (tx) => {
      if (d.isPrimary === true) {
        await tx.bankAccount.updateMany({ data: { isPrimary: false } });
      }
      return tx.bankAccount.update({
        where: { id },
        data: {
          ...(d.bankName !== undefined ? { bankName: d.bankName.trim() } : {}),
          ...(d.accountNumber !== undefined ? { accountNumber: d.accountNumber.trim() } : {}),
          ...(d.accountHolderName !== undefined
            ? { accountHolderName: d.accountHolderName.trim() }
            : {}),
          ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
          ...(d.isPrimary !== undefined ? { isPrimary: d.isPrimary } : {}),
          updatedById: admin.id,
        },
      });
    });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "BANK_UPDATED",
        entityType: "BANK_ACCOUNT",
        entityId: id,
        metadata: JSON.stringify(d),
      },
    });

    return NextResponse.json({ bankAccount });
  } catch (err) {
    console.error("PATCH /api/admin/bank-accounts/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui rekening." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.bankAccount.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Rekening tidak ditemukan." }, { status: 404 });
    }

    await prisma.bankAccount.delete({ where: { id } });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "BANK_DELETED",
        entityType: "BANK_ACCOUNT",
        entityId: id,
        metadata: JSON.stringify({ bankName: existing.bankName }),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/bank-accounts/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus rekening." }, { status: 500 });
  }
}
