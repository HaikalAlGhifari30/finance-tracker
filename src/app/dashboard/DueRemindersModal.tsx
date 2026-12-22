"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, Bell, AlertTriangle, Clock, ArrowRight, HandCoins, Receipt, CreditCard, CheckCircle2, ChevronDown } from "lucide-react";
import type { DueReminderItem } from "@/lib/due-reminders";
import type { BudgetAlertItem } from "@/lib/budget-alerts";
import { useAnimatedMount, usePrefersReducedMotion } from "@/components/motion/useMotion";

export interface ReminderOriginRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface DueRemindersModalProps {
  isOpen: boolean;
  onClose: () => void;
  reminders: DueReminderItem[];
  budgetAlerts?: BudgetAlertItem[];
  originRect?: ReminderOriginRect | null;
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
  budgetAlerts = [],
  originRect = null,
}: DueRemindersModalProps) {
  const { mounted, isExiting } = useAnimatedMount(isOpen, 250);
  const reducedMotion = usePrefersReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const [cachedOriginRect, setCachedOriginRect] = useState<ReminderOriginRect | null>(originRect);
  const [notchLeft, setNotchLeft] = useState<number | null>(null);

  if (isOpen && originRect !== cachedOriginRect) {
    setCachedOriginRect(originRect);
  }

  const activeOriginRect = isOpen ? originRect : cachedOriginRect;

  // True Shared-Element Origin Morph:
  // Sets transform-origin to the EXACT (x, y) pixel center of the Bell button relative to the card,
  // so scale(0.05 <-> 1) blooms directly out of the bell circle and visibly shrinks straight back inside it!
  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el || !activeOriginRect) return;

    // Cancel any previous WAAPI animation before measuring un-transformed box
    if (typeof el.getAnimations === "function") {
      el.getAnimations().forEach((a) => a.cancel());
    }

    const target = el.getBoundingClientRect();
    if (target.width <= 0 || target.height <= 0) return;

    const originCx = activeOriginRect.left + activeOriginRect.width / 2;
    const originCy = activeOriginRect.top + activeOriginRect.height / 2;

    // Exact pixel coordinates of the Bell center in the card's local coordinate system
    const originX = originCx - target.left;
    const originY = originCy - target.top;
    el.style.transformOrigin = `${originX}px ${originY}px`;

    // Show the top pointer arrow only when the Bell button sits above the card (e.g. mobile top bar)
    const showTopNotch = originCy < target.top + 8;
    const clampedNotch = showTopNotch ? Math.max(24, Math.min(target.width - 24, originX)) : null;
    const rafNotch = requestAnimationFrame(() => setNotchLeft(clampedNotch));

    if (reducedMotion || typeof el.animate !== "function") {
      return () => cancelAnimationFrame(rafNotch);
    }

    if (isOpen && !isExiting) {
      const anim = el.animate(
        [
          {
            offset: 0,
            transform: "scale(0.05)",
            opacity: 0.15,
          },
          {
            offset: 0.4,
            transform: "scale(0.68)",
            opacity: 0.96,
          },
          {
            offset: 1,
            transform: "scale(1)",
            opacity: 1,
          },
        ],
        {
          duration: 300,
          easing: "cubic-bezier(0.22, 1.16, 0.36, 1)",
          fill: "none",
        }
      );
      return () => {
        cancelAnimationFrame(rafNotch);
        anim.cancel();
      };
    }

    if (isExiting) {
      const anim = el.animate(
        [
          {
            offset: 0,
            transform: "scale(1)",
            opacity: 1,
          },
          {
            offset: 0.68,
            transform: "scale(0.26)",
            opacity: 0.88,
          },
          {
            offset: 1,
            transform: "scale(0.04)",
            opacity: 0,
          },
        ],
        {
          duration: 240,
          easing: "cubic-bezier(0.4, 0, 0.78, 1)",
          fill: "forwards",
        }
      );
      return () => {
        cancelAnimationFrame(rafNotch);
        anim.cancel();
      };
    }

    return () => cancelAnimationFrame(rafNotch);
  }, [isOpen, isExiting, activeOriginRect, reducedMotion]);

  useEffect(() => {
    if (!isOpen) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!mounted || typeof document === "undefined") return null;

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
          {items.map((item, idx) => {
            const statusMeta = getReminderStatusMeta(item.daysUntilDue);
            const kindMeta = getReminderKindMeta(item.kind);
            const Icon = kindMeta.Icon;

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onClose}
                style={{ "--stagger-i": idx } as React.CSSProperties}
                className={`ft-stagger-item ft-press flex items-center justify-between gap-3 p-3 rounded-2xl border ${statusMeta.cardClass}`}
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
    <div className="fixed inset-0 z-[100] overscroll-none flex items-start justify-center pt-[calc(env(safe-area-inset-top,0px)+62px)] sm:pt-16 px-3.5 sm:px-4">
      {/* Light translucent scrim so the Bell icon above remains clearly visible */}
      <div
        className={`fixed inset-0 bg-[#051819]/35 backdrop-blur-[2px] ${
          isExiting ? "ft-backdrop-exit pointer-events-none" : "ft-backdrop-enter"
        }`}
        onClick={onClose}
      />

      {/* Top-Anchored Floating Notification Card (Exact Bell-Origin Morph) */}
      <div
        ref={panelRef}
        className={`relative z-10 w-full max-w-md will-change-transform ${
          isExiting ? "pointer-events-none" : ""
        } ${
          !activeOriginRect
            ? isExiting
              ? "origin-top ft-dropdown-exit"
              : "origin-top ft-dropdown-enter"
            : ""
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Pointer Caret pointing straight up to the Bell icon */}
        {activeOriginRect && notchLeft !== null && (
          <div
            aria-hidden="true"
            style={{ left: `${notchLeft - 8}px` }}
            className="pointer-events-none absolute -top-2 z-20 w-4 h-4 rotate-45 rounded-[3px] bg-[#108180] border-l border-t border-white/25"
          />
        )}

        <div className="w-full bg-white dark:bg-[#101E20] rounded-[26px] border border-[#DCEAEA] dark:border-[#1B3134] shadow-[0_24px_60px_-14px_rgba(5,24,25,0.45)] overflow-hidden max-h-[calc(100dvh-env(safe-area-inset-top,0px)-100px)] flex flex-col overscroll-contain">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#0B6A6D] to-[#128684] px-5 py-3.5 flex items-center justify-between text-white shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-[15px] font-black tracking-tight leading-tight">
                  Pengingat Jatuh Tempo
                </h3>
                <p className="text-[11px] text-white/80 font-medium mt-0.5">
                  Jatuh tempo H-3 hingga lewat tempo
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center ft-press-sm cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-5 space-y-5 overflow-y-auto overscroll-contain custom-scrollbar">
            {reminders.length === 0 && budgetAlerts.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-[#EBF6F6] dark:bg-[#152D30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-sm font-black text-[#0F2324] dark:text-[#EAF3F3]">
                  Semua aman!
                </p>
                <p className="text-xs text-[#5C7677] dark:text-[#86A4A5] max-w-xs mx-auto">
                  Tidak ada tagihan jatuh tempo dalam 3 hari ke depan maupun kategori budget yang mendekati batas.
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
                {budgetAlerts.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Peringatan Budget ({budgetAlerts.length})
                      </span>
                      <span className="text-[10px] font-semibold text-[#6B8586] dark:text-[#86A4A5]">
                        Pemakaian ≥ 80% bulan ini
                      </span>
                    </div>
                    <div className="space-y-2">
                      {budgetAlerts.map((alert, idx) => {
                        const isOver = alert.level === "OVER";
                        return (
                          <Link
                            key={alert.categoryId}
                            href="/dashboard/budget"
                            onClick={onClose}
                            style={{ "--stagger-i": idx } as React.CSSProperties}
                            className={`ft-stagger-item ft-press flex items-center justify-between gap-3 p-3 rounded-2xl border ${
                              isOver
                                ? "bg-white dark:bg-[#151D1F] border-rose-200 dark:border-rose-900/60"
                                : "bg-white dark:bg-[#151D1F] border-amber-200 dark:border-amber-900/60"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] truncate">
                                  {alert.categoryName}
                                </p>
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold text-white ${
                                    isOver ? "bg-rose-600" : "bg-amber-600"
                                  }`}
                                >
                                  {isOver ? `Overbudget ${alert.percent}%` : `Terpakai ${alert.percent}%`}
                                </span>
                              </div>
                              <div className="mt-1.5 w-full h-1.5 rounded-full bg-[#EAF2F2] dark:bg-[#16292B] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${isOver ? "bg-rose-500" : "bg-amber-500"}`}
                                  style={{ width: `${Math.min(100, alert.percent)}%` }}
                                />
                              </div>
                              <p className="text-[10px] font-semibold text-[#5C7677] dark:text-[#86A4A5] mt-1 tabular-nums">
                                Rp {alert.spent.toLocaleString("id-ID")} / Rp {alert.allocated.toLocaleString("id-ID")}
                              </p>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-[#5C7677] dark:text-[#86A4A5] shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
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
