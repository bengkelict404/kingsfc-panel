import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { savePrivateFile } from "@/lib/storage";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const qris = await prisma.qrisSetting.findFirst({
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({
    qris: qris
      ? {
          id: qris.id,
          label: qris.label,
          merchantName: qris.merchantName,
          isActive: qris.isActive,
          updatedAt: qris.updatedAt,
          imageUrl: `/api/qris-image/${qris.id}?v=${new Date(qris.updatedAt).getTime()}`,
        }
      : null,
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("image");
    const label = String(formData.get("label") || "QRIS Resmi KINGS FC").trim();
    const merchantName = String(formData.get("merchantName") || "").trim() || null;
    const isActive = formData.get("isActive") !== "false";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File gambar QRIS wajib diunggah (JPG atau PNG)." },
        { status: 400 }
      );
    }

    const saved = await savePrivateFile(file, "qris");

    const qris = await prisma.$transaction(async (tx) => {
      // Deactivate older QRIS rows if new one is active
      if (isActive) {
        await tx.qrisSetting.updateMany({ data: { isActive: false } });
      }
      return tx.qrisSetting.create({
        data: {
          label,
          merchantName,
          imageStoragePath: saved.storagePath,
          isActive,
          updatedById: admin.id,
        },
      });
    });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "QRIS_REPLACED",
        entityType: "QRIS_SETTING",
        entityId: qris.id,
        metadata: JSON.stringify({ label, merchantName, isActive }),
      },
    });

    return NextResponse.json(
      {
        qris: {
          id: qris.id,
          label: qris.label,
          merchantName: qris.merchantName,
          isActive: qris.isActive,
          updatedAt: qris.updatedAt,
          imageUrl: `/api/qris-image/${qris.id}?v=${new Date(qris.updatedAt).getTime()}`,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/admin/qris error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengunggah QRIS." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const isActive = Boolean(body.isActive);
    const id = String(body.id || "");
    if (!id) {
      return NextResponse.json({ error: "ID QRIS tidak valid." }, { status: 400 });
    }

    const updated = await prisma.qrisSetting.update({
      where: { id },
      data: {
        isActive,
        ...(typeof body.label === "string" ? { label: body.label.trim() } : {}),
        ...(typeof body.merchantName === "string"
          ? { merchantName: body.merchantName.trim() || null }
          : {}),
        updatedById: admin.id,
      },
    });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "QRIS_UPDATED",
        entityType: "QRIS_SETTING",
        entityId: updated.id,
        metadata: JSON.stringify({ isActive }),
      },
    });

    return NextResponse.json({ qris: updated });
  } catch (err) {
    console.error("PATCH /api/admin/qris error:", err);
    return NextResponse.json({ error: "Gagal mengubah status QRIS." }, { status: 500 });
  }
}
