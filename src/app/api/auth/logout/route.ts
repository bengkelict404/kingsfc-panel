import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await prisma.activityLog.create({
      data: {
        actorId: user.id,
        action: "ADMIN_LOGOUT",
        entityType: "USER",
        entityId: user.id,
      },
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
