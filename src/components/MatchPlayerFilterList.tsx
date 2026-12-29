"use client";

import { useState } from "react";
import { StatusBadge } from "./StatusBadge";

export interface MatchPlayerRow {
  id: string;
  fullName: string;
  invitedByName: string | null;
  paymentStatus: string;
  transactionCode: string | null;
  rejectionReason: string | null;
}

const FILTERS = [
  { key: "ALL", label: "Semua" },
  { key: "VERIFIED", label: "Lunas" },
  { key: "NOT_VERIFIED", label: "Belum Lunas" },
] as const;

export function MatchPlayerFilterList({ players }: { players: MatchPlayerRow[] }) {
  const [filter, setFilter] = useState<string>("ALL");

  const filtered =
    filter === "ALL"
      ? players
      : filter === "VERIFIED"
      ? players.filter((p) => p.paymentStatus === "VERIFIED")
      : players.filter((p) => p.paymentStatus !== "VERIFIED");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const count =
            f.key === "ALL"
              ? players.length
              : f.key === "VERIFIED"
              ? players.filter((p) => p.paymentStatus === "VERIFIED").length
              : players.filter((p) => p.paymentStatus !== "VERIFIED").length;
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-pitch-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {f.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          Tidak ada pemain dengan status ini.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {filtered.map((p, idx) => (
            <div key={p.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {idx + 1}. {p.fullName}
                  </div>
                  {p.invitedByName && (
                    <div className="text-[11px] text-slate-500">
                      Diajak / diinput oleh: {p.invitedByName}
                    </div>
                  )}
                  {p.transactionCode && (
                    <div className="text-[11px] font-mono text-slate-400">
                      Kode: {p.transactionCode}
                    </div>
                  )}
                </div>
                <div className="shrink-0">
                  <StatusBadge status={p.paymentStatus} />
                </div>
              </div>
              {p.paymentStatus === "REJECTED" && p.rejectionReason && (
                <div className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
                  <span className="font-semibold">Alasan ditolak:</span> {p.rejectionReason}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
