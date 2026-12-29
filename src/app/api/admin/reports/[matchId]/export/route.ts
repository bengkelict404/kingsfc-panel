import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { escapeCsvCell } from "@/lib/utils";

export async function GET(
  _req: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { matchId } = await context.params;
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        matchPlayers: {
          orderBy: { createdAt: "asc" },
          include: {
            player: { select: { fullName: true } },
            currentPayment: {
              select: {
                transactionCode: true,
                paymentMethod: true,
                senderName: true,
                paidAt: true,
                verifiedAt: true,
                rejectionReason: true,
              },
            },
          },
        },
        payments: {
          where: { status: "VERIFIED" },
          select: { expectedAmount: true },
        },
      },
    });

    if (!match) {
      return NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    const totalVerified = match.payments.reduce((s, p) => s + p.expectedAmount, 0);

    const lines: string[] = [
      ["Laporan Keuangan", match.title].map(escapeCsvCell).join(","),
      ["Tanggal", `${match.matchDate} ${match.startTime}-${match.endTime}`].map(escapeCsvCell).join(","),
      ["Lapangan", match.venueName].map(escapeCsvCell).join(","),
      ["Total Biaya Sewa", match.totalRentalCost].map(escapeCsvCell).join(","),
      ["Total Uang Diterima (VERIFIED)", totalVerified].map(escapeCsvCell).join(","),
      ["Selisih Kurang dari Sewa", Math.max(0, match.totalRentalCost - totalVerified)].map(escapeCsvCell).join(","),
      "",
      [
        "No",
        "Nama Pemain",
        "Status Pembayaran",
        "Nominal Iuran",
        "Kode Transaksi",
        "Metode",
        "Pengirim",
        "Tanggal Bayar",
        "Alasan Penolakan",
      ]
        .map(escapeCsvCell)
        .join(","),
    ];

    match.matchPlayers.forEach((mp, idx) => {
      lines.push(
        [
          idx + 1,
          mp.player.fullName,
          mp.paymentStatus,
          match.feePerPlayer,
          mp.currentPayment?.transactionCode ?? "",
          mp.currentPayment?.paymentMethod ?? "",
          mp.currentPayment?.senderName ?? "",
          mp.currentPayment?.paidAt ?? "",
          mp.currentPayment?.rejectionReason ?? "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    });

    // Add UTF-8 BOM for clean Excel compatibility
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const safeTitle = match.title.replace(/[^a-zA-Z0-9_-]+/g, "_");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="Laporan_${safeTitle}_${match.matchDate}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Export CSV error:", err);
    return NextResponse.json({ error: "Gagal mengekspor CSV." }, { status: 500 });
  }
}
