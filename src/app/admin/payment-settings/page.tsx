"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Landmark, Plus, QrCode, Star, Trash2, UploadCloud, AlertTriangle } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";

interface BankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  isActive: boolean;
  isPrimary: boolean;
}

interface QrisInfo {
  id: string;
  label: string;
  merchantName: string | null;
  isActive: boolean;
  imageUrl: string;
}

export default function AdminPaymentSettingsPage() {
  const router = useRouter();
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [qris, setQris] = useState<QrisInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showBankForm, setShowBankForm] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankName: "",
    accountNumber: "",
    accountHolderName: "",
    isPrimary: false,
  });

  const [qrisLabel, setQrisLabel] = useState("QRIS Resmi KINGS FC");
  const [qrisMerchant, setQrisMerchant] = useState("");
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [uploadingQris, setUploadingQris] = useState(false);

  async function loadAll() {
    setLoading(true);
    const [bRes, qRes] = await Promise.all([
      fetch("/api/admin/bank-accounts"),
      fetch("/api/admin/qris"),
    ]);
    if (bRes.status === 401 || qRes.status === 401) {
      router.push("/admin/login");
      return;
    }
    const bData = await bRes.json();
    const qData = await qRes.json();
    setBanks(bData.bankAccounts || []);
    setQris(qData.qris || null);
    if (qData.qris) {
      setQrisLabel(qData.qris.label);
      setQrisMerchant(qData.qris.merchantName || "");
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAddBank(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/bank-accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bankForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menambah rekening.");
      return;
    }
    setShowBankForm(false);
    setBankForm({ bankName: "", accountNumber: "", accountHolderName: "", isPrimary: false });
    await loadAll();
  }

  async function updateBank(id: string, payload: Partial<BankAccount>) {
    await fetch(`/api/admin/bank-accounts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await loadAll();
  }

  async function deleteBank(id: string, name: string) {
    if (!window.confirm(`Hapus rekening ${name}?`)) return;
    await fetch(`/api/admin/bank-accounts/${id}`, { method: "DELETE" });
    await loadAll();
  }

  async function handleUploadQris(e: React.FormEvent) {
    e.preventDefault();
    if (!qrisFile) {
      setError("Pilih file gambar QRIS resmi (JPG/PNG) terlebih dahulu.");
      return;
    }
    setUploadingQris(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("label", qrisLabel);
      fd.append("merchantName", qrisMerchant);
      fd.append("isActive", "true");
      fd.append("image", qrisFile);

      const res = await fetch("/api/admin/qris", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal mengunggah QRIS.");
        return;
      }
      setQrisFile(null);
      await loadAll();
    } finally {
      setUploadingQris(false);
    }
  }

  async function toggleQrisActive() {
    if (!qris) return;
    await fetch("/api/admin/qris", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: qris.id, isActive: !qris.isActive }),
    });
    await loadAll();
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pengaturan Rekening & QRIS</h1>
          <p className="text-xs text-slate-500">
            Hanya admin yang dapat menambah rekening tujuan atau mengganti gambar QRIS resmi.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Bank Accounts */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-600">
              <Landmark className="h-4 w-4 text-pitch-800" />
              Rekening Bank Tujuan
            </h2>
            <button
              type="button"
              onClick={() => setShowBankForm((v) => !v)}
              className="btn-primary px-3 py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Rekening
            </button>
          </div>

          {showBankForm && (
            <form onSubmit={handleAddBank} className="card space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label">Nama Bank *</label>
                  <input
                    type="text"
                    required
                    className="input"
                    placeholder="BCA / Mandiri / BRI"
                    value={bankForm.bankName}
                    onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Nomor Rekening *</label>
                  <input
                    type="text"
                    required
                    className="input"
                    placeholder="1234567890"
                    value={bankForm.accountNumber}
                    onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Nama Pemilik *</label>
                  <input
                    type="text"
                    required
                    className="input"
                    placeholder="Andika Kurnia"
                    value={bankForm.accountHolderName}
                    onChange={(e) =>
                      setBankForm({ ...bankForm, accountHolderName: e.target.value })
                    }
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={bankForm.isPrimary}
                  onChange={(e) => setBankForm({ ...bankForm, isPrimary: e.target.checked })}
                />
                Jadikan sebagai rekening utama
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBankForm(false)}
                  className="btn-secondary text-xs"
                >
                  Batal
                </button>
                <button type="submit" className="btn-primary text-xs">
                  Simpan Rekening
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="card py-6 text-center text-sm text-slate-500">Memuat...</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {banks.map((b) => (
                <div key={b.id} className="card space-y-2.5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{b.bankName}</span>
                        {b.isPrimary && (
                          <span className="rounded-full bg-pitch-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                            Utama
                          </span>
                        )}
                      </div>
                      <div className="mt-1 font-mono text-base font-bold text-slate-900">
                        {b.accountNumber}
                      </div>
                      <div className="text-xs text-slate-500">a/n {b.accountHolderName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateBank(b.id, { isActive: !b.isActive })}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        b.isActive
                          ? "bg-green-100 text-green-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {b.isActive ? "Aktif" : "Nonaktif"}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-2">
                    {!b.isPrimary && (
                      <button
                        type="button"
                        onClick={() => updateBank(b.id, { isPrimary: true })}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Star className="h-3.5 w-3.5" />
                        Jadikan Utama
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteBank(b.id, b.bankName)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* QRIS Resmi */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-600">
              <QrCode className="h-4 w-4 text-pitch-800" />
              QRIS Pembayaran Resmi
            </h2>
            {qris && (
              <button
                type="button"
                onClick={toggleQrisActive}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  qris.isActive
                    ? "bg-green-100 text-green-800"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                Status: {qris.isActive ? "Aktif" : "Nonaktif"}
              </button>
            )}
          </div>

          <div className="card grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
              {qris ? (
                <>
                  <div className="mb-2 text-sm font-bold text-slate-900">{qris.label}</div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qris.imageUrl}
                    alt={qris.label}
                    className="max-h-64 w-auto rounded-lg object-contain"
                  />
                  {qris.merchantName && (
                    <div className="mt-2 text-xs text-slate-500">{qris.merchantName}</div>
                  )}
                </>
              ) : (
                <div className="py-10 text-xs text-slate-500">
                  Belum ada gambar QRIS resmi yang diunggah.
                </div>
              )}
            </div>

            <form onSubmit={handleUploadQris} className="space-y-3">
              <div>
                <label className="label">Label QRIS</label>
                <input
                  type="text"
                  className="input"
                  value={qrisLabel}
                  onChange={(e) => setQrisLabel(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Nama Merchant (Opsional)</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Contoh: KINGS FC / Andika"
                  value={qrisMerchant}
                  onChange={(e) => setQrisMerchant(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Upload / Ganti Gambar QRIS (JPG/PNG)</label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center hover:border-pitch-700">
                  <UploadCloud className="h-6 w-6 text-pitch-800" />
                  <span className="mt-1.5 text-xs font-semibold text-slate-700">
                    {qrisFile ? qrisFile.name : "Pilih gambar QRIS resmi"}
                  </span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => setQrisFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
              <button type="submit" disabled={uploadingQris} className="btn-primary w-full">
                {uploadingQris ? "Mengunggah..." : qris ? "Ganti Gambar QRIS" : "Upload QRIS Resmi"}
              </button>
            </form>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
