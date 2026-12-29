import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { readPrivateFile } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ proofId: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { proofId } = await context.params;
    const proof = await prisma.paymentProof.findUnique({
      where: { id: proofId },
    });

    if (!proof) {
      return NextResponse.json({ error: "Bukti pembayaran tidak ditemukan." }, { status: 404 });
    }

    const buffer = await readPrivateFile(proof.storagePath);
    if (!buffer) {
      return NextResponse.json({ error: "File bukti tidak ditemukan di server." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": proof.mimeType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(proof.originalFilename)}"`,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("GET /api/admin/proofs/[proofId]/file error:", err);
    return NextResponse.json({ error: "Gagal membuka file bukti." }, { status: 500 });
  }
}
