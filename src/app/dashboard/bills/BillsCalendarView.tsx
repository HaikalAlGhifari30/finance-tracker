"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { CheckCircle2, AlertTriangle, Clock, CalendarClock, Wallet, Edit2 } from "lucide-react";
import type { RecurringBillItem } from "@/app/actions/bills";
import { formatRupiah } from "@/lib/format";

interface BillsCalendarViewProps {
  currentDate: Date;
  bills: RecurringBillItem[];
  onPay: (bill: RecurringBillItem) => void;
  onEdit: (bill: RecurringBillItem) => void;
}

const WEEKDAY_LABELS = ["SN", "SL", "RB", "KM", "JM", "SB", "MG"];

function formatCompactBill(val: number): string {
  if (val >= 999_500) {
    const jt = val / 1_000_000;
    const rounded = Math.round(jt * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace(".", ",")}jt`;
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)}rb`;
  }
  return String(val);
}

export default function BillsCalendarView({
  currentDate,
  bills,
  onPay,
  onEdit,
}: BillsCalendarViewProps) {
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

  const { dayBills, dayTotals } = useMemo(() => {
    const map = new Map<number, RecurringBillItem[]>();
    const totals = new Map<number, number>();
    for (const bill of bills) {
      if (!bill.isActive && bill.status === "INACTIVE") continue;
      const day = Math.max(1, Math.min(daysInMonth, bill.effectiveDueDay));
      const list = map.get(day) || [];
      list.push(bill);
      map.set(day, list);
      totals.set(day, (totals.get(day) || 0) + (bill.monthlyAmount || bill.amount));
    }
    return { dayBills: map, dayTotals: totals };
  }, [bills, daysInMonth]);

  const activeDay = useMemo(() => {
    if (selectedDay && selectedDay >= 1 && selectedDay <= daysInMonth) return selectedDay;
    if (todayDay && dayBills.has(todayDay)) return todayDay;
    return null;
  }, [selectedDay, dayBills, daysInMonth, todayDay]);

  const activeList = activeDay ? dayBills.get(activeDay) || [] : [];
  const activeTotal = activeDay ? dayTotals.get(activeDay) || 0 : 0;

  return (
    <div className="p-3.5 sm:p-5 space-y-4 animate-in fade-in zoom-in-95 duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h3 className="text-sm sm:text-base font-black text-[#0F2324] dark:text-[#EAF3F3]">
            Jadwal Tagihan Bulan Ini
          </h3>
          <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5] mt-0.5">
            {format(currentDate, "MMMM yyyy", { locale: idLocale })}
          </p>
        </div>
        <span className="text-[10.5px] font-bold text-[#7A9596]">
          Tap tanggal untuk bayar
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
          const list = dayBills.get(day) || [];
          const total = dayTotals.get(day) || 0;
          const isToday = todayDay === day;
          const isPastDate = isPastMonth || (todayDay !== null && day < todayDay);
          const isSelected = activeDay === day;

          const hasOverdue = list.some((b) => b.status === "OVERDUE");
          const hasDueSoon = list.some((b) => b.status === "DUE_SOON");
          const allPaid = list.length > 0 && list.every((b) => b.status === "PAID");

          let bgClass = isPastDate
            ? "bg-[#E7EEEE]/85 dark:bg-[#0D191B] border-[#DCE6E6]/60 dark:border-[#162729] hover:bg-[#DCE7E7] dark:hover:bg-[#152729]"
            : "bg-[#F7FAFA] dark:bg-[#142729] border-transparent hover:bg-[#EBF5F5] dark:hover:bg-[#1A3235]";
          let amountColor = "text-[#0B6A6D] dark:text-[#55E3A8]";

          if (list.length > 0) {
            if (hasOverdue) {
              bgClass =
                "bg-rose-100/90 dark:bg-rose-950/55 border-rose-200/80 dark:border-rose-900/60 hover:brightness-95";
              amountColor = "text-rose-600 dark:text-rose-400";
            } else if (hasDueSoon) {
              bgClass =
                "bg-amber-50/95 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-900/50 hover:brightness-95";
              amountColor = "text-amber-700 dark:text-amber-300";
            } else if (allPaid) {
              bgClass =
                "bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200/70 dark:border-emerald-900/45 hover:brightness-95";
              amountColor = "text-emerald-700 dark:text-emerald-300";
            } else {
              bgClass =
                "bg-[#EBF6F6] dark:bg-[#143032] border-[#CBE5E5] dark:border-[#1E3F42] hover:brightness-95";
              amountColor = "text-[#0B6A6D] dark:text-[#55E3A8]";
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
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-[10px] sm:text-[11px] font-black leading-none ${
                    isToday
                      ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                      : isPastDate && list.length === 0
                        ? "text-[#7A9495] dark:text-[#5E7B7C]"
                        : "text-[#0F2324] dark:text-[#EAF3F3]"
                  }`}
                >
                  {day}
                </span>
                {allPaid && (
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
              </div>

              {total > 0 && (
                <span
                  className={`text-[8.5px] sm:text-[10px] font-extrabold leading-none tracking-tight tabular-nums truncate w-full text-right ${amountColor}`}
                >
                  {formatCompactBill(total)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Bills Detail */}
      {activeDay && (
        <div className="pt-3 border-t border-[#E8F0F0] dark:border-[#1B3134] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3]">
              Jatuh Tempo {activeDay} {format(currentDate, "MMMM yyyy", { locale: idLocale })}
            </span>
            <span className="text-xs font-black text-[#0B6A6D] dark:text-[#55E3A8] tabular-nums">
              {activeTotal > 0 ? `Rp ${formatRupiah(activeTotal)}` : "Tidak ada tagihan"}
            </span>
          </div>

          {activeList.length > 0 && (
            <div className="space-y-2">
              {activeList.map((bill) => {
                const isPaid = bill.status === "PAID";
                return (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#F7FAFA] dark:bg-[#132426] border border-[#E4EFEF] dark:border-[#1B3134]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] truncate">
                          {bill.name}
                        </p>
                        {bill.status === "PAID" && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[9px] font-extrabold">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Lunas
                          </span>
                        )}
                        {bill.status === "OVERDUE" && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[9px] font-extrabold">
                            <AlertTriangle className="w-2.5 h-2.5" /> Terlambat
                          </span>
                        )}
                        {bill.status === "DUE_SOON" && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[9px] font-extrabold">
                            <Clock className="w-2.5 h-2.5" /> Segera
                          </span>
                        )}
                        {bill.status === "UPCOMING" && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] text-[9px] font-extrabold">
                            <CalendarClock className="w-2.5 h-2.5" /> Tgl {bill.effectiveDueDay}
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] font-semibold text-[#5C7677] dark:text-[#86A4A5] mt-0.5 truncate">
                        Rp {formatRupiah(bill.monthlyAmount || bill.amount)}
                        {bill.accountName ? ` • ${bill.accountName}` : ""}
                        {bill.memberName ? ` • ${bill.memberName}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEdit(bill)}
                        className="p-2 rounded-xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-[#5C7677] hover:text-[#0B6A6D] cursor-pointer"
                        aria-label="Edit Tagihan"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {!isPaid && bill.isActive && (
                        <button
                          type="button"
                          onClick={() => onPay(bill)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0B6A6D] hover:bg-[#09595C] text-white text-[11px] font-black active:scale-95 transition-all cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>Bayar</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
