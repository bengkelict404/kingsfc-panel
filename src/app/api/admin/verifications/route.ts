import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const matchId = searchParams.get("matchId");

    const where: Record<string, unknown> = {};
    if (status && ["PENDING", "VERIFIED", "REJECTED"].includes(status)) {
      where.status = status;
    }
    if (matchId) {
      where.matchId = matchId;
    }

    const payments = await prisma.payment.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      include: {
        match: { select: { id: true, title: true, matchDate: true } },
        bankAccount: { select: { bankName: true, accountNumber: true } },
        qrisSetting: { select: { label: true } },
        verifiedBy: { select: { fullName: true } },
        items: {
          include: {
            matchPlayer: {
              include: { player: { select: { fullName: true } } },
            },
          },
        },
        proofs: {
          select: {
            id: true,
            originalFilename: true,
            mimeType: true,
            fileSizeBytes: true,
            fileSha256: true,
            uploadedAt: true,
          },
        },
      },
    });

    // Check duplicate SHA-256 hashes across proofs
    const hashCounts = new Map<string, number>();
    const allHashes = payments.flatMap((p) => p.proofs.map((pr) => pr.fileSha256));
    if (allHashes.length > 0) {
      const grouped = await prisma.paymentProof.groupBy({
        by: ["fileSha256"],
        where: { fileSha256: { in: allHashes } },
        _count: { id: true },
      });
      for (const g of grouped) {
        hashCounts.set(g.fileSha256, g._count.id);
      }
    }

    const data = payments.map((p) => ({
      id: p.id,
      transactionCode: p.transactionCode,
      status: p.status,
      paymentMethod: p.paymentMethod,
      expectedAmount: p.expectedAmount,
      claimedAmount: p.claimedAmount,
      senderName: p.senderName,
      senderBankOrApp: p.senderBankOrApp,
      paidAt: p.paidAt,
      playerNote: p.playerNote,
      rejectionReason: p.rejectionReason,
      verifiedAt: p.verifiedAt,
      verifiedBy: p.verifiedBy?.fullName ?? null,
      createdAt: p.createdAt,
      match: p.match,
      bankAccount: p.bankAccount,
      qrisSetting: p.qrisSetting,
      players: p.items.map((it) => it.matchPlayer.player.fullName),
      proofs: p.proofs,
      duplicateProofWarning: p.proofs.some((pr) => (hashCounts.get(pr.fileSha256) || 0) > 1),
      amountMismatch: p.claimedAmount !== p.expectedAmount,
    }));

    return NextResponse.json({ payments: data });
  } catch (err) {
    console.error("GET /api/admin/verifications error:", err);
    return NextResponse.json({ error: "Gagal memuat antrean verifikasi." }, { status: 500 });
  }
}
