"use client";

import { useState } from "react";
import { ChevronDown, List, PieChart, TrendingDown, TrendingUp } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import type { CategoryBreakdownItem } from "@/app/actions/reports";
import { formatRupiah } from "@/lib/format";

interface CategoryBreakdownCardProps {
  variant: "INCOME" | "EXPENSE";
  title: string;
  subtitle: string;
  totalAmount: number;
  categories: CategoryBreakdownItem[];
  emptyMessage: string;
  showBalances?: boolean;
}

const EXPENSE_PALETTE = [
  "#0B6A6D",
  "#00A88F",
  "#FF6B00",
  "#F59E0B",
  "#F43F5E",
  "#6366F1",
  "#94A3B8",
];

const INCOME_PALETTE = [
  "#059669",
  "#0D9488",
  "#14B8A6",
  "#22C55E",
  "#0EA5E9",
  "#6366F1",
  "#94A3B8",
];

function formatCompactCenter(val: number): string {
  if (val >= 999_500) {
    const jt = val / 1_000_000;
    const rounded = Math.round(jt * 10) / 10;
    return `Rp ${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace(".", ",")} Jt`;
  }
  if (val >= 1_000) {
    return `Rp ${Math.round(val / 1_000)} Rb`;
  }
  return `Rp ${val}`;
}

