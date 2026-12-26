"use client";

import { useState, useMemo } from "react";
import { format, isSameMonth, isSameYear, parseISO } from "date-fns";
import { id } from "date-fns/locale";
import { getMemberTagClass } from "@/lib/memberColors";
import {
  TrendingUp, TrendingDown, Wallet, ArrowRight, Trophy, Sparkles, Users,
  CreditCard, Calendar, List, ChevronLeft, ChevronRight, Eye, EyeOff, ChevronDown, AlertTriangle, CheckCircle2, Receipt, Tag, BarChart3, HandCoins, SlidersHorizontal, Bell
} from "lucide-react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import ActivityLogClient from "./ActivityLogClient";
import { getAccountBrand } from "@/lib/constants";
import { GoldBarIcon } from "@/components/icons/GoldBarIcon";
import MenuOrderModal from "./MenuOrderModal";
import DueRemindersModal, { UrgentRemindersBanner, type ReminderOriginRect } from "./DueRemindersModal";
import type { DueReminderItem } from "@/lib/due-reminders";
import type { BudgetAlertItem } from "@/lib/budget-alerts";
import { computeGoalMonthlyPlan } from "@/lib/goal-plan";
import RollingNumber from "@/components/motion/RollingNumber";
import ScrollReveal from "@/components/motion/ScrollReveal";

const DEFAULT_MENU_ORDER = [
  "accounts",
  "income",
  "expenses",
  "bills",
  "budget",
  "savings",
  "gold",
  "members",
  "categories",
  "debts",
  "reports",
];

function normalizeMenuOrder(raw?: string[] | null): string[] {
  if (!raw || raw.length === 0) return DEFAULT_MENU_ORDER;
  const valid = new Set(DEFAULT_MENU_ORDER);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const k of raw) {
    if (valid.has(k) && !seen.has(k)) {
      seen.add(k);
      result.push(k);
    }
  }
  for (const k of DEFAULT_MENU_ORDER) {
    if (!seen.has(k)) result.push(k);
  }
  return result;
}

interface DashboardClientPageProps {
  initialActivities: any[];
  user: { name: string | null; image?: string | null; email?: string | null };
  mainGoal?: any;
  totalAssets: number;
  totalSavingsPool: number;
  totalGoldValue?: number;
  liquidTotal?: number;
  totalPayable?: number;
  accounts: any[];
  members: any[];
  initialMenuOrder?: string[] | null;
  dueReminders?: DueReminderItem[];
  budgetAlerts?: BudgetAlertItem[];
}

