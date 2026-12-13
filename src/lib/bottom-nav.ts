export interface BottomNavOption {
  key: string;
  href: string;
  label: string;
  shortLabel: string;
}

export const BOTTOM_NAV_OPTIONS: BottomNavOption[] = [
  { key: "accounts", href: "/dashboard/accounts", label: "Rekening", shortLabel: "Rekening" },
  { key: "income", href: "/dashboard/income", label: "Pemasukan", shortLabel: "Masuk" },
  { key: "expenses", href: "/dashboard/expenses", label: "Pengeluaran", shortLabel: "Keluar" },
  { key: "bills", href: "/dashboard/bills", label: "Tagihan", shortLabel: "Tagihan" },
  { key: "budget", href: "/dashboard/budget", label: "Alokasi Dana", shortLabel: "Alokasi" },
  { key: "savings", href: "/dashboard/savings", label: "Tabungan", shortLabel: "Tabungan" },
  { key: "gold", href: "/dashboard/gold", label: "Aset Emas", shortLabel: "Emas" },
  { key: "debts", href: "/dashboard/debts", label: "Hutang / Piutang", shortLabel: "Hutang" },
  { key: "reports", href: "/dashboard/reports", label: "Laporan", shortLabel: "Laporan" },
  { key: "categories", href: "/dashboard/categories", label: "Kategori", shortLabel: "Kategori" },
  { key: "members", href: "/dashboard/members", label: "Anggota", shortLabel: "Anggota" },
];

export const DEFAULT_BOTTOM_NAV_SLOTS = ["accounts", "income", "bills"] as const;

const VALID_BOTTOM_NAV_KEYS = new Set<string>(BOTTOM_NAV_OPTIONS.map((o) => o.key));

export function normalizeBottomNavSlots(raw?: string[] | null): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_BOTTOM_NAV_SLOTS];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const key of raw) {
    if (typeof key === "string" && VALID_BOTTOM_NAV_KEYS.has(key) && !seen.has(key)) {
      seen.add(key);
      result.push(key);
      if (result.length === 3) break;
    }
  }
  for (const fallback of DEFAULT_BOTTOM_NAV_SLOTS) {
    if (result.length === 3) break;
    if (!seen.has(fallback)) {
      seen.add(fallback);
      result.push(fallback);
    }
  }
  return result;
}
