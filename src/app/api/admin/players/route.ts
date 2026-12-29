import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normalizeName } from "@/lib/utils";
import { z } from "zod";

const createPlayerSchema = z.object({
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  phone: z.string().max(30).optional().nullable(),
  notes: z.string().max(300).optional().nullable(),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const players = await prisma.playerProfile.findMany({
    orderBy: { fullName: "asc" },
    include: {
      _count: { select: { matchPlayers: true } },
    },
  });

  return NextResponse.json({ players });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createPlayerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid." },
        { status: 400 }
      );
    }

    const norm = normalizeName(parsed.data.fullName);
    const existing = await prisma.playerProfile.findFirst({ where: { normalizedName: norm } });
    if (existing) {
      return NextResponse.json({ error: "Nama pemain sudah ada." }, { status: 409 });
    }

    const player = await prisma.playerProfile.create({
      data: {
        fullName: parsed.data.fullName,
        normalizedName: norm,
        phone: parsed.data.phone || null,
        notes: parsed.data.notes || null,
      },
    });

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "PLAYER_CREATED",
        entityType: "PLAYER_PROFILE",
        entityId: player.id,
        metadata: JSON.stringify({ fullName: player.fullName }),
      },
    });

    return NextResponse.json({ player }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/players error:", err);
    return NextResponse.json({ error: "Gagal menambah pemain." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID pemain wajib diisi." }, { status: 400 });
    }

    await prisma.playerProfile.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Pemain tidak dapat dihapus karena sudah terhubung dengan jadwal bermain." },
      { status: 409 }
    );
  }
}
