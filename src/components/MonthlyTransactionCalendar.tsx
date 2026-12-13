"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { Edit2, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { getMemberTagClass } from "@/lib/memberColors";
import { formatRupiah } from "@/lib/format";

interface MonthlyTransactionCalendarProps {
  variant: "EXPENSE" | "INCOME";
  currentDate: Date;
  items: any[];
  onEdit: (item: any) => void;
  onDelete: (id: string) => void;
}

const WEEKDAY_LABELS = ["SN", "SL", "RB", "KM", "JM", "SB", "MG"];

function formatCompactAmount(val: number, sign: "+" | "-"): string {
  if (val >= 999_500) {
    const jt = val / 1_000_000;
    const rounded = Math.round(jt * 10) / 10;
    return `${sign}${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace(".", ",")}jt`;
  }
  if (val >= 1_000) {
    return `${sign}${Math.round(val / 1_000)}rb`;
  }
  return `${sign}${val}`;
}

export default function MonthlyTransactionCalendar({
  variant,
  currentDate,
  items,
  onEdit,
  onDelete,
}: MonthlyTransactionCalendarProps) {
  const isIncome = variant === "INCOME";
  const sign: "+" | "-" = isIncome ? "+" : "-";

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayJs = new Date(year, month, 1).getDay();
  const leadingEmptyCount = (firstDayJs + 6) % 7;

  const now = new Date();
  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
  const isPastMonth =
    year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth());
  const todayDay = isCurrentMonth ? now.getDate() : null;

  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const { dayTotals, dayItems, maxDayTotal } = useMemo(() => {
    const totals = new Map<number, number>();
    const itemsMap = new Map<number, any[]>();
    let maxVal = 0;

    for (const item of items) {
      const d = new Date(item.date);
      if (d.getFullYear() !== year || d.getMonth() !== month) continue;
      const day = d.getDate();
      const amt = Number(item.amount) || 0;
      const nextTotal = (totals.get(day) || 0) + amt;
      totals.set(day, nextTotal);
      if (nextTotal > maxVal) maxVal = nextTotal;

      const arr = itemsMap.get(day) || [];
      arr.push(item);
      itemsMap.set(day, arr);
    }

    return { dayTotals: totals, dayItems: itemsMap, maxDayTotal: maxVal };
  }, [items, year, month]);

  const activeDay = useMemo(() => {
    if (selectedDay && selectedDay >= 1 && selectedDay <= daysInMonth) return selectedDay;
    if (todayDay && dayItems.has(todayDay)) return todayDay;
    return null;
  }, [selectedDay, dayItems, daysInMonth, todayDay]);

  const activeDayItems = activeDay ? dayItems.get(activeDay) || [] : [];
  const activeDayTotal = activeDay ? dayTotals.get(activeDay) || 0 : 0;

  return (
    <div className="p-3.5 sm:p-5 space-y-4 animate-in fade-in zoom-in-95 duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h3 className="text-sm sm:text-base font-black text-[#0F2324] dark:text-[#EAF3F3]">
            {isIncome ? "Aktivitas Pemasukan Bulan Ini" : "Aktivitas Pengeluaran Bulan Ini"}
          </h3>
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5] mt-0.5">
            {format(currentDate, "MMMM yyyy", { locale: idLocale })}
          </p>
        </div>
        <span className="text-[10.5px] font-bold text-[#7A9596]">
          Tap tanggal untuk detail
        </span>
      </div>

      {/* Weekday Header */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
        {WEEKDAY_LABELS.map((wd) => (
          <span
            key={wd}
            className="text-[10px] font-black text-[#6B8586] dark:text-[#86A4A5] py-1"
          >
            {wd}
          </span>
        ))}
      </div>

      {/* Calendar Cells */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {Array.from({ length: leadingEmptyCount }).map((_, idx) => (
          <div
            key={`empty-${idx}`}
            className="h-12 sm:h-14 rounded-xl bg-[#F6F9F9]/70 dark:bg-[#0D1A1C]/60"
          />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const total = dayTotals.get(day) || 0;
          const isToday = todayDay === day;
          const isPastDate = isPastMonth || (todayDay !== null && day < todayDay);
          const isSelected = activeDay === day;
          const ratio = maxDayTotal > 0 ? total / maxDayTotal : 0;

          let bgClass = isPastDate
            ? "bg-[#E7EEEE]/85 dark:bg-[#0D191B] border-[#DCE6E6]/60 dark:border-[#162729] hover:bg-[#DCE7E7] dark:hover:bg-[#152729]"
            : "bg-[#F7FAFA] dark:bg-[#142729] border-transparent hover:bg-[#EBF5F5] dark:hover:bg-[#1A3235]";
          if (total > 0) {
            if (isIncome) {
              if (ratio >= 0.65) {
                bgClass =
                  "bg-emerald-100/90 dark:bg-emerald-950/55 border-emerald-200/80 dark:border-emerald-900/60 hover:brightness-95";
              } else if (ratio >= 0.25) {
                bgClass =
                  "bg-teal-50/95 dark:bg-teal-950/40 border-teal-200/70 dark:border-teal-900/45 hover:brightness-95";
              } else {
                bgClass =
                  "bg-emerald-50/75 dark:bg-emerald-950/25 border-emerald-100 dark:border-emerald-900/30 hover:brightness-95";
              }
            } else {
              if (ratio >= 0.65) {
                bgClass =
                  "bg-rose-100/90 dark:bg-rose-950/55 border-rose-200/80 dark:border-rose-900/60 hover:brightness-95";
              } else if (ratio >= 0.25) {
                bgClass =
                  "bg-orange-50/95 dark:bg-orange-950/35 border-orange-200/60 dark:border-orange-900/40 hover:brightness-95";
              } else {
                bgClass =
                  "bg-rose-50/75 dark:bg-rose-950/25 border-rose-100 dark:border-rose-900/30 hover:brightness-95";
              }
            }
          }

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`relative h-12 sm:h-14 rounded-xl border p-1 sm:p-1.5 flex flex-col justify-between text-left transition-all active:scale-95 cursor-pointer ${bgClass} ${
                isSelected
                  ? "ring-2 ring-[#0B6A6D] dark:ring-[#55E3A8]"
                  : isToday
                    ? "ring-2 ring-[#0F2324]/75 dark:ring-white/75"
                    : ""
              }`}
            >
              <span
                className={`text-[10px] sm:text-[11px] font-black leading-none ${
                  isToday
                    ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                    : isPastDate && total === 0
                      ? "text-[#7A9495] dark:text-[#5E7B7C]"
                      : "text-[#0F2324] dark:text-[#EAF3F3]"
                }`}
              >
                {day}
              </span>

              {total > 0 && (
                <span
                  className={`text-[8.5px] sm:text-[10px] font-extrabold leading-none tracking-tight tabular-nums truncate w-full text-right ${
                    isIncome
                      ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {formatCompactAmount(total, sign)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Detail List */}
      {activeDay && (
        <div className="pt-3 border-t border-[#E8F0F0] dark:border-[#1B3134] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3]">
              {activeDay} {format(currentDate, "MMMM yyyy", { locale: idLocale })}
            </span>
            <span
              className={`text-xs font-black tabular-nums ${
                isIncome
                  ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {activeDayTotal > 0
                ? `${sign}Rp ${formatRupiah(activeDayTotal)}`
                : isIncome
                  ? "Tidak ada pemasukan"
                  : "Tidak ada pengeluaran"}
            </span>
          </div>

          {activeDayItems.length > 0 && (
            <div className="space-y-2">
              {activeDayItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#F7FAFA] dark:bg-[#132426] border border-[#E4EFEF] dark:border-[#1B3134]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isIncome
                          ? "bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8]"
                          : "bg-rose-50 dark:bg-rose-950/40 text-rose-500"
                      }`}
                    >
                      {isIncome ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : (
                        <TrendingDown className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] truncate">
                        {item.description || item.categoryName}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-semibold text-[#5C7677] dark:text-[#86A4A5] truncate">
                          {item.categoryName} • {item.accountName}
                        </span>
                        {item.memberName && (
                          <span
                            className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md ${getMemberTagClass(
                              item.memberName
                            )}`}
                          >
                            {item.memberName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-xs font-black tabular-nums mr-1 ${
                        isIncome
                          ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {sign}Rp {formatRupiah(Number(item.amount))}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      className="p-1.5 rounded-lg text-[#5C7677] hover:bg-white dark:hover:bg-[#101E20] cursor-pointer"
                      aria-label="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      aria-label="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
