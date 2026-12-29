import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().min(3, "Username atau email wajib diisi"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export const createMatchSchema = z.object({
  title: z.string().min(3, "Nama kegiatan minimal 3 karakter").max(120),
  matchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Format jam mulai harus HH:mm"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Format jam selesai harus HH:mm"),
  venueName: z.string().min(2, "Nama lapangan wajib diisi").max(150),
  totalRentalCost: z.coerce.number().int().min(0, "Biaya sewa tidak boleh negatif"),
  feePerPlayer: z.coerce.number().int().positive("Iuran per pemain harus lebih dari 0"),
  paymentDeadline: z.string().optional().nullable(),
  maxPlayers: z.coerce.number().int().min(2, "Minimal 2 pemain").max(100),
  notes: z.string().max(1000).optional().nullable(),
});

export const updateMatchSchema = createMatchSchema.partial().extend({
  status: z.enum(["OPEN", "CLOSED", "COMPLETED", "CANCELLED"]).optional(),
});

export const addMatchPlayerSchema = z.object({
  fullName: z.string().min(2, "Nama pemain minimal 2 karakter").max(100),
  phone: z.string().max(30).optional().nullable(),
  invitedByName: z.string().max(100).optional().nullable(),
});

export const bankAccountSchema = z.object({
  bankName: z.string().min(2, "Nama bank wajib diisi").max(80),
  accountNumber: z
    .string()
    .min(5, "Nomor rekening minimal 5 karakter")
    .max(40)
    .regex(/^[0-9\-\s]+$/, "Nomor rekening hanya boleh berisi angka"),
  accountHolderName: z.string().min(2, "Nama pemilik rekening wajib diisi").max(120),
  isActive: z.boolean().optional().default(true),
  isPrimary: z.boolean().optional().default(false),
});

export const updateBankAccountSchema = bankAccountSchema.partial();

export const rejectPaymentSchema = z.object({
  reason: z.string().trim().min(5, "Alasan penolakan wajib diisi (minimal 5 karakter)").max(500),
});

export const submitPaymentMetaSchema = z.object({
  matchId: z.string().uuid("Jadwal tidak valid"),
  selectedMatchPlayerIds: z.array(z.string().uuid()).default([]),
  newPlayerNames: z.array(z.string().trim().min(2).max(100)).default([]),
  paymentMethod: z.enum(["BANK_TRANSFER", "QRIS"]),
  bankAccountId: z.string().uuid().optional().nullable(),
  qrisSettingId: z.string().uuid().optional().nullable(),
  claimedAmount: z.coerce.number().int().positive().optional().nullable(),
  senderName: z.string().trim().max(120).optional().nullable(),
  senderBankOrApp: z.string().trim().max(80).optional().nullable(),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal pembayaran harus YYYY-MM-DD").optional().nullable(),
  playerNote: z.string().max(500).optional().nullable(),
  idempotencyKey: z.string().min(8, "Idempotency key tidak valid").max(120),
});
