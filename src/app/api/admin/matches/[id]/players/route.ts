import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addMatchPlayerSchema } from "@/lib/validators";
import { normalizeName } from "@/lib/utils";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: matchId } = await context.params;
    const body = await req.json();
    const parsed = addMatchPlayerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Nama pemain tidak valid." },
        { status: 400 }
      );
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: { matchPlayers: true },
    });
    if (!match) {
      return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    const norm = normalizeName(parsed.data.fullName);
    let profile = await prisma.playerProfile.findFirst({ where: { normalizedName: norm } });
    if (!profile) {
      profile = await prisma.playerProfile.create({
        data: {
          fullName: parsed.data.fullName.trim(),
          normalizedName: norm,
          phone: parsed.data.phone || null,
        },
      });
    }

    const existingMp = await prisma.matchPlayer.findUnique({
      where: { matchId_playerId: { matchId, playerId: profile.id } },
    });
    if (existingMp) {
      return NextResponse.json(
        { error: "Pemain sudah terdaftar pada jadwal ini." },
        { status: 409 }
      );
    }

    const mp = await prisma.matchPlayer.create({
      data: {
        matchId,
        playerId: profile.id,
        addedByRole: "ADMIN",
        invitedByName: parsed.data.invitedByName || null,
        paymentStatus: "UNPAID",
      },
      include: { player: true },
    });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "MATCH_PLAYER_ADDED",
        entityType: "MATCH_PLAYER",
        entityId: mp.id,
        metadata: JSON.stringify({ matchId, fullName: profile.fullName }),
      },
    });

    return NextResponse.json({ matchPlayer: mp }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/matches/[id]/players error:", err);
    return NextResponse.json({ error: "Gagal menambahkan pemain." }, { status: 500 });
  }
}