export default function DashboardClientPage({
  initialActivities,
  user,
  mainGoal,
  totalAssets: overallTotalAssets,
  totalSavingsPool,
  totalGoldValue = 0,
  liquidTotal = 0,
  totalPayable = 0,
  accounts,
  members,
  initialMenuOrder = null,
  dueReminders = [],
  budgetAlerts = [],
}: DashboardClientPageProps) {
  const [viewMode] = useState<"monthly" | "yearly">("monthly");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showBalances, setShowBalances] = useState(false);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  const [showAllMenus, setShowAllMenus] = useState(false);
  const [menuOrder, setMenuOrder] = useState<string[]>(() => normalizeMenuOrder(initialMenuOrder));
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [isRemindersOpen, setIsRemindersOpen] = useState(false);
  const [remindersOriginRect, setRemindersOriginRect] = useState<ReminderOriginRect | null>(null);

  const openRemindersFromElement = (el?: HTMLElement | null) => {
    if (el) {
      const r = el.getBoundingClientRect();
      setRemindersOriginRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    } else {
      setRemindersOriginRect(null);
    }
    setIsRemindersOpen(true);
  };

  const urgentReminders = useMemo(
    () => dueReminders.filter((r) => r.daysUntilDue <= 1),
    [dueReminders]
  );
  const hasOverdueOrToday = useMemo(
    () =>
      dueReminders.some((r) => r.daysUntilDue <= 0) ||
      budgetAlerts.some((b) => b.level === "OVER"),
    [dueReminders, budgetAlerts]
  );
  const bellBadgeCount = dueReminders.length + budgetAlerts.length;

  const renderBalance = (amount: number, prefix: string = "Rp ") => {
    const safeAmount = Number.isFinite(amount) ? amount : 0;
    const effectivePrefix = safeAmount < 0 && showBalances ? `-${prefix}` : prefix;
    return (
      <RollingNumber
        value={Math.abs(safeAmount)}
        prefix={effectivePrefix}
        masked={!showBalances}
        maskText="•••••••"
      />
    );
  };

  const changePeriod = (amount: number) => {
    const newDate = new Date(currentDate);
    if (viewMode === "monthly") {
      newDate.setMonth(newDate.getMonth() + amount);
    } else {
      newDate.setFullYear(newDate.getFullYear() + amount);
    }
    setCurrentDate(newDate);
  };

  const filteredActivities = useMemo(() => {
    return initialActivities
      .filter((activity) => {
        const activityDate = typeof activity.date === "string" ? parseISO(activity.date) : new Date(activity.date);
        if (viewMode === "monthly") {
          return isSameMonth(activityDate, currentDate) && isSameYear(activityDate, currentDate);
        } else {
          return isSameYear(activityDate, currentDate);
        }
      })
      .sort((a, b) => {
        const createdA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const createdB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        const createdDiff = createdB - createdA;
        if (createdDiff !== 0) return createdDiff;

        const dateA = typeof a.date === "string" ? parseISO(a.date) : new Date(a.date);
        const dateB = typeof b.date === "string" ? parseISO(b.date) : new Date(b.date);
        return dateB.getTime() - dateA.getTime();
      });
  }, [initialActivities, viewMode, currentDate]);

  const previewAccounts = useMemo(() => {
    if (!accounts || accounts.length === 0) return [];

    const getScore = (acc: any) => {
      let score = Number(acc.balance) * 10;
      if (acc.type === "BANK") score += 1000;
      const lowerName = (acc.name || "").toLowerCase();
      if (["bca", "mandiri", "bni", "bri", "bsi"].some((b) => lowerName.includes(b))) {
        score += 500;
      }
      return score;
    };

    const memberIds = Array.from(new Set(accounts.map((a) => a.memberId).filter(Boolean)));
    if (memberIds.length > 1) {
      const picked: any[] = [];
      const perMemberLimit = Math.ceil(4 / memberIds.length);

      memberIds.forEach((mId) => {
        const memberAccs = accounts
          .filter((a) => a.memberId === mId)
          .sort((a, b) => getScore(b) - getScore(a));
        picked.push(...memberAccs.slice(0, perMemberLimit));
      });

      if (picked.length < 4) {
        const pickedIds = new Set(picked.map((p) => p.id));
        const remaining = [...accounts]
          .filter((a) => !pickedIds.has(a.id))
          .sort((a, b) => getScore(b) - getScore(a));
        picked.push(...remaining.slice(0, 4 - picked.length));
      }

      return picked.sort((a, b) => getScore(b) - getScore(a)).slice(0, 4);
    }

    return [...accounts].sort((a, b) => getScore(b) - getScore(a)).slice(0, 4);
  }, [accounts]);

  const stats = useMemo(() => {
    let periodIncome = 0;
    let periodExpense = 0;
    const incomeByMember: Record<string, number> = {};
    const expenseByMember: Record<string, number> = {};

    if (members) {
      members.forEach((m) => {
        incomeByMember[m.id] = 0;
        expenseByMember[m.id] = 0;
      });
    }

    filteredActivities.forEach((act) => {
      const amount = Number(act.amount);
      if (act.type === "INCOME") {
        periodIncome += amount;
        if (act.memberId && incomeByMember[act.memberId] !== undefined) {
          incomeByMember[act.memberId] += amount;
        }
      } else if (act.type === "EXPENSE") {
        periodExpense += amount;
        if (act.memberId && expenseByMember[act.memberId] !== undefined) {
          expenseByMember[act.memberId] += amount;
        }
      }
    });

    return {
      income: periodIncome,
      expense: periodExpense,
      net: periodIncome - periodExpense,
      incomeByMember,
      expenseByMember,
    };
  }, [filteredActivities, members]);

  const getAccountIcon = (name: string, type: string) => {
    return getAccountBrand(name, type);
  };

  const memberBalances = useMemo(() => {
    if (!members) return [];
    return members.map((m) => {
      const balance = accounts.filter((a) => a.memberId === m.id).reduce((sum, a) => sum + a.balance, 0);
      return { ...m, balance };
    });
  }, [members, accounts]);

  const liquidAssets = useMemo(
    () => accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts]
  );

  // Portfolio composition for the Hero Portfolio Bar + 3 Uniform Mini Tiles
  const portfolioTiles = useMemo(() => {
    const rekeningVal = Math.max(0, liquidAssets);
    const tabunganVal = Math.max(0, totalSavingsPool);
    const emasVal = Math.max(0, totalGoldValue);
    const positiveSum = rekeningVal + tabunganVal + emasVal;

    const calcPct = (val: number) =>
      positiveSum > 0 ? Math.round((val / positiveSum) * 100) : 0;

    return [
      {
        key: "rekening",
        href: "/dashboard/accounts",
        label: "Rekening",
        amount: liquidAssets,
        displayAmount: renderBalance(liquidAssets, "Rp"),
        pct: calcPct(rekeningVal),
        barWidth: positiveSum > 0 ? (rekeningVal / positiveSum) * 100 : 0,
        dotColor: "#CCF669",
        barColor: "#CCF669",
        icon: Wallet,
      },
      {
        key: "tabungan",
        href: "/dashboard/savings",
        label: "Tabungan",
        amount: totalSavingsPool,
        displayAmount: renderBalance(totalSavingsPool, "Rp"),
        pct: calcPct(tabunganVal),
        barWidth: positiveSum > 0 ? (tabunganVal / positiveSum) * 100 : 0,
        dotColor: "#5CE1E6",
        barColor: "#5CE1E6",
        icon: Trophy,
      },
      {
        key: "emas",
        href: "/dashboard/gold",
        label: "Emas",
        amount: totalGoldValue,
        displayAmount: renderBalance(totalGoldValue, "Rp"),
        pct: calcPct(emasVal),
        barWidth: positiveSum > 0 ? (emasVal / positiveSum) * 100 : 0,
        dotColor: "#FBBF24",
        barColor: "#FBBF24",
        icon: GoldBarIcon,
      },
    ];
  }, [liquidAssets, totalSavingsPool, totalGoldValue, showBalances]);

  const serviceTiles = useMemo(() => [
    { key: "accounts", href: "/dashboard/accounts", label: "Rekening", icon: Wallet, count: accounts.length > 0 ? accounts.length : undefined },
    { key: "income", href: "/dashboard/income", label: "Pemasukan", icon: TrendingUp },
    { key: "expenses", href: "/dashboard/expenses", label: "Pengeluaran", icon: TrendingDown },
    { key: "bills", href: "/dashboard/bills", label: "Tagihan", icon: Receipt },
    { key: "budget", href: "/dashboard/budget", label: "Alokasi Dana", icon: List },
    { key: "savings", href: "/dashboard/savings", label: "Tabungan", icon: Trophy },
    { key: "gold", href: "/dashboard/gold", label: "Aset Emas", icon: GoldBarIcon, ribbon: "ASET" },
    { key: "members", href: "/dashboard/members", label: "Anggota", icon: Users },
    { key: "categories", href: "/dashboard/categories", label: "Kategori", icon: Tag },
    { key: "debts", href: "/dashboard/debts", label: "Hutang/Piutang", icon: HandCoins },
    { key: "reports", href: "/dashboard/reports", label: "Laporan", icon: BarChart3 },
  ], [accounts.length]);

  const orderedServiceTiles = useMemo(() => {
    const map = new Map(serviceTiles.map((t) => [t.key, t]));
    return menuOrder.map((k) => map.get(k)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [serviceTiles, menuOrder]);

  const isSurplus = stats.net >= 0;

  return (
    <>
      {/* ==================== DESKTOP LAYOUT ==================== */}
      <div className="hidden md:block space-y-8 md:space-y-10 animate-fade-in text-left pb-10">
        {/* Header Greeting & Period Switcher */}
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-6">
          <div className="text-center xl:text-left">
            <h1 className="text-2xl md:text-3xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight leading-tight">
              Halo, {user.name}! 👋
            </h1>
            <p className="text-[#5C7677] dark:text-[#86A4A5] font-medium mt-1 text-xs md:text-sm">
              Pantau perkembangan aset dan arus kas Anda{" "}
              <span className="text-[#0B6A6D] dark:text-[#55E3A8] font-bold">
                {viewMode === "monthly"
                  ? format(currentDate, "MMMM yyyy", { locale: id })
                  : format(currentDate, "yyyy", { locale: id })}
              </span>
              .
            </p>
          </div>

          <div className="flex flex-col items-center xl:items-end gap-3">
            <div className="text-[10px] md:text-[11px] font-extrabold text-[#5C7677] dark:text-[#8EA9AA] bg-white dark:bg-[#101E20] px-5 py-2.5 rounded-2xl shadow-sm border border-[#E6EFEF] dark:border-[#1B3134] uppercase tracking-widest flex items-center gap-2.5">
              <Calendar className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E787B] dark:text-[#55E3A8]" />
              {format(new Date(), "EEEE, dd MMMM yyyy", { locale: id })}
            </div>

            <div className="flex items-center gap-2 bg-white dark:bg-[#101E20] p-1.5 rounded-[20px] border border-[#E6EFEF] dark:border-[#1B3134] shadow-sm w-full md:w-auto justify-center">
              <button
                onClick={() => changePeriod(-1)}
                className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#182E30] rounded-xl transition-all active:scale-90 cursor-pointer"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
              </button>
              <div className="px-4 min-w-[140px] text-center flex items-center justify-center gap-2">
                <span className="font-bold text-xs text-[#0F2324] dark:text-[#EAF3F3] tracking-tight uppercase whitespace-nowrap">
                  {format(currentDate, "MMMM yyyy", { locale: id })}
                </span>
              </div>
              <button
                onClick={() => changePeriod(1)}
                className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#182E30] rounded-xl transition-all active:scale-90 cursor-pointer"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
              </button>
            </div>
          </div>
        </div>

        {/* Main Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Total Saldo Hero Card — Deep Teal Geometric Concept */}
          <div className="lg:col-span-2 p-7 md:p-8 rounded-[28px] fintrack-teal-hero text-white shadow-[0_18px_42px_-16px_rgba(9,91,94,0.45)] relative overflow-hidden group transition-all duration-300">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 fintrack-geo-pattern" />

            <div className="relative z-10 flex flex-col h-full justify-between gap-6">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <p className="text-white/75 text-[11px] font-bold uppercase tracking-[0.16em]">
                      Total Aset Bersih
                    </p>
                    <button
                      onClick={() => setShowBalances(!showBalances)}
                      className="p-1.5 bg-white/12 hover:bg-white/22 rounded-full backdrop-blur-md transition-all text-white/90 active:scale-95 cursor-pointer"
                      aria-label={showBalances ? "Sembunyikan saldo" : "Tampilkan saldo"}
                    >
                      {showBalances ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <h3
                    className={`text-3xl md:text-4xl lg:text-[42px] font-black tracking-tight leading-none tabular-nums ${
                      overallTotalAssets < 0 && showBalances ? "text-rose-200" : "text-white"
                    }`}
                  >
                    <RollingNumber
                      value={Math.abs(overallTotalAssets)}
                      prefix={overallTotalAssets < 0 && showBalances ? "-Rp " : "Rp "}
                      masked={!showBalances}
                      maskText="•••••••"
                    />
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={(e) => openRemindersFromElement(e.currentTarget)}
                  aria-label="Pengingat Jatuh Tempo"
                  title="Pengingat Jatuh Tempo"
                  className={`relative w-10 h-10 shrink-0 rounded-full border border-white/25 backdrop-blur-md flex items-center justify-center text-white ft-press-sm cursor-pointer transition-all duration-200 ${
                    isRemindersOpen ? "bg-white/30 scale-90" : "bg-white/15 hover:bg-white/25"
                  }`}
                >
                  <Bell className="w-4 h-4" />
                  {bellBadgeCount > 0 && (
                    <span
                      className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E5533D] text-white text-[9.5px] font-black flex items-center justify-center ring-2 ring-[#0B6A6D] ${
                        hasOverdueOrToday ? "animate-pulse" : ""
                      }`}
                    >
                      {bellBadgeCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Compact Unified 3-Column Glass Strip */}
              <div className="rounded-[20px] bg-white/12 border border-white/18 backdrop-blur-md overflow-hidden">
                <div className="h-[3px] w-full bg-white/10 flex">
                  {portfolioTiles.map(
                    (tile) =>
                      tile.barWidth > 0 && (
                        <div
                          key={tile.key}
                          style={{
                            width: `${tile.barWidth}%`,
                            backgroundColor: tile.barColor,
                          }}
                          className="h-full transition-all duration-500"
                          title={`${tile.label}: ${tile.pct}%`}
                        />
                      )
                  )}
                </div>

                <div className="grid grid-cols-3 divide-x divide-white/15">
                  {portfolioTiles.map((tile) => (
                    <Link
                      key={tile.key}
                      href={tile.href}
                      className="px-3.5 py-3 flex flex-col gap-0.5 hover:bg-white/10 transition-colors min-w-0"
                    >
                      <div className="flex items-center justify-between gap-1 min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white/80 truncate">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: tile.dotColor }}
                          />
                          {tile.label}
                        </span>
                        <span className="text-[10px] font-extrabold text-white/60 tabular-nums shrink-0">
                          {tile.pct}%
                        </span>
                      </div>
                      <p className="text-xs md:text-[13px] font-black text-white tracking-tight tabular-nums truncate mt-0.5">
                        {tile.displayAmount}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Frosted Liquid, Debt & Member Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-[#CCF669]/40 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-bold text-white"
                  title="Total Rekening + Tabungan"
                >
                  <Wallet className="w-3.5 h-3.5 text-[#CCF669]" />
                  <span className="text-white/80 font-medium">Likuid</span>
                  <span className="font-black tabular-nums">{renderBalance(liquidTotal)}</span>
                </div>

                {totalPayable > 0 && (
                  <Link
                    href="/dashboard/debts"
                    className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 hover:bg-orange-500/30 border border-orange-300/35 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-bold text-orange-100 transition-all"
                  >
                    <HandCoins className="w-3.5 h-3.5 text-orange-200" />
                    <span className="font-medium">Hutang</span>
                    <span className="font-black tabular-nums">{renderBalance(totalPayable)}</span>
                  </Link>
                )}

                {memberBalances.map((m) => (
                  <Link
                    key={m.id}
                    href={`/dashboard/accounts?member=${m.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 backdrop-blur-md px-3 py-1.5 text-[11px] font-bold text-white transition-all"
                  >
                    <span className="text-white/70 font-medium">{m.name}:</span>
                    <span className="tabular-nums">{renderBalance(m.balance)}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Total Pemasukan */}
          <Link href="/dashboard/income" className="block h-full">
            <GlassCard className="h-full p-6 md:p-7 relative group hover:-translate-y-0.5 hover:border-[#BFE3E3] dark:hover:border-[#274C50] transition-all duration-300 cursor-pointer flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-[#E9F7F5] dark:bg-[#132E30] rounded-2xl flex items-center justify-center group-hover:scale-105 transition-transform">
                    <TrendingUp className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8]">
                    Masuk
                  </span>
                </div>
                <p className="text-[#6B8586] dark:text-[#7E9C9D] text-[10px] font-extrabold uppercase tracking-widest mb-1">
                  Pemasukan ({viewMode === "monthly" ? "Bulan Ini" : "Tahun Ini"})
                </p>
                <h3 className="text-xl md:text-2xl font-black text-[#0B6A6D] dark:text-[#55E3A8] tracking-tight tabular-nums">
                  {renderBalance(stats.income)}
                </h3>
              </div>
              <div className="flex flex-col gap-1.5 mt-4 pt-3 border-t border-[#EEF5F5] dark:border-[#1B3134]">
                {members?.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#6B8586] dark:text-[#7E9C9D] uppercase tracking-wider">
                      {m.name}
                    </span>
                    <span className="font-black text-[#0F2324] dark:text-[#D9ECEC] tabular-nums">
                      {renderBalance(stats.incomeByMember[m.id] || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </Link>

          {/* Total Pengeluaran */}
          <Link href="/dashboard/expenses" className="block h-full">
            <GlassCard className="h-full p-6 md:p-7 relative group hover:-translate-y-0.5 hover:border-rose-200 dark:hover:border-rose-900/50 transition-all duration-300 cursor-pointer flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-rose-50 dark:bg-rose-950/40 rounded-2xl flex items-center justify-center group-hover:scale-105 transition-transform">
                    <TrendingDown className="w-5 h-5 text-rose-500 dark:text-rose-400" />
                  </div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                    Keluar
                  </span>
                </div>
                <p className="text-[#6B8586] dark:text-[#7E9C9D] text-[10px] font-extrabold uppercase tracking-widest mb-1">
                  Pengeluaran ({viewMode === "monthly" ? "Bulan Ini" : "Tahun Ini"})
                </p>
                <h3 className="text-xl md:text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight tabular-nums">
                  {renderBalance(stats.expense)}
                </h3>
              </div>
              <div className="flex flex-col gap-1.5 mt-4 pt-3 border-t border-[#EEF5F5] dark:border-[#1B3134]">
                {members?.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#6B8586] dark:text-[#7E9C9D] uppercase tracking-wider">
                      {m.name}
                    </span>
                    <span className="font-black text-[#0F2324] dark:text-[#D9ECEC] tabular-nums">
                      {renderBalance(stats.expenseByMember[m.id] || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </Link>
        </div>

        {/* Urgent H-1 / Today / Overdue Reminders Banner (Desktop) */}
        <UrgentRemindersBanner
          items={urgentReminders}
          onOpenAll={() => setIsRemindersOpen(true)}
        />

        {/* Secondary Stats Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Daftar Saldo Rekening */}
          <GlassCard className="lg:col-span-2 p-7">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-black text-lg text-[#0F2324] dark:text-[#EAF3F3] tracking-tight flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </span>
                Daftar Saldo Rekening
              </h3>
              <Link
                href="/dashboard/accounts"
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] bg-[#EBF6F6] dark:bg-[#152D30] hover:bg-[#DDF0F0] px-3.5 py-1.5 rounded-full transition-colors"
              >
                Semua <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {previewAccounts.length === 0 ? (
                <div className="col-span-2 py-8 text-center bg-[#F4F8F8] dark:bg-[#142527] rounded-2xl border border-dashed border-[#D3E4E4] dark:border-[#213B3E]">
                  <p className="text-sm font-bold text-[#6B8586]">Belum ada rekening terdaftar</p>
                </div>
              ) : (
                previewAccounts.map((acc) => {
                  const config = getAccountIcon(acc.name, acc.type);
                  const Icon = config.icon;
                  const memberObj = members?.find((m) => m.id === acc.memberId);
                  return (
                    <Link
                      key={acc.id}
                      href={`/dashboard/accounts?account=${acc.id}`}
                      className="flex items-center gap-4 p-4 bg-[#F4F8F8] dark:bg-[#142527] rounded-[20px] border border-[#E6EFEF] dark:border-[#1E3639] hover:border-[#0E787B]/50 hover:shadow-xs transition-all group"
                    >
                      {config.logo ? (
                        <div className="w-14 h-10 rounded-xl bg-white border border-[#E6EFEF] dark:border-[#243E41] px-2 py-1.5 flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform shrink-0">
                          <img src={config.logo} alt={acc.name} className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <div
                          className={`w-14 h-10 rounded-xl ${config.bgColor} dark:bg-[#172F31] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0`}
                        >
                          <Icon className="w-5 h-5" style={{ color: config.color }} />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <p className="text-[10px] font-black text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-widest truncate">
                            {acc.name}
                          </p>
                          {memberObj && (
                            <span className={getMemberTagClass(memberObj.name)}>{memberObj.name}</span>
                          )}
                        </div>
                        <p className="text-lg font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight truncate">
                          {renderBalance(acc.balance)}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#8DA7A8] group-hover:text-[#0B6A6D] dark:group-hover:text-[#55E3A8] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </Link>
                  );
                })
              )}
            </div>
          </GlassCard>

          {/* Target Prioritas / Kesehatan Keuangan */}
          {mainGoal ? (
            (() => {
              const isCompleted = Number(mainGoal.balance) >= Number(mainGoal.targetAmount);
              const progress = Math.min(
                (Number(mainGoal.balance) / Number(mainGoal.targetAmount)) * 100,
                100
              );
              const mainGoalPlan = computeGoalMonthlyPlan({
                targetAmount: Number(mainGoal.targetAmount),
                currentBalance: Number(mainGoal.balance),
                savedThisMonth: Number(mainGoal.savedThisMonth || 0),
                isMonthlyPlanActive: Boolean(mainGoal.isMonthlyPlanActive),
                planMode: mainGoal.planMode || "DYNAMIC",
                planStartDate: mainGoal.planStartDate,
                targetDate: mainGoal.targetDate,
                manualMonthlyAmount: mainGoal.manualMonthlyAmount,
              });

              return (
                <Link href="/dashboard/savings" className="block h-full">
                  <div
                    className={`h-full p-7 rounded-[28px] shadow-[0_16px_38px_-14px_rgba(9,91,94,0.4)] relative overflow-hidden group hover:-translate-y-0.5 transition-all text-white ${
                      isCompleted
                        ? "bg-gradient-to-br from-amber-500 to-yellow-600"
                        : "fintrack-teal-hero"
                    }`}
                  >
                    <div className="relative z-10 flex flex-col h-full justify-between gap-6">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-white/75 text-[10px] font-extrabold uppercase tracking-widest mb-1">
                            Target Prioritas
                          </p>
                          <h3 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                            {mainGoal.name}
                            {isCompleted && <Sparkles className="w-5 h-5 text-[#CCF669] animate-pulse" />}
                          </h3>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
                          <Trophy className="w-5 h-5 text-[#CCF669]" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest block text-white/70">
                          Terkumpul Saat Ini
                        </span>
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-2xl font-black text-white tracking-tight">
                            {renderBalance(Number(mainGoal.balance))}
                          </span>
                          <span className="text-[11px] font-semibold text-white/70">
                            / {renderBalance(Number(mainGoal.targetAmount))}
                          </span>
                        </div>
                      </div>

                      <div className="mt-auto">
                        <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-widest mb-2 text-white/80">
                          <span>Progres</span>
                          <span className="text-[#CCF669]">{progress.toFixed(0)}%</span>
                        </div>
                        <div className="h-2.5 rounded-full overflow-hidden bg-white/18">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#CCF669] to-[#4FE3A4] transition-all duration-1000"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        {mainGoalPlan && (
                          <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-between gap-2 text-[10.5px] font-bold text-white/85">
                            <span className="truncate">
                              {mainGoalPlan.isNotStartedYet
                                ? <>Target: {renderBalance(mainGoalPlan.monthlyTarget)} / bln</>
                                : <>Bulan ini: {renderBalance(mainGoalPlan.savedThisMonth)} / {renderBalance(mainGoalPlan.monthlyTarget)}</>}
                            </span>
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-white/15 text-[#CCF669] font-extrabold text-[9.5px]">
                              {mainGoalPlan.isCompleted
                                ? "Tercapai ✓"
                                : mainGoalPlan.isNotStartedYet
                                  ? `Mulai ${mainGoalPlan.startLabel}`
                                  : mainGoalPlan.isMonthFulfilled
                                    ? "Terpenuhi ✓"
                                    : mainGoalPlan.isOverdue
                                      ? "Lewat Target"
                                      : <>Kurang {renderBalance(mainGoalPlan.shortfallThisMonth)}</>}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })()
          ) : (
            <div className="p-7 rounded-[28px] fintrack-teal-hero text-white shadow-[0_16px_38px_-14px_rgba(9,91,94,0.4)] relative overflow-hidden flex flex-col justify-between">
              <div className="relative z-10 flex flex-col h-full">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2.5 bg-white/15 rounded-2xl border border-white/20 backdrop-blur-md">
                    <Sparkles className="w-4 h-4 text-[#CCF669]" />
                  </div>
                  <h3 className="font-black text-lg text-white tracking-tight">Kesehatan Keuangan</h3>
                </div>
                <p className="text-white/80 text-xs leading-relaxed font-medium mb-6 flex-grow">
                  Porsi ideal tabungan adalah{" "}
                  <span className="text-[#CCF669] font-bold">20%</span> dari pemasukan. Pantau terus
                  stabilitas arus kas Anda.
                </p>
                <Link
                  href="/dashboard/expenses"
                  className="flex items-center justify-between group/btn bg-white text-[#0B6A6D] hover:bg-[#F2FAFA] transition-all text-[11px] font-black px-5 py-3 rounded-2xl shadow-md active:scale-95 uppercase tracking-wider mt-auto"
                >
                  <span>Catat Transaksi</span>
                  <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Log Aktivitas Keuangan */}
        <ScrollReveal>
          <GlassCard className="p-0 overflow-hidden flex flex-col">
            <div className="p-6 md:p-7 border-b border-[#E8F0F0] dark:border-[#1B3134] flex justify-between items-center bg-[#F8FBFB] dark:bg-[#132325]">
              <h3 className="font-black text-lg text-[#0F2324] dark:text-[#EAF3F3] tracking-tight flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center">
                  <List className="w-5 h-5" />
                </span>
                Aktivitas Keuangan
              </h3>
            </div>
            <div className="flex-1">
              <ActivityLogClient activities={filteredActivities} />
            </div>
          </GlassCard>
        </ScrollReveal>
      </div>

      {/* ==================== MOBILE LAYOUT (Deep Teal Geometric FinTech Concept) ==================== */}
      <div className="md:hidden animate-fade-in text-left">
        {/* 1. Full-Bleed Deep Teal Geometric Hero */}
        <section className="fintrack-teal-hero text-white overflow-hidden pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-10 px-4">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 fintrack-geo-pattern" />

          <div className="relative z-10 space-y-4">
            {/* Hero Top Bar: Avatar + Greeting on left; Frosted Circular Buttons on right */}
            <div className="flex items-center justify-between gap-3">
              <Link
                href="/dashboard/profile"
                className="flex items-center gap-2.5 min-w-0 active:opacity-85 transition-opacity"
              >
                <div className="w-9 h-9 rounded-full bg-white/20 ring-2 ring-white/35 flex items-center justify-center overflow-hidden shrink-0 text-xs font-black text-white">
                  {user?.image ? (
                    <img src={user.image} alt="Profile" className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <span>{user?.name ? user.name.charAt(0).toUpperCase() : "U"}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-extrabold text-white leading-tight truncate">
                    {user.name || "Pengguna"}
                  </p>
                  <p className="text-[10.5px] font-medium text-white/75 truncate mt-0.5">
                    {format(new Date(), "EEEE, dd MMM yyyy", { locale: id })}
                  </p>
                </div>
              </Link>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => openRemindersFromElement(e.currentTarget)}
                  aria-label="Pengingat Jatuh Tempo"
                  className={`relative w-9 h-9 rounded-full border border-white/25 backdrop-blur-md flex items-center justify-center text-white ft-press-sm cursor-pointer transition-all duration-200 ${
                    isRemindersOpen ? "bg-white/30 scale-90" : "bg-white/15"
                  }`}
                >
                  <Bell className="w-4 h-4" />
                  {bellBadgeCount > 0 && (
                    <span
                      className={`absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E5533D] text-white text-[9px] font-black flex items-center justify-center ring-2 ring-[#0B6A6D] ${
                        hasOverdueOrToday ? "animate-pulse" : ""
                      }`}
                    >
                      {bellBadgeCount}
                    </span>
                  )}
                </button>
                <Link
                  href="/dashboard/reports"
                  aria-label="Laporan & Analitik"
                  className="w-9 h-9 rounded-full bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-white active:scale-95 transition-transform"
                >
                  <BarChart3 className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Centered Hero Total Balance */}
            <div className="text-center pt-3.5 pb-1 px-0.5">
              <button
                type="button"
                onClick={() => setShowBalances(!showBalances)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/80 hover:text-white transition-colors"
              >
                <span>Total Aset Bersih</span>
                {showBalances ? (
                  <Eye className="w-3.5 h-3.5 text-white/85" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-white/85" />
                )}
              </button>

              <h2
                className={`mt-1 text-[28px] font-black tracking-tight leading-none tabular-nums ${
                  overallTotalAssets < 0 && showBalances ? "text-rose-200" : "text-white"
                }`}
              >
                <RollingNumber
                  value={Math.abs(overallTotalAssets)}
                  prefix={overallTotalAssets < 0 && showBalances ? "-Rp " : "Rp "}
                  masked={!showBalances}
                  maskText="•••••••"
                />
              </h2>

              {/* Centered Compact Pills: Liquid + Optional Debt */}
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                <div
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-[#CCF669]/45 backdrop-blur-md px-3 py-1 text-[10.5px] text-white"
                  title="Total Rekening + Tabungan"
                >
                  <Wallet className="w-3 h-3 text-[#CCF669] shrink-0" />
                  <span className="text-white/80 font-medium">Likuid</span>
                  <span className="font-extrabold tracking-tight tabular-nums">
                    <RollingNumber
                      value={liquidTotal}
                      masked={!showBalances}
                      maskText="•••••••"
                    />
                  </span>
                </div>

                {totalPayable > 0 && (
                  <Link
                    href="/dashboard/debts"
                    className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 border border-orange-300/40 backdrop-blur-md px-3 py-1 text-[10.5px] text-orange-100 ft-press-sm"
                  >
                    <HandCoins className="w-3 h-3 text-orange-200 shrink-0" />
                    <span className="font-medium">Hutang</span>
                    <span className="font-extrabold tracking-tight tabular-nums">
                      <RollingNumber
                        value={totalPayable}
                        masked={!showBalances}
                        maskText="•••••••"
                      />
                    </span>
                  </Link>
                )}
              </div>
            </div>

            {/* 1 Unified Compact Glass Strip (3 Columns with Hairline Dividers) */}
            <div className="rounded-[18px] bg-white/13 border border-white/20 backdrop-blur-md overflow-hidden shadow-[0_8px_24px_-12px_rgba(0,0,0,0.28)]">
              <div className="h-[3px] w-full bg-white/10 flex">
                {portfolioTiles.map(
                  (tile) =>
                    tile.barWidth > 0 && (
                      <div
                        key={tile.key}
                        style={{
                          width: `${tile.barWidth}%`,
                          backgroundColor: tile.barColor,
                        }}
                        className="h-full transition-all duration-500"
                      />
                    )
                )}
              </div>

              <div className="grid grid-cols-3 divide-x divide-white/15">
                {portfolioTiles.map((tile) => (
                  <Link
                    key={tile.key}
                    href={tile.href}
                    className="px-2.5 py-2.5 flex flex-col gap-0.5 active:bg-white/10 transition-colors min-w-0"
                  >
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white/80 truncate">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: tile.dotColor }}
                        />
                        {tile.label}
                      </span>
                      <span className="text-[9px] font-extrabold text-white/60 tabular-nums shrink-0">
                        {tile.pct}%
                      </span>
                    </div>
                    <p className="text-[11.5px] font-black text-white tracking-tight leading-tight truncate tabular-nums mt-0.5">
                      <RollingNumber
                        value={tile.amount}
                        prefix="Rp"
                        masked={!showBalances}
                        maskText="•••••••"
                      />
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Curved Light Sheet Overlapping the Hero */}
        <div className="-mt-5 relative z-20 rounded-t-[26px] bg-[#F8FCFC] dark:bg-[#091314] fintrack-geo-pattern-light px-4 pt-3.5 space-y-3">
          {/* Urgent H-1 / Today / Overdue Reminders Banner (Mobile) */}
          <UrgentRemindersBanner
            items={urgentReminders}
            onOpenAll={() => openRemindersFromElement(null)}
          />

          {/* Highlight Cashflow Card with Integrated Period Selector */}
          <div className="bg-white dark:bg-[#101E20] rounded-[22px] border border-[#E6EFEF] dark:border-[#1B3134] shadow-[0_6px_22px_-12px_rgba(11,106,109,0.1)] overflow-hidden">
            {/* Top Period Bar */}
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[#EEF5F5] dark:border-[#1B3134] bg-[#F8FBFB] dark:bg-[#132426]">
              <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5C7677] dark:text-[#86A4A5]">
                <Calendar className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                <span>Periode Arus Kas</span>
              </div>

              <div className="flex items-center gap-0.5 bg-[#EBF6F6] dark:bg-[#152D30] text-[#0B6A6D] dark:text-[#55E3A8] rounded-full px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => changePeriod(-1)}
                  aria-label="Bulan sebelumnya"
                  className="p-0.5 rounded-full hover:bg-white/60 dark:hover:bg-white/10 active:scale-90"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 text-[10.5px] font-extrabold whitespace-nowrap">
                  {format(currentDate, "MMM yyyy", { locale: id })}
                </span>
                <button
                  type="button"
                  onClick={() => changePeriod(1)}
                  aria-label="Bulan berikutnya"
                  className="p-0.5 rounded-full hover:bg-white/60 dark:hover:bg-white/10 active:scale-90"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Cashflow Status Row -> Link to Reports */}
            <Link
              href="/dashboard/reports"
              className={`flex items-center gap-2.5 px-3.5 py-2.5 transition-colors border-b border-[#EEF5F5] dark:border-[#1B3134] ${
                isSurplus
                  ? "bg-[#F4FAFA] dark:bg-[#122628] active:bg-[#E9F5F5]"
                  : "bg-rose-50/70 dark:bg-rose-950/25 active:bg-rose-100/70"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                  isSurplus
                    ? "bg-gradient-to-br from-[#0B6A6D] to-[#128684] text-white"
                    : "bg-gradient-to-br from-rose-500 to-rose-600 text-white"
                }`}
              >
                {isSurplus ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-black text-[#0F2324] dark:text-[#EAF3F3] leading-tight truncate">
                  {isSurplus ? "Arus Kas Surplus" : "Arus Kas Defisit"}
                </p>
                <p
                  className={`text-[13px] font-black tabular-nums leading-tight mt-0.5 ${
                    isSurplus
                      ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  <RollingNumber
                    value={Math.abs(stats.net)}
                    prefix={showBalances ? (isSurplus ? "+Rp " : "-Rp ") : "Rp "}
                    masked={!showBalances}
                    maskText="•••••••"
                  />
                </p>
              </div>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] px-2 py-0.5 text-[9.5px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] shrink-0">
                Laporan
                <ChevronRight className="w-3 h-3" />
              </span>
            </Link>

            {/* Pemasukan & Pengeluaran Split Cards */}
            <div className="p-2.5 grid grid-cols-2 gap-2">
              <Link
                href="/dashboard/income"
                className="rounded-[14px] bg-[#F4FAFA] dark:bg-[#122628] border border-[#DCEAEA] dark:border-[#1E3B3E] p-2.5 active:scale-[0.98] transition-all flex flex-col justify-between min-w-0"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9.5px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider truncate">
                      Pemasukan
                    </span>
                    <div className="w-5 h-5 rounded-md bg-[#E4F4F3] dark:bg-[#163638] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                      <TrendingUp className="w-3 h-3" />
                    </div>
                  </div>
                  <h3 className="text-[14px] font-black text-[#0B6A6D] dark:text-[#55E3A8] tracking-tight tabular-nums mt-1.5 leading-none">
                    <RollingNumber
                      value={stats.income}
                      masked={!showBalances}
                      maskText="•••••••"
                    />
                  </h3>
                </div>
                {members?.length > 0 && (
                  <div className="mt-1.5 pt-1.5 border-t border-[#DCEAEA]/80 dark:border-[#1E3B3E] space-y-0.5">
                    {members.map((m) => (
                      <div key={m.id} className="flex justify-between items-center text-[9.5px] gap-1">
                        <span className="font-semibold text-[#6B8586] dark:text-[#7E9C9D] truncate">
                          {m.name}
                        </span>
                        <span className="font-extrabold text-[#0F2324] dark:text-[#D9ECEC] shrink-0 tabular-nums">
                          {renderBalance(stats.incomeByMember[m.id] || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Link>

              <Link
                href="/dashboard/expenses"
                className="rounded-[14px] bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/40 p-2.5 active:scale-[0.98] transition-all flex flex-col justify-between min-w-0"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9.5px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider truncate">
                      Pengeluaran
                    </span>
                    <div className="w-5 h-5 rounded-md bg-rose-100/80 dark:bg-rose-950/50 text-rose-500 dark:text-rose-400 flex items-center justify-center shrink-0">
                      <TrendingDown className="w-3 h-3" />
                    </div>
                  </div>
                  <h3 className="text-[14px] font-black text-rose-600 dark:text-rose-400 tracking-tight tabular-nums mt-1.5 leading-none">
                    <RollingNumber
                      value={stats.expense}
                      masked={!showBalances}
                      maskText="•••••••"
                    />
                  </h3>
                </div>
                {members?.length > 0 && (
                  <div className="mt-1.5 pt-1.5 border-t border-rose-200/60 dark:border-rose-900/40 space-y-0.5">
                    {members.map((m) => (
                      <div key={m.id} className="flex justify-between items-center text-[9.5px] gap-1">
                        <span className="font-semibold text-[#6B8586] dark:text-[#7E9C9D] truncate">
                          {m.name}
                        </span>
                        <span className="font-extrabold text-[#0F2324] dark:text-[#D9ECEC] shrink-0 tabular-nums">
                          {renderBalance(stats.expenseByMember[m.id] || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Link>
            </div>
          </div>

          {/* Menu Keuangan — Slim 4-Column Service Grid (Top 4 by default + expandable "Lainnya") */}
          <div className="bg-white dark:bg-[#101E20] rounded-[22px] p-3.5 border border-[#E6EFEF] dark:border-[#1B3134] shadow-[0_8px_28px_-12px_rgba(11,106,109,0.08)]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-[15px] font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight">
                Menu Keuangan
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsMenuModalOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#4D6869] dark:text-[#9BB5B6] bg-[#F2F7F7] dark:bg-[#152628] hover:bg-[#E4EFEF] dark:hover:bg-[#1B3336] border border-[#E5EFEF] dark:border-[#1E3639] px-2.5 py-1 rounded-full active:scale-95 transition-all cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>Atur</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllMenus(!showAllMenus)}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] bg-[#EBF6F6] dark:bg-[#152D30] hover:bg-[#DCF0F0] dark:hover:bg-[#1B3A3E] px-2.5 py-1 rounded-full active:scale-95 transition-all cursor-pointer"
                >
                  <span>{showAllMenus ? "Ringkas" : "Lainnya"}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showAllMenus ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Primary Top-4 Menu Row (Stagger + Tactile Press) */}
            <div className="grid grid-cols-4 gap-y-3 gap-x-2">
              {orderedServiceTiles.slice(0, 4).map((tile, idx) => {
                const Icon = tile.icon;
                return (
                  <Link
                    key={tile.href}
                    href={tile.href}
                    style={{ "--stagger-i": idx } as React.CSSProperties}
                    className="ft-stagger-item ft-press-sm group flex flex-col items-center text-center gap-1.5"
                  >
                    <div className="relative w-12 h-12 rounded-[16px] bg-[#F2F7F7] dark:bg-[#152628] group-hover:bg-[#E4F2F2] dark:group-hover:bg-[#1B3336] border border-[#E5EFEF] dark:border-[#1E3639] flex items-center justify-center transition-colors">
                      <Icon className="w-[21px] h-[21px] text-[#0B6A6D] dark:text-[#55E3A8]" />
                      {tile.count !== undefined && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E5533D] text-white text-[9px] font-black flex items-center justify-center shadow-xs ring-2 ring-white dark:ring-[#101E20]">
                          {tile.count}
                        </span>
                      )}
                      {tile.ribbon && (
                        <span className="absolute -top-1.5 -right-2 rounded-full bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#F59E0B] px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider text-white shadow-xs ring-2 ring-white dark:ring-[#101E20]">
                          {tile.ribbon}
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] font-bold text-[#1B3334] dark:text-[#D5E9E9] leading-tight truncate max-w-full">
                      {tile.label}
                    </span>
                  </Link>
                );
              })}
            </div>

            {/* Smooth Layout Animation (CSS Grid Row 0fr -> 1fr) for "Menu Lainnya" */}
            {orderedServiceTiles.length > 4 && (
              <div className="ft-collapse" data-open={showAllMenus}>
                <div className="ft-collapse-inner">
                  <div className="grid grid-cols-4 gap-y-3 gap-x-2 pt-3">
                    {orderedServiceTiles.slice(4).map((tile) => {
                      const Icon = tile.icon;
                      return (
                        <Link
                          key={tile.href}
                          href={tile.href}
                          tabIndex={showAllMenus ? 0 : -1}
                          className="ft-press-sm group flex flex-col items-center text-center gap-1.5"
                        >
                          <div className="relative w-12 h-12 rounded-[16px] bg-[#F2F7F7] dark:bg-[#152628] group-hover:bg-[#E4F2F2] dark:group-hover:bg-[#1B3336] border border-[#E5EFEF] dark:border-[#1E3639] flex items-center justify-center transition-colors">
                            <Icon className="w-[21px] h-[21px] text-[#0B6A6D] dark:text-[#55E3A8]" />
                            {tile.count !== undefined && (
                              <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E5533D] text-white text-[9px] font-black flex items-center justify-center shadow-xs ring-2 ring-white dark:ring-[#101E20]">
                                {tile.count}
                              </span>
                            )}
                            {tile.ribbon && (
                              <span className="absolute -top-1.5 -right-2 rounded-full bg-gradient-to-r from-[#B45309] via-[#D97706] to-[#F59E0B] px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider text-white shadow-xs ring-2 ring-white dark:ring-[#101E20]">
                                {tile.ribbon}
                              </span>
                            )}
                          </div>
                          <span className="text-[10.5px] font-bold text-[#1B3334] dark:text-[#D5E9E9] leading-tight truncate max-w-full">
                            {tile.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Progress Target Tabungan (Mobile) — Scroll Reveal */}
          {mainGoal && (
            <ScrollReveal>
              <Link href="/dashboard/savings" className="block ft-press">
                <div
                  className={`p-5 rounded-[24px] relative overflow-hidden text-white shadow-[0_12px_30px_-12px_rgba(9,91,94,0.45)] ${
                    Number(mainGoal.balance) >= Number(mainGoal.targetAmount)
                      ? "bg-gradient-to-br from-amber-500 to-yellow-600"
                      : "fintrack-teal-hero"
                  }`}
                >
                  <div className="relative z-10">
                    <div className="flex justify-between items-start mb-3.5">
                      <div>
                        <p className="text-[9.5px] font-extrabold uppercase tracking-widest mb-0.5 text-white/75">
                          Target Prioritas
                        </p>
                        <h3 className="text-sm font-black text-white">{mainGoal.name}</h3>
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                        <Trophy className="w-4 h-4 text-[#CCF669]" />
                      </div>
                    </div>

                    <div className="h-2 rounded-full overflow-hidden bg-white/20">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#CCF669] to-[#4FE3A4] transition-all duration-700"
                        style={{
                          width: `${Math.min(
                            (Number(mainGoal.balance) / Number(mainGoal.targetAmount)) * 100,
                            100
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="mt-2 flex justify-between text-[10px] font-bold text-white/85">
                      <span>{renderBalance(Number(mainGoal.balance))}</span>
                      <span className="text-[#CCF669] font-extrabold">
                        {Math.min(
                          (Number(mainGoal.balance) / Number(mainGoal.targetAmount)) * 100,
                          100
                        ).toFixed(0)}
                        %
                      </span>
                    </div>
                    {(() => {
                      const mobilePlan = computeGoalMonthlyPlan({
                        targetAmount: Number(mainGoal.targetAmount),
                        currentBalance: Number(mainGoal.balance),
                        savedThisMonth: Number(mainGoal.savedThisMonth || 0),
                        isMonthlyPlanActive: Boolean(mainGoal.isMonthlyPlanActive),
                        planMode: mainGoal.planMode || "DYNAMIC",
                        planStartDate: mainGoal.planStartDate,
                        targetDate: mainGoal.targetDate,
                        manualMonthlyAmount: mainGoal.manualMonthlyAmount,
                      });
                      if (!mobilePlan) return null;
                      return (
                        <div className="mt-2.5 pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-[10px] font-bold text-white/85">
                          <span className="truncate">
                            {mobilePlan.isNotStartedYet
                              ? <>Target: {renderBalance(mobilePlan.monthlyTarget)} / bln</>
                              : <>Bulan ini: {renderBalance(mobilePlan.savedThisMonth)} / {renderBalance(mobilePlan.monthlyTarget)}</>}
                          </span>
                          <span className="shrink-0 px-2 py-0.5 rounded-full bg-white/15 text-[#CCF669] font-extrabold text-[9px]">
                            {mobilePlan.isCompleted
                              ? "Tercapai ✓"
                              : mobilePlan.isNotStartedYet
                                ? `Mulai ${mobilePlan.startLabel}`
                                : mobilePlan.isMonthFulfilled
                                  ? "Terpenuhi ✓"
                                  : mobilePlan.isOverdue
                                    ? "Lewat Target"
                                    : <>Kurang {renderBalance(mobilePlan.shortfallThisMonth)}</>}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </Link>
            </ScrollReveal>
          )}

          {/* Riwayat Terakhir — Scroll Reveal + Smooth Layout Collapse */}
          <ScrollReveal>
            <div className="bg-white dark:bg-[#101E20] rounded-[26px] p-4 border border-[#E6EFEF] dark:border-[#1B3134] shadow-[0_8px_28px_-12px_rgba(11,106,109,0.08)]">
              <div className="flex justify-between items-center">
                <button
                  onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
                  className="flex items-center gap-2 text-[#0F2324] dark:text-[#EAF3F3] select-none active:opacity-80 transition-opacity cursor-pointer"
                >
                  <h3 className="font-black text-sm tracking-tight">Riwayat Terakhir</h3>
                  <ChevronDown
                    className={`w-4 h-4 text-[#6B8586] transition-transform duration-[240ms] [transition-timing-function:var(--ft-ease-standard)] ${
                      isHistoryExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <Link
                  href="/dashboard/expenses"
                  className="text-[10.5px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] bg-[#EBF6F6] dark:bg-[#152D30] px-3 py-1 rounded-full ft-press-sm"
                >
                  Lihat Semua
                </Link>
              </div>

              <div className="ft-collapse" data-open={isHistoryExpanded}>
                <div className="ft-collapse-inner">
                  <div className="space-y-3.5 pt-4">
                    {filteredActivities.slice(0, 5).map((act, i) => (
                      <div key={i} className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                              act.type === "INCOME"
                                ? "bg-[#E9F7F5] text-[#0B6A6D] dark:bg-[#132E30] dark:text-[#55E3A8]"
                                : "bg-rose-50 text-rose-500 dark:bg-rose-950/40 dark:text-rose-400"
                            }`}
                          >
                            {act.type === "INCOME" ? (
                              <TrendingUp className="w-4 h-4" />
                            ) : (
                              <TrendingDown className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-0.5 min-w-0">
                              <p className="text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] leading-tight truncate flex-1">
                                {act.description}
                              </p>
                              {act.memberName && (
                                <span className={`${getMemberTagClass(act.memberName)} shrink-0`}>
                                  {act.memberName}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-[#7A9495] font-medium truncate">
                              {format(new Date(act.date), "dd MMM", { locale: id })} •{" "}
                              {act.categoryName || (act.type === "SAVING" ? "Tabungan" : "Umum")}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-black whitespace-nowrap shrink-0 ${
                            act.type === "INCOME"
                              ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                              : "text-[#0F2324] dark:text-[#EAF3F3]"
                          }`}
                        >
                          {act.type === "INCOME" ? "+" : "-"}Rp{" "}
                          {Number(act.amount).toLocaleString("id-ID")}
                        </span>
                      </div>
                    ))}
                    {filteredActivities.length === 0 && (
                      <div className="text-center py-6 text-[#7A9495] text-xs font-bold">
                        Belum ada transaksi
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>

      <MenuOrderModal
        isOpen={isMenuModalOpen}
        onClose={() => setIsMenuModalOpen(false)}
        tiles={serviceTiles}
        currentOrder={menuOrder}
        defaultOrder={DEFAULT_MENU_ORDER}
        onSaved={(newOrder) => setMenuOrder(normalizeMenuOrder(newOrder))}
      />

      <DueRemindersModal
        isOpen={isRemindersOpen}
        onClose={() => setIsRemindersOpen(false)}
        reminders={dueReminders}
        budgetAlerts={budgetAlerts}
        originRect={remindersOriginRect}
      />
    </>
  );
}
