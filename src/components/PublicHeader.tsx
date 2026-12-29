import Link from "next/link";
import { ShieldCheck, Trophy } from "lucide-react";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pitch-900 text-white shadow-sm">
            <Trophy className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-pitch-950">KINGS FC</div>
            <div className="text-[11px] font-medium text-slate-500">Split Payment</div>
          </div>
        </Link>

        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-pitch-800" />
          Admin
        </Link>
      </div>
    </header>
  );
}
