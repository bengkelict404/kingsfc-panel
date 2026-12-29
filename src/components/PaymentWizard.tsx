"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Landmark,
  Plus,
  QrCode,
  Trash2,
  UploadCloud,
  AlertTriangle,
} from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { formatDateId, formatRupiah } from "@/lib/utils";

interface MatchOption {
  id: string;
  title: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  venueName: string;
  feePerPlayer: number;
  maxPlayers: number;
  status: string;
}

interface MatchPlayerItem {
  id: string;
  fullName: string;
  paymentStatus: string;
  rejectionReason: string | null;
}

interface BankAccountOption {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  isPrimary: boolean;
}

interface QrisOption {
  id: string;
  label: string;
  merchantName: string | null;
  imageUrl: string;
}

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `kfc-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function PaymentWizard({ initialMatchId }: { initialMatchId?: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [matches, setMatches] = useState<MatchOption[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string>(initialMatchId || "");
  const [players, setPlayers] = useState<MatchPlayerItem[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newNames, setNewNames] = useState<string[]>([]);
  const [newNameInput, setNewNameInput] = useState("");

  const [banks, setBanks] = useState<BankAccountOption[]>([]);
  const [qris, setQris] = useState<QrisOption | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"BANK_TRANSFER" | "QRIS">("BANK_TRANSFER");
  const [selectedBankId, setSelectedBankId] = useState<string>("");
  const [copiedBankId, setCopiedBankId] = useState<string | null>(null);

  const [proofFile, setProofFile] = useState<File | null>(null);
  const [idempotencyKey] = useState(() => makeIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);

  const [successResult, setSuccessResult] = useState<{
    message: string;
    transactionCode: string;
    expectedAmount: number;
  } | null>(null);

  useEffect(() => {
    async function loadInitial() {
      try {
        setLoading(true);
        const [mRes, pmRes] = await Promise.all([
          fetch("/api/matches?status=active"),
          fetch("/api/payment-methods"),
        ]);
        const mData = await mRes.json();
        const pmData = await pmRes.json();

        const openMatches: MatchOption[] = (mData.matches || []).filter(
          (m: MatchOption) => m.status === "OPEN"
        );
        setMatches(openMatches);

        if (initialMatchId && openMatches.some((m) => m.id === initialMatchId)) {
          setSelectedMatchId(initialMatchId);
        } else if (openMatches.length > 0 && !selectedMatchId) {
          setSelectedMatchId(openMatches[0].id);
        }

        const loadedBanks: BankAccountOption[] = pmData.bankAccounts || [];
        setBanks(loadedBanks);
        if (loadedBanks.length > 0) {
          setSelectedBankId(loadedBanks[0].id);
        }
        setQris(pmData.qris || null);
        if (loadedBanks.length === 0 && pmData.qris) {
          setPaymentMethod("QRIS");
        }
      } catch {
        setError("Gagal memuat data pembayaran. Silakan muat ulang halaman.");
      } finally {
        setLoading(false);
      }
    }
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedMatchId) return;
    let active = true;
    async function loadPlayers() {
      setLoadingPlayers(true);
      try {
        const res = await fetch(`/api/matches/${selectedMatchId}`);
        const data = await res.json();
        if (active && data.match) {
          setPlayers(data.match.players || []);
          setSelectedIds([]);
          setNewNames([]);
        }
      } finally {
        if (active) setLoadingPlayers(false);
      }
    }
    loadPlayers();
    return () => {
      active = false;
    };
  }, [selectedMatchId]);

  const selectedMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) || null,
    [matches, selectedMatchId]
  );

  const totalPlayersCount = selectedIds.length + newNames.length;
  const totalAmount = selectedMatch ? totalPlayersCount * selectedMatch.feePerPlayer : 0;

  function togglePlayer(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleAddNewName() {
    const clean = newNameInput.trim();
    if (clean.length < 2) {
      setError("Nama pemain minimal 2 karakter.");
      return;
    }
    const lower = clean.toLowerCase();
    const conflict = players.find((p) => p.fullName.trim().toLowerCase() === lower);
    if (conflict && (conflict.paymentStatus === "PENDING" || conflict.paymentStatus === "VERIFIED")) {
      setError(
        `Nama "${conflict.fullName}" sudah terdaftar dengan status ${conflict.paymentStatus}. Tidak dapat mengirim pembayaran ganda.`
      );
      return;
    }
    if (conflict) {
      if (!selectedIds.includes(conflict.id)) {
        setSelectedIds((prev) => [...prev, conflict.id]);
      }
      setNewNameInput("");
      setError(null);
      return;
    }
    if (newNames.some((n) => n.toLowerCase() === lower)) {
      setError("Nama tersebut sudah ditambahkan.");
      return;
    }
    setNewNames((prev) => [...prev, clean]);
    setNewNameInput("");
    setError(null);
  }

  function copyAccountNumber(bank: BankAccountOption) {
    navigator.clipboard.writeText(bank.accountNumber.replace(/\s+/g, ""));
    setCopiedBankId(bank.id);
    setTimeout(() => setCopiedBankId(null), 2000);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!selectedMatch) return setError("Pilih jadwal terlebih dahulu.");
    if (totalPlayersCount === 0) return setError("Pilih minimal satu nama pemain atau tambah nama baru.");
    if (paymentMethod === "BANK_TRANSFER" && !selectedBankId) {
      return setError("Pilih rekening bank tujuan.");
    }
    if (paymentMethod === "QRIS" && !qris) {
      return setError("QRIS belum tersedia. Silakan pilih metode Transfer Bank.");
    }
    if (!proofFile) return setError("Wajib mengunggah bukti pembayaran (JPG, JPEG, PNG, atau PDF).");
    if (proofFile.size > 5 * 1024 * 1024) {
      return setError("Ukuran file maksimal 5 MB.");
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("matchId", selectedMatch.id);
      fd.append("selectedMatchPlayerIds", JSON.stringify(selectedIds));
      fd.append("newPlayerNames", JSON.stringify(newNames));
      fd.append("paymentMethod", paymentMethod);
      if (paymentMethod === "BANK_TRANSFER") {
        fd.append("bankAccountId", selectedBankId);
      } else if (qris) {
        fd.append("qrisSettingId", qris.id);
      }
      fd.append("idempotencyKey", idempotencyKey);
      fd.append("proof", proofFile);

      const res = await fetch("/api/payments", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mengirim bukti pembayaran.");
        return;
      }

      setSuccessResult({
        message:
          json.message ||
          "Terima kasih! Bukti pembayaran berhasil dikirim dan sedang menunggu verifikasi admin.",
        transactionCode: json.transactionCode,
        expectedAmount: json.expectedAmount ?? totalAmount,
      });
    } catch {
      setError("Koneksi gagal saat mengirim pembayaran.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="card py-12 text-center text-sm text-slate-500">
        Memuat formulir pembayaran...
      </div>
    );
  }

  if (successResult) {
    return (
      <div className="card space-y-4 py-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Bukti Berhasil Dikirim</h1>
        <p className="mx-auto max-w-md text-sm text-slate-600">{successResult.message}</p>

        <div className="mx-auto max-w-sm rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm">
          <div className="flex justify-between py-1">
            <span className="text-slate-500">Kode Transaksi</span>
            <span className="font-mono font-bold text-slate-900">
              {successResult.transactionCode}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">Status</span>
            <StatusBadge status="PENDING" />
          </div>
          <div className="flex justify-between py-1">
            <span className="text-slate-500">Nominal Tagihan</span>
            <span className="font-bold text-pitch-900">
              {formatRupiah(successResult.expectedAmount)}
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Simpan kode transaksi di atas untuk mengecek status verifikasi kapan saja.
        </p>

        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
          <Link href={`/status?q=${successResult.transactionCode}`} className="btn-primary">
            Cek Status Pembayaran
          </Link>
          <Link href="/" className="btn-secondary">
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-8">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </Link>
        <h1 className="text-sm font-bold text-pitch-950">Form Pembayaran</h1>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 1. Jadwal */}
      <section className="card space-y-2.5">
        <label className="label mb-0">1. Jadwal Bermain</label>
        {matches.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada jadwal terbuka untuk pembayaran.</p>
        ) : (
          <select
            className="input font-medium"
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
          >
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} — {formatDateId(m.matchDate)} ({formatRupiah(m.feePerPlayer)}/org)
              </option>
            ))}
          </select>
        )}
        {selectedMatch && (
          <p className="text-xs text-slate-500">
            {selectedMatch.startTime}–{selectedMatch.endTime} WIB • {selectedMatch.venueName}
          </p>
        )}
      </section>

      {/* 2. Nama Pemain */}
      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <label className="label mb-0">2. Pilih Nama Pemain</label>
          <span className="rounded-full bg-pitch-100 px-2.5 py-0.5 text-[11px] font-bold text-pitch-900">
            {totalPlayersCount} dipilih
          </span>
        </div>

        {loadingPlayers ? (
          <p className="text-xs text-slate-500">Memuat daftar pemain...</p>
        ) : (
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {players.map((p) => {
              const blocked =
                p.paymentStatus === "PENDING" || p.paymentStatus === "VERIFIED";
              const checked = selectedIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                    blocked
                      ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-65"
                      : checked
                      ? "border-pitch-800 bg-pitch-50"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      disabled={blocked}
                      checked={checked}
                      onChange={() => togglePlayer(p.id)}
                      className="h-4 w-4 rounded border-slate-300 text-pitch-900 focus:ring-pitch-800"
                    />
                    <span className="font-semibold text-slate-900">{p.fullName}</span>
                  </div>
                  <StatusBadge status={p.paymentStatus} />
                </label>
              );
            })}
          </div>
        )}

        <div className="flex gap-2 border-t border-slate-100 pt-3">
          <input
            type="text"
            className="input"
            placeholder="Isi nama sendiri / tambah teman..."
            value={newNameInput}
            onChange={(e) => setNewNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddNewName();
              }
            }}
          />
          <button
            type="button"
            onClick={handleAddNewName}
            className="btn-secondary shrink-0 px-3 text-xs"
          >
            <Plus className="h-4 w-4" />
            Tambah
          </button>
        </div>

        {newNames.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {newNames.map((n) => (
              <span
                key={n}
                className="inline-flex items-center gap-1.5 rounded-full bg-pitch-100 px-3 py-1 text-xs font-semibold text-pitch-900"
              >
                {n}
                <button
                  type="button"
                  onClick={() => setNewNames((prev) => prev.filter((item) => item !== n))}
                  className="text-pitch-700 hover:text-red-700"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 3. Metode Pembayaran */}
      <section className="card space-y-3">
        <label className="label mb-0">3. Metode Pembayaran</label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPaymentMethod("BANK_TRANSFER")}
            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition ${
              paymentMethod === "BANK_TRANSFER"
                ? "border-pitch-800 bg-pitch-50 text-pitch-950 ring-1 ring-pitch-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Landmark className="h-4 w-4" />
            Transfer Bank
          </button>
          <button
            type="button"
            onClick={() => setPaymentMethod("QRIS")}
            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition ${
              paymentMethod === "QRIS"
                ? "border-pitch-800 bg-pitch-50 text-pitch-950 ring-1 ring-pitch-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <QrCode className="h-4 w-4" />
            QRIS
          </button>
        </div>

        {paymentMethod === "BANK_TRANSFER" ? (
          banks.length === 0 ? (
            <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
              Admin belum menambahkan rekening bank aktif.
            </div>
          ) : (
            <div className="space-y-2">
              {banks.map((b) => {
                const selected = selectedBankId === b.id;
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBankId(b.id)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-2.5 transition ${
                      selected
                        ? "border-pitch-800 bg-pitch-50/60 ring-1 ring-pitch-800"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{b.bankName}</span>
                          {b.isPrimary && (
                            <span className="rounded-full bg-pitch-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              Utama
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-base font-bold text-slate-900">
                          {b.accountNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">a/n {b.accountHolderName}</div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyAccountNumber(b);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedBankId === b.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-green-600" />
                            Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Salin
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : !qris ? (
          <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
            Admin belum mengunggah QRIS resmi atau sedang dinonaktifkan. Silakan pilih Transfer Bank.
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
            <div className="text-xs font-bold text-slate-900">{qris.label}</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qris.imageUrl}
              alt={qris.label}
              className="max-h-60 w-auto rounded-lg object-contain"
            />
            <p className="text-[11px] text-slate-600">
              Simpan / scan QRIS, bayar sesuai nominal, lalu unggah bukti di bawah.
            </p>
          </div>
        )}
      </section>

      {/* 4. Upload Bukti */}
      <section className="card space-y-3">
        <label className="label mb-0">4. Upload Bukti Pembayaran</label>

        <label className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-pitch-700 hover:bg-pitch-50/40">
          <UploadCloud className="h-6 w-6 shrink-0 text-pitch-800" />
          <div className="text-left">
            <div className="text-xs font-semibold text-slate-800">
              {proofFile ? proofFile.name : "Upload Bukti Transfer / QRIS *"}
            </div>
            <div className="text-[11px] text-slate-500">
              {proofFile
                ? `${(proofFile.size / 1024 / 1024).toFixed(2)} MB`
                : "JPG, JPEG, PNG, atau PDF (maks 5 MB)"}
            </div>
          </div>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            className="hidden"
            onChange={(e) => setProofFile(e.target.files?.[0] || null)}
          />
        </label>
      </section>

      {/* Summary & Submit */}
      <section className="card space-y-3 border-pitch-900/20 bg-pitch-50/60">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">
            Total Tagihan ({totalPlayersCount} ×{" "}
            {selectedMatch ? formatRupiah(selectedMatch.feePerPlayer) : "Rp0"})
          </span>
          <span className="text-lg font-bold text-pitch-950">{formatRupiah(totalAmount)}</span>
        </div>

        <button
          type="submit"
          disabled={submitting || !selectedMatch || totalPlayersCount === 0}
          className="btn-primary w-full py-3.5 text-sm font-bold"
        >
          {submitting ? "Mengirim Bukti..." : "KIRIM BUKTI PEMBAYARAN"}
        </button>

        <p className="text-center text-[11px] text-slate-500">
          Status otomatis menjadi <strong>PENDING</strong> sampai admin memverifikasi mutasi rekening.
        </p>
      </section>
    </form>
  );
}
