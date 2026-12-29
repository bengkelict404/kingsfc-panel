import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateMatchSchema } from "@/lib/validators";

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
    const parsed = updateMatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data update tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.match.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await prisma.match.update({
      where: { id },
      data: {
        ...(d.title !== undefined ? { title: d.title } : {}),
        ...(d.matchDate !== undefined ? { matchDate: d.matchDate } : {}),
        ...(d.startTime !== undefined ? { startTime: d.startTime } : {}),
        ...(d.endTime !== undefined ? { endTime: d.endTime } : {}),
        ...(d.venueName !== undefined ? { venueName: d.venueName } : {}),
        ...(d.totalRentalCost !== undefined ? { totalRentalCost: d.totalRentalCost } : {}),
        ...(d.feePerPlayer !== undefined ? { feePerPlayer: d.feePerPlayer } : {}),
        ...(d.maxPlayers !== undefined ? { maxPlayers: d.maxPlayers } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.paymentDeadline !== undefined
          ? { paymentDeadline: d.paymentDeadline ? new Date(d.paymentDeadline) : null }
          : {}),
      },
    });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: d.status === "COMPLETED" ? "MATCH_COMPLETED" : "MATCH_UPDATED",
        entityType: "MATCH",
        entityId: id,
        metadata: JSON.stringify(d),
      },
    });

    return NextResponse.json({ match: updated });
  } catch (err) {
    console.error("PATCH /api/admin/matches/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui jadwal." }, { status: 500 });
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
    const existing = await prisma.match.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    await prisma.match.delete({ where: { id } });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "MATCH_DELETED",
        entityType: "MATCH",
        entityId: id,
        metadata: JSON.stringify({ title: existing.title }),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/matches/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus jadwal." }, { status: 500 });
  }
}
