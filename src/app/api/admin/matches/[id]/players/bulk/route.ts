import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeName } from "@/lib/utils";

const bulkPlayersSchema = z.object({
  names: z.array(z.string().trim().min(2).max(100)).min(1, "Minimal 1 nama pemain"),
});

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
    const parsed = bulkPlayersSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Daftar nama tidak valid." },
        { status: 400 }
      );
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: { matchPlayers: { include: { player: true } } },
    });
    if (!match) {
      return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    const existingNorms = new Set(
      match.matchPlayers.map((mp) => normalizeName(mp.player.fullName))
    );

    const added: string[] = [];
    const skipped: string[] = [];
    const seenInput = new Set<string>();

    for (const raw of parsed.data.names) {
      const clean = raw.trim().replace(/\s+/g, " ");
      const norm = normalizeName(clean);
      if (clean.length < 2 || seenInput.has(norm)) continue;
      seenInput.add(norm);

      if (existingNorms.has(norm)) {
        skipped.push(clean);
        continue;
      }

      let profile = await prisma.playerProfile.findFirst({
        where: { normalizedName: norm },
      });
      if (!profile) {
        profile = await prisma.playerProfile.create({
          data: {
            fullName: clean,
            normalizedName: norm,
            isActive: true,
          },
        });
      }

      await prisma.matchPlayer.create({
        data: {
          matchId,
          playerId: profile.id,
          addedByRole: "ADMIN",
          paymentStatus: "UNPAID",
        },
      });

      existingNorms.add(norm);
      added.push(clean);
    }

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "MATCH_PLAYERS_BULK_IMPORTED",
        entityType: "MATCH",
        entityId: matchId,
        metadata: JSON.stringify({ addedCount: added.length, skippedCount: skipped.length }),
      },
    });

    return NextResponse.json(
      {
        message: `${added.length} pemain berhasil dimasukkan${
          skipped.length > 0 ? `, ${skipped.length} dilewati (sudah ada)` : ""
        }.`,
        added,
        skipped,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/admin/matches/[id]/players/bulk error:", err);
    return NextResponse.json(
      { error: "Gagal mengimpor daftar pemain." },
      { status: 500 }
    );
  }
}
