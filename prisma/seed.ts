import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

async function main() {
  console.log("Seeding KINGS FC Split Payment database...");

  // 1. Admin User
  const adminUsername = "adminkingsfc";
  const oldDemoAdmin = await prisma.user.findUnique({
    where: { email: "admin@kingsfc.local" },
  });
  const admin = oldDemoAdmin
    ? await prisma.user.update({
        where: { id: oldDemoAdmin.id },
        data: {
          email: adminUsername,
          passwordHash: hashPassword("K1ngsFC@2026"),
          fullName: "Alfhin Yofie",
          role: "ADMIN",
          isActive: true,
        },
      })
    : await prisma.user.upsert({
        where: { email: adminUsername },
        update: {
          passwordHash: hashPassword("K1ngsFC@2026"),
          fullName: "Alfhin Yofie",
          role: "ADMIN",
          isActive: true,
        },
        create: {
          email: adminUsername,
          passwordHash: hashPassword("K1ngsFC@2026"),
          fullName: "Alfhin Yofie",
          role: "ADMIN",
          isActive: true,
        },
      });

  // 2. Bank Accounts
  const existingBanks = await prisma.bankAccount.count();
  let primaryBank = await prisma.bankAccount.findFirst({ where: { isPrimary: true } });
  if (existingBanks === 0) {
    primaryBank = await prisma.bankAccount.create({
      data: {
        bankName: "BCA",
        accountNumber: "1234567890",
        accountHolderName: "Andika Kurnia",
        isActive: true,
        isPrimary: true,
        updatedById: admin.id,
      },
    });
    await prisma.bankAccount.create({
      data: {
        bankName: "Mandiri",
        accountNumber: "9876543210",
        accountHolderName: "Andika Kurnia",
        isActive: true,
        isPrimary: false,
        updatedById: admin.id,
      },
    });
  }

  // 3. Sample Players
  const playerNames = [
    "Andika Kurnia",
    "Rizky Pratama",
    "Budi Santoso",
    "Dimas Wijaya",
    "Fajar Nugroho",
    "Hendra Saputra",
    "Iqbal Ramadhan",
    "Kevin Halim",
    "Lukman Hakim",
    "Naufal Aziz",
    "Reza Mahendra",
    "Taufik Hidayat",
  ];

  const players = [];
  for (const name of playerNames) {
    const normalized = normalizeName(name);
    let profile = await prisma.playerProfile.findFirst({
      where: { normalizedName: normalized },
    });
    if (!profile) {
      profile = await prisma.playerProfile.create({
        data: {
          fullName: name,
          normalizedName: normalized,
          isActive: true,
        },
      });
    }
    players.push(profile);
  }

  // 4. Sample Matches
  const existingMatches = await prisma.match.count();
  if (existingMatches === 0 && primaryBank) {
    // Prepare sample private proof placeholder PNG (1x1 valid PNG)
    const storageProofsDir = path.join(process.cwd(), "storage", "proofs");
    fs.mkdirSync(storageProofsDir, { recursive: true });
    const samplePng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64"
    );
    const sampleProofFile = "seed-proof-demo.png";
    fs.writeFileSync(path.join(storageProofsDir, sampleProofFile), samplePng);
    const sampleSha = crypto.createHash("sha256").update(samplePng).digest("hex");

    const openMatch = await prisma.match.create({
      data: {
        title: "Fun Match Sabtu Malam",
        matchDate: "2027-01-02",
        startTime: "19:00",
        endTime: "21:00",
        venueName: "Lapangan Mini Soccer Senayan",
        totalRentalCost: 1200000,
        feePerPlayer: 75000,
        paymentDeadline: new Date("2027-01-01T21:00:00+07:00"),
        maxPlayers: 16,
        notes: "Datang 15 menit lebih awal. Jersey gelap / putih.",
        status: "OPEN",
        createdById: admin.id,
      },
    });

    // Attach 10 players to open match
    const matchPlayers = [];
    for (let i = 0; i < 10; i++) {
      const mp = await prisma.matchPlayer.create({
        data: {
          matchId: openMatch.id,
          playerId: players[i].id,
          addedByRole: "ADMIN",
          paymentStatus: "UNPAID",
        },
      });
      matchPlayers.push(mp);
    }

    // Verified payment for first 3 players
    const verifiedPayment = await prisma.payment.create({
      data: {
        transactionCode: "KFC-DEMO-0001",
        matchId: openMatch.id,
        paymentMethod: "BANK_TRANSFER",
        bankAccountId: primaryBank.id,
        playerCount: 3,
        feePerPlayerSnapshot: 75000,
        expectedAmount: 225000,
        claimedAmount: 225000,
        senderName: "Andika Kurnia",
        senderBankOrApp: "BCA",
        paidAt: "2026-12-28",
        playerNote: "Lunas bareng Rizky & Budi",
        status: "VERIFIED",
        verifiedById: admin.id,
        verifiedAt: new Date(),
        idempotencyKey: "seed-idem-verified-1",
      },
    });
    await prisma.paymentProof.create({
      data: {
        paymentId: verifiedPayment.id,
        storagePath: `proofs/${sampleProofFile}`,
        originalFilename: "bukti-transfer-demo-1.png",
        mimeType: "image/png",
        fileSizeBytes: samplePng.length,
        fileSha256: sampleSha,
      },
    });
    for (let i = 0; i < 3; i++) {
      await prisma.paymentItem.create({
        data: {
          paymentId: verifiedPayment.id,
          matchPlayerId: matchPlayers[i].id,
          amount: 75000,
        },
      });
      await prisma.matchPlayer.update({
        where: { id: matchPlayers[i].id },
        data: { paymentStatus: "VERIFIED", currentPaymentId: verifiedPayment.id },
      });
    }
    await prisma.paymentVerificationLog.create({
      data: {
        paymentId: verifiedPayment.id,
        adminId: admin.id,
        previousStatus: "PENDING",
        newStatus: "VERIFIED",
        reason: "Sudah dicek di mutasi BCA",
      },
    });

    // Pending payment for 2 players (idx 3, 4)
    const pendingPayment = await prisma.payment.create({
      data: {
        transactionCode: "KFC-DEMO-0002",
        matchId: openMatch.id,
        paymentMethod: "BANK_TRANSFER",
        bankAccountId: primaryBank.id,
        playerCount: 2,
        feePerPlayerSnapshot: 75000,
        expectedAmount: 150000,
        claimedAmount: 150000,
        senderName: "Dimas Wijaya",
        senderBankOrApp: "Livin Mandiri",
        paidAt: "2026-12-29",
        playerNote: "Transfer buat Dimas & Fajar",
        status: "PENDING",
        idempotencyKey: "seed-idem-pending-1",
      },
    });
    await prisma.paymentProof.create({
      data: {
        paymentId: pendingPayment.id,
        storagePath: `proofs/${sampleProofFile}`,
        originalFilename: "bukti-dimas-fajar.png",
        mimeType: "image/png",
        fileSizeBytes: samplePng.length,
        fileSha256: `${sampleSha}-2`,
      },
    });
    for (let i = 3; i < 5; i++) {
      await prisma.paymentItem.create({
        data: {
          paymentId: pendingPayment.id,
          matchPlayerId: matchPlayers[i].id,
          amount: 75000,
        },
      });
      await prisma.matchPlayer.update({
        where: { id: matchPlayers[i].id },
        data: { paymentStatus: "PENDING", currentPaymentId: pendingPayment.id },
      });
    }

    // Rejected payment for 1 player (idx 5)
    const rejectedPayment = await prisma.payment.create({
      data: {
        transactionCode: "KFC-DEMO-0003",
        matchId: openMatch.id,
        paymentMethod: "BANK_TRANSFER",
        bankAccountId: primaryBank.id,
        playerCount: 1,
        feePerPlayerSnapshot: 75000,
        expectedAmount: 75000,
        claimedAmount: 50000,
        senderName: "Hendra Saputra",
        senderBankOrApp: "SeaBank",
        paidAt: "2026-12-28",
        playerNote: "Nominal kurang",
        status: "REJECTED",
        rejectionReason: "Nominal transfer kurang Rp 25.000. Mohon kirim kekurangan dan unggah ulang.",
        verifiedById: admin.id,
        verifiedAt: new Date(),
        idempotencyKey: "seed-idem-rejected-1",
      },
    });
    await prisma.paymentProof.create({
      data: {
        paymentId: rejectedPayment.id,
        storagePath: `proofs/${sampleProofFile}`,
        originalFilename: "bukti-hendra.png",
        mimeType: "image/png",
        fileSizeBytes: samplePng.length,
        fileSha256: `${sampleSha}-3`,
      },
    });
    await prisma.paymentItem.create({
      data: {
        paymentId: rejectedPayment.id,
        matchPlayerId: matchPlayers[5].id,
        amount: 75000,
      },
    });
    await prisma.matchPlayer.update({
      where: { id: matchPlayers[5].id },
      data: { paymentStatus: "REJECTED", currentPaymentId: rejectedPayment.id },
    });
    await prisma.paymentVerificationLog.create({
      data: {
        paymentId: rejectedPayment.id,
        adminId: admin.id,
        previousStatus: "PENDING",
        newStatus: "REJECTED",
        reason: "Nominal transfer kurang Rp 25.000. Mohon kirim kekurangan dan unggah ulang.",
      },
    });

    // Completed Match (History)
    const pastMatch = await prisma.match.create({
      data: {
        title: "Sparring Jumat Malam",
        matchDate: "2026-12-18",
        startTime: "20:00",
        endTime: "22:00",
        venueName: "ASIOP Stadium Mini Soccer",
        totalRentalCost: 900000,
        feePerPlayer: 75000,
        maxPlayers: 12,
        notes: "Lunas semua, terima kasih tim!",
        status: "COMPLETED",
        createdById: admin.id,
      },
    });
    const pastPayment = await prisma.payment.create({
      data: {
        transactionCode: "KFC-HIST-0001",
        matchId: pastMatch.id,
        paymentMethod: "BANK_TRANSFER",
        bankAccountId: primaryBank.id,
        playerCount: 12,
        feePerPlayerSnapshot: 75000,
        expectedAmount: 900000,
        claimedAmount: 900000,
        senderName: "Kolektif Tim",
        senderBankOrApp: "BCA",
        paidAt: "2026-12-17",
        status: "VERIFIED",
        verifiedById: admin.id,
        verifiedAt: new Date("2026-12-18T10:00:00+07:00"),
        idempotencyKey: "seed-idem-past-1",
      },
    });
    for (let i = 0; i < 12; i++) {
      const mp = await prisma.matchPlayer.create({
        data: {
          matchId: pastMatch.id,
          playerId: players[i].id,
          addedByRole: "ADMIN",
          paymentStatus: "VERIFIED",
          currentPaymentId: pastPayment.id,
        },
      });
      await prisma.paymentItem.create({
        data: {
          paymentId: pastPayment.id,
          matchPlayerId: mp.id,
          amount: 75000,
        },
      });
    }

    await prisma.activityLog.create({
      data: {
        actorId: admin.id,
        action: "SEED_INITIALIZED",
        entityType: "SYSTEM",
        metadata: JSON.stringify({ message: "Initial demo data seeded for KINGS FC" }),
      },
    });
  }

  console.log("Seed completed successfully!");
  console.log("Admin login -> Username: adminkingsfc | Nama: Alfhin Yofie");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
