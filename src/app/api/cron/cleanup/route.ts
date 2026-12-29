import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { deletePrivateFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 14);
    const cutoffDateStr = cutoff.toISOString().slice(0, 10); // YYYY-MM-DD

    const oldMatches = await prisma.match.findMany({
      where: {
        matchDate: { lt: cutoffDateStr },
      },
      include: {
        payments: {
          include: {
            proofs: { select: { storagePath: true } },
          },
        },
      },
    });

    let deletedProofFiles = 0;
    for (const match of oldMatches) {
      for (const payment of match.payments) {
        for (const proof of payment.proofs) {
          await deletePrivateFile(proof.storagePath);
          deletedProofFiles++;
        }
      }
      await prisma.match.delete({ where: { id: match.id } });
    }

    // Also prune activity logs older than 14 days
    const prunedLogs = await prisma.activityLog.deleteMany({
      where: { createdAt: { lt: cutoff } },
    });

    return NextResponse.json({
      ok: true,
      cutoffDate: cutoffDateStr,
      deletedMatches: oldMatches.length,
      deletedProofFiles,
      prunedLogs: prunedLogs.count,
    });
  } catch (err) {
    console.error("Cron cleanup error:", err);
    return NextResponse.json({ error: "Cleanup failed" }, { status: 500 });
  }
}