export default function CategoryBreakdownCard({
  variant,
  title,
  subtitle,
  totalAmount,
  categories,
  emptyMessage,
  showBalances = true,
}: CategoryBreakdownCardProps) {
  const [view, setView] = useState<"bar" | "donut">("donut");
  const [showAll, setShowAll] = useState(false);

  const isIncome = variant === "INCOME";
  const palette = isIncome ? INCOME_PALETTE : EXPENSE_PALETTE;

  // Build top 6 + "Lainnya" slices for crisp donut chart
  const topSix = categories.slice(0, 6);
  const othersAmount = categories
    .slice(6)
    .reduce((sum, item) => sum + item.amount, 0);
  const slices =
    othersAmount > 0
      ? [
          ...topSix,
          {
            categoryId: "others",
            categoryName: "Lainnya",
            amount: othersAmount,
            percentage:
              totalAmount > 0
                ? Math.round((othersAmount / totalAmount) * 1000) / 10
                : 0,
          },
        ]
      : topSix;

  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const segmentOffsets = slices.reduce<number[]>((acc, slice, idx) => {
    if (idx === 0) return [0];
    const prev = slices[idx - 1];
    const prevLen =
      totalAmount > 0 ? (prev.amount / totalAmount) * circumference : 0;
    acc.push(acc[idx - 1] + prevLen);
    return acc;
  }, []);

  return (
    <GlassCard className="p-5 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              isIncome
                ? "bg-emerald-50 dark:bg-emerald-950/35 text-emerald-600 dark:text-emerald-400"
                : "bg-rose-50 dark:bg-rose-950/35 text-rose-500 dark:text-rose-400"
            }`}
          >
            {isIncome ? (
              <TrendingUp className="w-4 h-4" />
            ) : (
              <TrendingDown className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm md:text-base font-black text-[#0F2324] dark:text-[#EAF3F3] truncate">
              {title}
            </h3>
            <p className="text-[11px] font-semibold text-[#6B8586] dark:text-[#86A4A5] truncate">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`text-xs font-black tabular-nums ${
              isIncome
                ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {showBalances ? `Rp ${formatRupiah(totalAmount)}` : "Rp •••••••"}
          </span>
          {categories.length > 0 && (
            <button
              type="button"
              onClick={() => setView((v) => (v === "bar" ? "donut" : "bar"))}
              aria-label={view === "bar" ? "Tampilkan Donut Chart" : "Tampilkan Bar"}
              title={view === "bar" ? "Ubah ke Donut Chart" : "Ubah ke Bar"}
              className={`p-1.5 rounded-xl border transition-all ft-press-sm cursor-pointer ${
                view === "bar"
                  ? "bg-[#0B6A6D] border-[#0B6A6D] text-white"
                  : "bg-[#F4F8F8] dark:bg-[#132426] border-[#E4EFEF] dark:border-[#1B3134] text-[#0B6A6D] dark:text-[#55E3A8] hover:bg-[#EBF6F6]"
              }`}
            >
              {view === "bar" ? (
                <PieChart className="w-3.5 h-3.5" />
              ) : (
                <List className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {categories.length === 0 ? (
        <div className="py-8 text-center text-xs font-bold text-[#6B8586] dark:text-[#86A4A5]">
          {emptyMessage}
        </div>
      ) : view === "donut" ? (
        <div className="flex flex-col sm:flex-row items-center gap-5 pt-1 animate-in fade-in zoom-in-95 duration-200">
          {/* SVG Donut Chart */}
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="currentColor"
                className="text-[#EAF2F2] dark:text-[#16292B]"
                strokeWidth="16"
              />
              {slices.map((slice, idx) => {
                const segLength =
                  totalAmount > 0
                    ? (slice.amount / totalAmount) * circumference
                    : 0;
                const dashOffset = -(segmentOffsets[idx] || 0);
                return (
                  <circle
                    key={slice.categoryId}
                    cx="55"
                    cy="55"
                    r={radius}
                    fill="none"
                    stroke={palette[idx % palette.length]}
                    strokeWidth="16"
                    strokeDasharray={`${segLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-3">
              <span className="text-[8px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5]">
                {isIncome ? "Total Masuk" : "Total Keluar"}
              </span>
              <span className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums mt-0.5">
                {showBalances ? formatCompactCenter(totalAmount) : "Rp •••••"}
              </span>
            </div>
          </div>

          {/* Color Legend */}
          <div className="w-full flex-1 space-y-2">
            {slices.map((slice, idx) => (
              <div
                key={slice.categoryId}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: palette[idx % palette.length] }}
                  />
                  <span className="font-bold text-[#0F2324] dark:text-[#EAF3F3] truncate">
                    {slice.categoryName}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                  <span className="font-extrabold text-[#5C7677] dark:text-[#86A4A5]">
                    {slice.percentage}%
                  </span>
                  <span className="text-[11px] font-bold text-[#6B8586] dark:text-[#7E9B9C]">
                    {showBalances
                      ? `(Rp ${formatRupiah(slice.amount)})`
                      : "(Rp •••••)"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3 animate-in fade-in duration-150">
          {(showAll ? categories : categories.slice(0, 3)).map((cat) => (
            <div key={cat.categoryId} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs md:text-sm">
                <span className="font-extrabold text-[#0F2324] dark:text-[#EAF3F3] truncate">
                  {cat.categoryName}
                </span>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="font-black text-[#0F2324] dark:text-[#EAF3F3]">
                    {showBalances
                      ? `Rp ${formatRupiah(cat.amount)}`
                      : "Rp •••••••"}
                  </span>
                  <span
                    className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-full ${
                      isIncome
                        ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40"
                        : "text-[#0B6A6D] dark:text-[#55E3A8] bg-[#EBF6F6] dark:bg-[#143032]"
                    }`}
                  >
                    {cat.percentage}%
                  </span>
                </div>
              </div>
              <div className="h-2 rounded-full bg-[#EAF2F2] dark:bg-[#16292B] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    isIncome
                      ? "bg-gradient-to-r from-emerald-600 to-teal-400"
                      : "bg-gradient-to-r from-[#0B6A6D] to-[#2BB59D] dark:from-[#169C98] dark:to-[#55E3A8]"
                  }`}
                  style={{ width: `${Math.min(100, cat.percentage)}%` }}
                />
              </div>
            </div>
          ))}
          {categories.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="w-full pt-1 inline-flex items-center justify-center gap-1 text-[11px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] hover:opacity-80 cursor-pointer"
            >
              <span>
                {showAll
                  ? "Ringkas"
                  : `Selengkapnya (${categories.length - 3} lainnya)`}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  showAll ? "rotate-180" : ""
                }`}
              />
            </button>
          )}
        </div>
      )}
    </GlassCard>
  );
}
