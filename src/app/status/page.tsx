"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Search } from "lucide-react";
import { PublicHeader } from "@/components/PublicHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateId, formatRupiah } from "@/lib/utils";

interface StatusResult {
  id: string;
  transactionCode: string;
  status: string;
  paymentMethod: string;
  expectedAmount: number;
  claimedAmount: number;
  senderName: string;
  paidAt: string;
  rejectionReason: string | null;
  match: {
    id: string;
    title: string;
    matchDate: string;
    venueName: string;
  };
  players: string[];
}

function StatusSearchContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQ);
  const [results, setResults] = useState<StatusResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function runSearch(q: string) {
    if (q.trim().length < 2) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/payments/status?q=${encodeURIComponent(q.trim())}`);
      const data = await res.json();
      setResults(data.results || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialQ.trim().length >= 2) {
      runSearch(initialQ);
    }
  }, [initialQ]);

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 pt-4">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali
      </Link>

      <div className="card space-y-3">
        <h1 className="text-lg font-bold text-slate-900">Cek Status Pembayaran</h1>
        <p className="text-xs text-slate-500">
          Masukkan kode transaksi (contoh: <code>KFC-DEMO-0001</code>) atau nama pemain/pengirim.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            className="input"
            placeholder="Cari kode transaksi atau nama..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="btn-primary shrink-0 px-4" disabled={loading}>
            <Search className="h-4 w-4" />
            Cari
          </button>
        </form>
      </div>

      {loading && (
        <div className="card py-8 text-center text-sm text-slate-500">Mencari...</div>
      )}

      {!loading && searched && results.length === 0 && (
        <div className="card py-8 text-center text-sm text-slate-500">
          Tidak ditemukan transaksi dengan kata kunci tersebut.
        </div>
      )}

      <div className="space-y-3">
        {results.map((r) => (
          <div key={r.id} className="card space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-xs font-bold text-slate-500">
                  {r.transactionCode}
                </div>
                <div className="text-sm font-bold text-slate-900">{r.match.title}</div>
                <div className="text-xs text-slate-500">
                  {formatDateId(r.match.matchDate)} • {r.match.venueName}
                </div>
              </div>
              <StatusBadge status={r.status} />
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
              <div>
                <div className="text-slate-500">Pemain</div>
                <div className="font-semibold text-slate-900">{r.players.join(", ")}</div>
              </div>
              <div className="text-right">
                <div className="text-slate-500">Nominal Tagihan</div>
                <div className="font-bold text-pitch-900">
                  {formatRupiah(r.expectedAmount)}
                </div>
              </div>
            </div>

            {r.status === "REJECTED" && r.rejectionReason && (
              <div className="rounded-xl bg-slate-100 p-3 text-xs text-slate-700">
                <span className="font-semibold">Alasan penolakan:</span> {r.rejectionReason}
                <div className="mt-2">
                  <Link
                    href={`/pay?matchId=${r.match.id}`}
                    className="font-semibold text-pitch-900 underline"
                  >
                    Unggah ulang bukti pembayaran →
                  </Link>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}

export default function StatusPage() {
  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <PublicHeader />
      <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Memuat...</div>}>
        <StatusSearchContent />
      </Suspense>
    </div>
  );
}
