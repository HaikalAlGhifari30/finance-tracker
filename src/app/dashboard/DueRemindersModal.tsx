"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, Bell, AlertTriangle, Clock, ArrowRight, HandCoins, Receipt, CreditCard, CheckCircle2, ChevronDown } from "lucide-react";
import type { DueReminderItem } from "@/lib/due-reminders";

interface DueRemindersModalProps {
  isOpen: boolean;
  onClose: () => void;
  reminders: DueReminderItem[];
}

export function getReminderStatusMeta(daysUntilDue: number) {
  if (daysUntilDue < 0) {
    return {
      label: `Terlambat ${Math.abs(daysUntilDue)} hari`,
      badgeClass:
        "bg-red-600 text-white border-red-600 dark:bg-red-600 dark:text-white dark:border-red-500",
      cardClass:
        "bg-white dark:bg-[#151D1F] border-red-200 dark:border-red-900/60",
      dotClass: "bg-red-600",
    };
  }
  if (daysUntilDue === 0) {
    return {
      label: "Jatuh tempo hari ini",
      badgeClass:
        "bg-orange-500 text-white border-orange-500 dark:bg-orange-600 dark:text-white dark:border-orange-500",
      cardClass:
        "bg-white dark:bg-[#151D1F] border-orange-200 dark:border-orange-900/60",
      dotClass: "bg-orange-500",
    };
  }
  if (daysUntilDue === 1) {
    return {
      label: "Besok (H-1)",
      badgeClass:
        "bg-amber-600 text-white border-amber-600 dark:bg-amber-600 dark:text-white dark:border-amber-500",
      cardClass:
        "bg-white dark:bg-[#151D1F] border-amber-200 dark:border-amber-900/60",
      dotClass: "bg-amber-600",
    };
  }
  return {
    label: `${daysUntilDue} hari lagi`,
    badgeClass:
      "bg-[#0B6A6D] text-white border-[#0B6A6D] dark:bg-[#147A7D] dark:text-white dark:border-[#1E8E91]",
    cardClass:
      "bg-[#F7FAFA] dark:bg-[#132426] border-[#DCEAEA] dark:border-[#1B3134]",
    dotClass: "bg-[#0B6A6D]",
  };
}

export function getReminderKindMeta(kind: DueReminderItem["kind"]) {
  switch (kind) {
    case "BILL_INSTALLMENT":
      return {
        label: "PayLater",
        badgeClass: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
        Icon: CreditCard,
      };
    case "DEBT_PAYABLE":
      return {
        label: "Hutang",
        badgeClass: "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300",
        Icon: HandCoins,
      };
    case "DEBT_RECEIVABLE":
      return {
        label: "Tagih Piutang",
        badgeClass: "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300",
        Icon: HandCoins,
      };
    case "BILL_RECURRING":
    default:
      return {
        label: "Tagihan",
        badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
        Icon: Receipt,
      };
  }
}

