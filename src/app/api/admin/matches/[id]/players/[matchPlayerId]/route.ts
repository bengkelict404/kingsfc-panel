import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; matchPlayerId: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: matchId, matchPlayerId } = await context.params;
    const mp = await prisma.matchPlayer.findFirst({
      where: { id: matchPlayerId, matchId },
      include: { player: true },
    });
    if (!mp) {
      return NextResponse.json({ error: "Pemain tidak ditemukan di jadwal ini." }, { status: 404 });
    }

    await prisma.matchPlayer.delete({ where: { id: mp.id } });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "MATCH_PLAYER_REMOVED",
        entityType: "MATCH_PLAYER",
        entityId: mp.id,
        metadata: JSON.stringify({ matchId, fullName: mp.player.fullName }),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE match player error:", err);
    return NextResponse.json({ error: "Gagal menghapus pemain." }, { status: 500 });
  }
}
