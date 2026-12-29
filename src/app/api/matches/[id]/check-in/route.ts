import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizeName } from "@/lib/utils";

const checkInSchema = z.object({
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  invitedByName: z.string().trim().max(100).optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: matchId } = await context.params;
    const body = await req.json();
    const parsed = checkInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Nama tidak valid." },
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
    if (match.status !== "OPEN") {
      return NextResponse.json(
        { error: "Absen untuk jadwal ini sudah ditutup." },
        { status: 400 }
      );
    }
    if (match.matchPlayers.length >= match.maxPlayers) {
      return NextResponse.json(
        { error: `Kuota pemain sudah penuh (${match.maxPlayers}/${match.maxPlayers}).` },
        { status: 400 }
      );
    }

    const fullName = parsed.data.fullName.trim();
    const norm = normalizeName(fullName);

    let profile = await prisma.playerProfile.findFirst({
      where: { normalizedName: norm },
    });
    if (!profile) {
      profile = await prisma.playerProfile.create({
        data: {
          fullName,
          normalizedName: norm,
          isActive: true,
        },
      });
    }

    const existing = await prisma.matchPlayer.findUnique({
      where: { matchId_playerId: { matchId, playerId: profile.id } },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Nama "${profile.fullName}" sudah ada di daftar pemain jadwal ini.` },
        { status: 409 }
      );
    }

    const matchPlayer = await prisma.matchPlayer.create({
      data: {
        matchId,
        playerId: profile.id,
        addedByRole: "PLAYER",
        invitedByName: parsed.data.invitedByName?.trim() || null,
        paymentStatus: "UNPAID",
      },
      include: {
        player: { select: { id: true, fullName: true } },
      },
    });

    await prisma.activityLog.create({
      data: {
        action: "PLAYER_CHECKED_IN",
        entityType: "MATCH_PLAYER",
        entityId: matchPlayer.id,
        metadata: JSON.stringify({ matchId, fullName: profile.fullName }),
      },
    });

    return NextResponse.json(
      {
        message: `Mantap! "${profile.fullName}" berhasil absen dan masuk ke daftar pemain.`,
        matchPlayer: {
          id: matchPlayer.id,
          fullName: matchPlayer.player.fullName,
          paymentStatus: matchPlayer.paymentStatus,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/matches/[id]/check-in error:", err);
    return NextResponse.json({ error: "Gagal menyimpan absen main." }, { status: 500 });
  }
}
