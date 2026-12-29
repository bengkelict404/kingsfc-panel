import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { deletePrivateFile, savePrivateFile } from "@/lib/storage";
import { submitPaymentMetaSchema } from "@/lib/validators";
import { generateTransactionCode, normalizeName } from "@/lib/utils";

export async function POST(req: Request) {
  let savedStoragePath: string | null = null;
  try {
    const formData = await req.formData();
    const file = formData.get("proof");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Bukti pembayaran wajib diunggah (JPG, JPEG, PNG, atau PDF)." },
        { status: 400 }
      );
    }

    let selectedMatchPlayerIds: string[] = [];
    let newPlayerNames: string[] = [];
    try {
      const rawSelected = formData.get("selectedMatchPlayerIds");
      const rawNew = formData.get("newPlayerNames");
      if (typeof rawSelected === "string" && rawSelected.trim()) {
        selectedMatchPlayerIds = JSON.parse(rawSelected);
      }
      if (typeof rawNew === "string" && rawNew.trim()) {
        newPlayerNames = JSON.parse(rawNew);
      }
    } catch {
      return NextResponse.json({ error: "Format daftar pemain tidak valid." }, { status: 400 });
    }

    const parsed = submitPaymentMetaSchema.safeParse({
      matchId: formData.get("matchId"),
      selectedMatchPlayerIds,
      newPlayerNames,
      paymentMethod: formData.get("paymentMethod"),
      bankAccountId: formData.get("bankAccountId") || null,
      qrisSettingId: formData.get("qrisSettingId") || null,
      claimedAmount: formData.get("claimedAmount") || null,
      senderName: formData.get("senderName") || null,
      senderBankOrApp: formData.get("senderBankOrApp") || null,
      paidAt: formData.get("paidAt") || null,
      playerNote: formData.get("playerNote") || null,
      idempotencyKey: formData.get("idempotencyKey"),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pembayaran tidak valid." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Deduplicate new player names
    const uniqueNewNames: string[] = [];
    const seenNorm = new Set<string>();
    for (const raw of data.newPlayerNames) {
      const clean = raw.trim();
      const norm = normalizeName(clean);
      if (clean.length >= 2 && !seenNorm.has(norm)) {
        seenNorm.add(norm);
        uniqueNewNames.push(clean);
      }
    }

    const uniqueSelectedIds = Array.from(new Set(data.selectedMatchPlayerIds));
    const totalPlayersSelected = uniqueSelectedIds.length + uniqueNewNames.length;
    if (totalPlayersSelected === 0) {
      return NextResponse.json(
        { error: "Pilih minimal satu nama pemain atau tambahkan nama baru." },
        { status: 400 }
      );
    }

    // Check idempotency key to prevent double submission
    const existingByIdem = await prisma.payment.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      select: { transactionCode: true, status: true },
    });
    if (existingByIdem) {
      return NextResponse.json(
        {
          message:
            "Terima kasih! Bukti pembayaran berhasil dikirim dan sedang menunggu verifikasi admin.",
          transactionCode: existingByIdem.transactionCode,
          status: existingByIdem.status,
          duplicateSubmission: true,
        },
        { status: 200 }
      );
    }

    // Verify match exists and is OPEN
    const match = await prisma.match.findUnique({
      where: { id: data.matchId },
      include: { matchPlayers: { include: { player: true } } },
    });
    if (!match) {
      return NextResponse.json({ error: "Jadwal bermain tidak ditemukan." }, { status: 404 });
    }
    if (match.status !== "OPEN") {
      return NextResponse.json(
        { error: "Pembayaran untuk jadwal ini sudah ditutup." },
        { status: 400 }
      );
    }

    // Validate selected existing match players & block duplicate PENDING/VERIFIED
    const selectedMatchPlayers = match.matchPlayers.filter((mp) =>
      uniqueSelectedIds.includes(mp.id)
    );
    if (selectedMatchPlayers.length !== uniqueSelectedIds.length) {
      return NextResponse.json(
        { error: "Sebagian nama pemain yang dipilih tidak ditemukan pada jadwal ini." },
        { status: 400 }
      );
    }

    const blockedPlayers = selectedMatchPlayers.filter(
      (mp) => mp.paymentStatus === "PENDING" || mp.paymentStatus === "VERIFIED"
    );
    if (blockedPlayers.length > 0) {
      const names = blockedPlayers.map((b) => b.player.fullName).join(", ");
      return NextResponse.json(
        {
          error: `Pemain berikut sudah memiliki pembayaran aktif (PENDING/LUNAS) untuk jadwal ini: ${names}.`,
        },
        { status: 409 }
      );
    }

    // Also block new player names that already exist in this match with PENDING/VERIFIED
    for (const newName of uniqueNewNames) {
      const norm = normalizeName(newName);
      const existingInMatch = match.matchPlayers.find(
        (mp) => normalizeName(mp.player.fullName) === norm
      );
      if (
        existingInMatch &&
        (existingInMatch.paymentStatus === "PENDING" ||
          existingInMatch.paymentStatus === "VERIFIED")
      ) {
        return NextResponse.json(
          {
            error: `Nama "${existingInMatch.player.fullName}" sudah terdaftar dengan status ${existingInMatch.paymentStatus}. Tidak boleh bayar ganda.`,
          },
          { status: 409 }
        );
      }
    }

    // Validate max players capacity
    const trulyNewCount = uniqueNewNames.filter((newName) => {
      const norm = normalizeName(newName);
      return !match.matchPlayers.some((mp) => normalizeName(mp.player.fullName) === norm);
    }).length;
    if (match.matchPlayers.length + trulyNewCount > match.maxPlayers) {
      return NextResponse.json(
        {
          error: `Kuota pemain tidak mencukupi. Sisa slot tersedia: ${Math.max(
            0,
            match.maxPlayers - match.matchPlayers.length
          )} pemain.`,
        },
        { status: 400 }
      );
    }

    // Validate payment method target
    if (data.paymentMethod === "BANK_TRANSFER") {
      if (!data.bankAccountId) {
        return NextResponse.json({ error: "Pilih rekening bank tujuan." }, { status: 400 });
      }
      const bank = await prisma.bankAccount.findFirst({
        where: { id: data.bankAccountId, isActive: true },
      });
      if (!bank) {
        return NextResponse.json(
          { error: "Rekening bank tujuan tidak ditemukan atau sedang nonaktif." },
          { status: 400 }
        );
      }
    } else {
      if (!data.qrisSettingId) {
        return NextResponse.json({ error: "QRIS belum tersedia." }, { status: 400 });
      }
      const qris = await prisma.qrisSetting.findFirst({
        where: { id: data.qrisSettingId, isActive: true },
      });
      if (!qris) {
        return NextResponse.json(
          { error: "Pembayaran QRIS sedang nonaktif." },
          { status: 400 }
        );
      }
    }

    // Server-side authoritative amount calculation (NEVER trust client)
    const expectedAmount = totalPlayersSelected * match.feePerPlayer;
    const effectiveClaimedAmount = data.claimedAmount ?? expectedAmount;
    const effectiveSenderName =
      data.senderName?.trim() ||
      selectedMatchPlayers[0]?.player.fullName ||
      uniqueNewNames[0] ||
      "Pemain";
    const effectiveSenderBankOrApp =
      data.senderBankOrApp?.trim() ||
      (data.paymentMethod === "QRIS" ? "QRIS" : "Transfer Bank");
    const effectivePaidAt = data.paidAt || new Date().toISOString().slice(0, 10);

    // Save private proof file with magic-byte + size validation
    let proofMeta;
    try {
      proofMeta = await savePrivateFile(file, "proofs");
      savedStoragePath = proofMeta.storagePath;
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Gagal memvalidasi file bukti." },
        { status: 400 }
      );
    }

    // Detect duplicate proof file hash (warn admin later, block exact duplicate active reuse if same match?)
    const duplicateProofCount = await prisma.paymentProof.count({
      where: {
        fileSha256: proofMeta.fileSha256,
        payment: {
          status: { in: ["PENDING", "VERIFIED"] },
        },
      },
    });

    const transactionCode = generateTransactionCode();

    const result = await prisma.$transaction(async (tx) => {
      const targetMatchPlayerIds: string[] = selectedMatchPlayers.map((mp) => mp.id);

      // Create/find player profiles & matchPlayers for newly added names
      for (const newName of uniqueNewNames) {
        const norm = normalizeName(newName);
        let mp = match.matchPlayers.find((m) => normalizeName(m.player.fullName) === norm);
        if (!mp) {
          let profile = await tx.playerProfile.findFirst({
            where: { normalizedName: norm },
          });
          if (!profile) {
            profile = await tx.playerProfile.create({
              data: {
                fullName: newName,
                normalizedName: norm,
              },
            });
          }
          const createdMp = await tx.matchPlayer.create({
            data: {
              matchId: match.id,
              playerId: profile.id,
              addedByRole: "PLAYER",
              invitedByName: effectiveSenderName,
              paymentStatus: "UNPAID",
            },
          });
          targetMatchPlayerIds.push(createdMp.id);
        } else {
          // Existing UNPAID or REJECTED player typed manually
          if (!targetMatchPlayerIds.includes(mp.id)) {
            targetMatchPlayerIds.push(mp.id);
          }
        }
      }

      const uniqueFinalIds = Array.from(new Set(targetMatchPlayerIds));

      // Create payment record ALWAYS with status PENDING (never VERIFIED from client)
      const payment = await tx.payment.create({
        data: {
          transactionCode,
          matchId: match.id,
          paymentMethod: data.paymentMethod,
          bankAccountId: data.paymentMethod === "BANK_TRANSFER" ? data.bankAccountId : null,
          qrisSettingId: data.paymentMethod === "QRIS" ? data.qrisSettingId : null,
          playerCount: uniqueFinalIds.length,
          feePerPlayerSnapshot: match.feePerPlayer,
          expectedAmount,
          claimedAmount: effectiveClaimedAmount,
          senderName: effectiveSenderName,
          senderBankOrApp: effectiveSenderBankOrApp,
          paidAt: effectivePaidAt,
          playerNote: data.playerNote || null,
          status: "PENDING",
          idempotencyKey: data.idempotencyKey,
        },
      });

      await tx.paymentProof.create({
        data: {
          paymentId: payment.id,
          storagePath: proofMeta.storagePath,
          originalFilename: proofMeta.originalFilename,
          mimeType: proofMeta.mimeType,
          fileSizeBytes: proofMeta.fileSizeBytes,
          fileSha256: proofMeta.fileSha256,
        },
      });

      for (const mpId of uniqueFinalIds) {
        await tx.paymentItem.create({
          data: {
            paymentId: payment.id,
            matchPlayerId: mpId,
            amount: match.feePerPlayer,
          },
        });
        await tx.matchPlayer.update({
          where: { id: mpId },
          data: {
            paymentStatus: "PENDING",
            currentPaymentId: payment.id,
          },
        });
      }

      await tx.activityLog.create({
        data: {
          action: "PAYMENT_SUBMITTED",
          entityType: "PAYMENT",
          entityId: payment.id,
          metadata: JSON.stringify({
            transactionCode,
            matchId: match.id,
            playerCount: uniqueFinalIds.length,
            expectedAmount,
            claimedAmount: effectiveClaimedAmount,
            duplicateProofWarning: duplicateProofCount > 0,
          }),
        },
      });

      return payment;
    });

    return NextResponse.json(
      {
        message:
          "Terima kasih! Bukti pembayaran berhasil dikirim dan sedang menunggu verifikasi admin.",
        transactionCode: result.transactionCode,
        status: result.status,
        expectedAmount: result.expectedAmount,
      },
      { status: 201 }
    );
  } catch (err) {
    if (savedStoragePath) {
      await deletePrivateFile(savedStoragePath);
    }
    console.error("POST /api/payments error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan pembayaran." },
      { status: 500 }
    );
  }
}
