import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import crypto from "crypto";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateId(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeId(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function generateTransactionCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `KFC-${y}${m}${d}-${rand}`;
}

export type PaymentStatus = "UNPAID" | "PENDING" | "VERIFIED" | "REJECTED";

export const STATUS_CONFIG: Record<
  PaymentStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  VERIFIED: {
    label: "Lunas",
    badgeClass: "bg-green-100 text-green-800 border border-green-200",
    dotClass: "bg-green-600",
  },
  PENDING: {
    label: "Pending",
    badgeClass: "bg-amber-100 text-amber-800 border border-amber-200",
    dotClass: "bg-amber-500",
  },
  UNPAID: {
    label: "Belum Bayar",
    badgeClass: "bg-red-100 text-red-800 border border-red-200",
    dotClass: "bg-red-600",
  },
  REJECTED: {
    label: "Ditolak",
    badgeClass: "bg-gray-200 text-gray-700 border border-gray-300",
    dotClass: "bg-gray-500",
  },
};

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value == null ? "" : String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
