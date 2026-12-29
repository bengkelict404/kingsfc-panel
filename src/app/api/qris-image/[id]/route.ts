import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readPrivateFile } from "@/lib/storage";
import { requireAdmin } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const qris = await prisma.qrisSetting.findUnique({ where: { id } });
    if (!qris) {
      return NextResponse.json({ error: "QRIS tidak ditemukan." }, { status: 404 });
    }

    // If inactive, only Admin may preview it
    if (!qris.isActive) {
      const admin = await requireAdmin();
      if (!admin) {
        return NextResponse.json({ error: "QRIS sedang nonaktif." }, { status: 403 });
      }
    }

    const buffer = await readPrivateFile(qris.imageStoragePath);
    if (!buffer) {
      return NextResponse.json({ error: "File gambar QRIS tidak ditemukan." }, { status: 404 });
    }

    const ext = qris.imageStoragePath.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": ext,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("GET /api/qris-image/[id] error:", err);
    return NextResponse.json({ error: "Gagal membaca gambar QRIS." }, { status: 500 });
  }
}
