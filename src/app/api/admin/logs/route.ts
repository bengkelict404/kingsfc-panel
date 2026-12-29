import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [verificationLogs, activityLogs] = await Promise.all([
    prisma.paymentVerificationLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        admin: { select: { fullName: true } },
        payment: { select: { transactionCode: true, expectedAmount: true } },
      },
    }),
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 80,
      include: {
        actor: { select: { fullName: true, role: true } },
      },
    }),
  ]);

  return NextResponse.json({ verificationLogs, activityLogs });
}