export default function DueRemindersModal({
  isOpen,
  onClose,
  reminders,
}: DueRemindersModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [isOpen]);

  if (!isOpen || typeof document === "undefined") return null;

  const payItems = reminders.filter((r) => r.direction === "PAY");
  const collectItems = reminders.filter((r) => r.direction === "COLLECT");

  const renderSection = (
    title: string,
    subtitle: string,
    items: DueReminderItem[],
    accentClass: string
  ) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-black uppercase tracking-wider ${accentClass}`}>
            {title} ({items.length})
          </span>
          <span className="text-[10px] font-semibold text-[#6B8586] dark:text-[#86A4A5]">
            {subtitle}
          </span>
        </div>

        <div className="space-y-2">
          {items.map((item) => {
            const statusMeta = getReminderStatusMeta(item.daysUntilDue);
            const kindMeta = getReminderKindMeta(item.kind);
            const Icon = kindMeta.Icon;

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onClose}
                className={`flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all active:scale-[0.99] ${statusMeta.cardClass}`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1E3639] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] truncate">
                        {item.title}
                      </p>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${kindMeta.badgeClass}`}
                      >
                        {kindMeta.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold border ${statusMeta.badgeClass}`}
                      >
                        {item.daysUntilDue < 0 ? (
                          <AlertTriangle className="w-2.5 h-2.5" />
                        ) : (
                          <Clock className="w-2.5 h-2.5" />
                        )}
                        {statusMeta.label}
                      </span>
                      <span className="text-[10px] font-semibold text-[#5C7677] dark:text-[#86A4A5]">
                        • {item.dueDateLabel}
                        {item.subtitle ? ` (${item.subtitle})` : ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 flex items-center gap-1.5">
                  <div>
                    <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                      Rp {item.amount.toLocaleString("id-ID")}
                    </p>
                    <p className="text-[9.5px] font-bold text-[#0B6A6D] dark:text-[#55E3A8]">
                      {item.direction === "COLLECT" ? "Lihat" : "Bayar"}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#5C7677] dark:text-[#86A4A5]" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] overscroll-none flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#101E20] rounded-t-[28px] sm:rounded-[28px] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B6A6D] to-[#128684] px-5 py-4 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">Pengingat Jatuh Tempo</h3>
              <p className="text-[11px] text-white/80 font-medium">
                Jatuh tempo H-3 hingga lewat tempo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-5 overflow-y-auto overscroll-contain pb-[max(20px,env(safe-area-inset-bottom))]">
          {reminders.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#EBF6F6] dark:bg-[#152D30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-black text-[#0F2324] dark:text-[#EAF3F3]">
                Semua aman!
              </p>
              <p className="text-xs text-[#5C7677] dark:text-[#86A4A5] max-w-xs mx-auto">
                Tidak ada tagihan, cicilan, atau hutang/piutang yang jatuh tempo dalam 3 hari ke depan.
              </p>
            </div>
          ) : (
            <>
              {renderSection(
                "Harus Dibayar",
                "Tagihan, PayLater & Hutang",
                payItems,
                "text-rose-600 dark:text-rose-400"
              )}
              {renderSection(
                "Perlu Ditagih",
                "Piutang dari orang lain",
                collectItems,
                "text-[#0B6A6D] dark:text-[#55E3A8]"
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function UrgentRemindersBanner({
  items,
  onOpenAll,
}: {
  items: DueReminderItem[];
  onOpenAll: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const hasOverdue = items.some((i) => i.daysUntilDue < 0);
  const hasToday = items.some((i) => i.daysUntilDue === 0);
  const visibleItems = expanded ? items : items.slice(0, 2);

  const headerTone = hasOverdue
    ? "bg-gradient-to-br from-[#7F1D1D] via-[#991B1B] to-[#B91C1C] border-[#991B1B] text-white"
    : hasToday
      ? "bg-gradient-to-br from-[#9A3412] via-[#C2410C] to-[#EA580C] border-[#C2410C] text-white"
      : "bg-gradient-to-br from-[#92400E] via-[#B45309] to-[#D97706] border-[#B45309] text-white";

  const iconTone = "bg-white/20 text-white";
  const titleClass = "text-white";
  const subtitleClass = "text-white/85";
  const itemBorderClass =
    "bg-white/95 dark:bg-[#101E20]/95 border-white/80 dark:border-[#1B3134]";

  return (
    <div
      className={`rounded-[22px] border p-3 md:p-4 shadow-[0_10px_28px_-12px_rgba(15,35,36,0.28)] ${headerTone}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}>
            <AlertTriangle className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className={`text-xs md:text-sm font-black leading-tight truncate ${titleClass}`}>
              {hasOverdue
                ? "Ada Tagihan / Kewajiban Terlambat"
                : hasToday
                  ? "Jatuh Tempo Hari Ini"
                  : "Jatuh Tempo Besok (H-1)"}
            </p>
            <p className={`text-[10.5px] font-semibold truncate ${subtitleClass}`}>
              {items.length} item perlu segera ditindaklanjuti
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAll}
          className="text-[10.5px] font-extrabold px-2.5 py-1 rounded-full shrink-0 hover:opacity-90 active:scale-95 transition-all cursor-pointer bg-white/20 text-white border border-white/30"
        >
          Semua ({items.length})
        </button>
      </div>

      <div className="space-y-1.5">
        {visibleItems.map((item) => {
          const statusMeta = getReminderStatusMeta(item.daysUntilDue);
          const kindMeta = getReminderKindMeta(item.kind);
          const Icon = kindMeta.Icon;

          return (
            <Link
              key={item.id}
              href={item.href}
              className={`flex items-center justify-between gap-2.5 p-2.5 rounded-2xl border hover:border-[#9AD2D2] active:scale-[0.99] transition-all ${itemBorderClass}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#F2F7F7] dark:bg-[#152628] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] truncate max-w-[140px] sm:max-w-none">
                      {item.title}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${kindMeta.badgeClass}`}
                    >
                      {kindMeta.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold border ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    <span className="text-[10px] font-semibold text-[#5C7677] dark:text-[#86A4A5] truncate">
                      {item.dueDateLabel}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0 flex items-center gap-1.5">
                <div>
                  <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                    Rp {item.amount.toLocaleString("id-ID")}
                  </p>
                  <p className="text-[9.5px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8]">
                    {item.direction === "COLLECT" ? "Tagih →" : "Bayar →"}
                  </p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {items.length > 2 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 w-full inline-flex items-center justify-center gap-1 py-1 text-[11px] font-extrabold text-[#4D6869] dark:text-[#9BB5B6] hover:text-[#0B6A6D] cursor-pointer"
        >
          <span>{expanded ? "Ringkas" : `Lihat ${items.length - 2} lainnya`}</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </button>
      )}
    </div>
  );
}
