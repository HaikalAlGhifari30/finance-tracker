"use client";

import { useState, useTransition } from "react";
import { getMemberTagClass } from "@/lib/memberColors";
import { GlassCard } from "@/components/ui/GlassCard";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { 
  Plus, Target, TrendingUp, History, CreditCard, ChevronRight, Trophy, Star, 
  Wallet, Edit2, ArrowUpCircle, ArrowDownCircle, ArrowRightLeft, 
  ChevronLeft, Calendar, Filter, Eye, EyeOff 
} from "lucide-react";
import GoalModal from "./GoalModal";
import SavingsActionModal from "./SavingsActionModal";
import { Pagination } from "@/components/ui/Pagination";
import { useMemo, useEffect } from "react";
import { setMainGoal } from "@/app/actions/goals";
import { toast } from "sonner";
import GoalActionMenu from "./GoalActionMenu";
import { isSameMonth, isSameYear, parseISO } from "date-fns";
import RollingNumber from "@/components/motion/RollingNumber";
import { computeGoalMonthlyPlan } from "@/lib/goal-plan";
import SavingsAnalyticsCard from "./SavingsAnalyticsCard";

export default function SavingsClientPage({ totalSavingsPool, unallocatedSavings, goals, history, accounts, members }: { totalSavingsPool: number, unallocatedSavings: number, goals: any[], history: any[], accounts: any[], members: any[] }) {
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [actionModalMode, setActionModalMode] = useState<"SAVING" | "WITHDRAWAL" | "ALLOCATE">("SAVING");
  const [selectedGoal, setSelectedGoal] = useState<any>(null);
  const [prefillSaving, setPrefillSaving] = useState<{ goalId: string; amount: number; description: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [viewMode, setViewMode] = useState<"monthly" | "yearly">("monthly");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showBalances, setShowBalances] = useState(false);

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

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filteredHistory = useMemo(() => {
    return history.filter(item => {
      const itemDate = typeof item.date === 'string' ? parseISO(item.date) : new Date(item.date);
      if (viewMode === "monthly") {
        return isSameMonth(itemDate, currentDate) && isSameYear(itemDate, currentDate);
      } else {
        return isSameYear(itemDate, currentDate);
      }
    });
  }, [history, viewMode, currentDate]);

  const periodStats = useMemo(() => {
    let totalActivity = 0;
    let unallocatedActivity = 0;

    filteredHistory.forEach(t => {
      const amount = Number(t.amount);
      if (t.type === 'SAVING') {
        totalActivity += amount;
        if (!t.goalId) unallocatedActivity += amount;
      } else if (t.type === 'WITHDRAWAL') {
        totalActivity -= amount;
        if (!t.goalId) unallocatedActivity -= amount;
      } else if (t.type === 'EXPENSE' && !t.accountId) {
        totalActivity -= amount;
        if (!t.goalId) unallocatedActivity -= amount;
      }
    });

    return { totalActivity, unallocatedActivity };
  }, [filteredHistory]);

  const paginatedHistory = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredHistory.slice(start, start + pageSize);
  }, [filteredHistory, currentPage, pageSize]);

  return (
    <div className="space-y-6 md:space-y-10 animate-fade-in text-left pb-10">
      {/* Header Breadcrumb (Desktop) */}
      <div className="hidden md:block pb-3 border-b border-[#E4EFEF] dark:border-[#1B3134]">
        <div className="text-left">
          <h2 className="text-2xl md:text-3xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight leading-tight">Tabungan & Goals</h2>
          <p className="text-xs md:text-sm font-medium text-[#6B8586] dark:text-[#86A4A5] mt-1">Satu saldo untuk berbagai tujuan masa depan Anda.</p>
        </div>
      </div>

      {/* 1. Summary Card FIRST — Clean Smooth Deep Teal with Integrated Actions */}
      <div className="p-5 md:p-6 rounded-[24px] bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-white/75 text-[10px] font-bold uppercase tracking-[0.15em]">Total Tabungan</p>
              <button 
                onClick={() => setShowBalances(!showBalances)} 
                className="p-1 bg-white/14 hover:bg-white/24 rounded-full transition-all cursor-pointer flex items-center justify-center active:scale-95 border border-white/15"
                title={showBalances ? "Sembunyikan Saldo" : "Tampilkan Saldo"}
              >
                {showBalances ? <Eye className="w-3 h-3 text-white" /> : <EyeOff className="w-3 h-3 text-white" />}
              </button>
            </div>
            <h3 className="text-2xl md:text-3xl font-black tracking-tight mt-1 tabular-nums leading-none">
              <RollingNumber
                value={totalSavingsPool}
                masked={!showBalances}
                maskText="•••••••"
              />
            </h3>
          </div>
          <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border shrink-0 ${periodStats.totalActivity >= 0 ? 'bg-white/14 border-white/20 text-[#CCF669]' : 'bg-rose-400/25 border-rose-300/35 text-rose-100'}`}>
            {periodStats.totalActivity >= 0 ? '+' : ''}{renderBalance(periodStats.totalActivity)}
          </span>
        </div>

        {/* Integrated 3-Action Bar Inside Card */}
        <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-3 sm:flex sm:items-center gap-2">
          <button 
            onClick={() => { setPrefillSaving(null); setActionModalMode("SAVING"); setIsActionModalOpen(true); }}
            className="bg-white hover:bg-[#F2FAFA] text-[#0B6A6D] px-3 sm:px-5 py-2.5 rounded-2xl text-[11px] sm:text-xs font-black shadow-sm transition-all flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Nabung</span>
          </button>
          <button 
            onClick={() => { setPrefillSaving(null); setActionModalMode("WITHDRAWAL"); setIsActionModalOpen(true); }}
            className="bg-white/14 hover:bg-white/22 text-white border border-white/20 px-3 sm:px-5 py-2.5 rounded-2xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <ArrowDownCircle className="w-3.5 h-3.5 text-[#CCF669] shrink-0" />
            <span>Tarik</span>
          </button>
          <button 
            onClick={() => setIsGoalModalOpen(true)}
            className="bg-white/14 hover:bg-white/22 text-white border border-white/20 px-3 sm:px-5 py-2.5 rounded-2xl text-[11px] sm:text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap cursor-pointer"
            title="Buat Goal Baru"
          >
            <Plus className="w-3.5 h-3.5 text-[#CCF669] stroke-[2.5] shrink-0" />
            <span>Goal Baru</span>
          </button>
        </div>
      </div>

      {/* 2. Compact Period Filter Bar BELOW Card */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 bg-white dark:bg-[#101E20] p-1 rounded-[18px] border border-[#E4EFEF] dark:border-[#1B3134] shadow-xs flex-1 sm:flex-none justify-between">
          <button onClick={() => changePeriod(-1)} className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer"><ChevronLeft className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" /></button>
          <div className="px-2 sm:px-3 text-center flex items-center justify-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#0E787B] dark:text-[#55E3A8]" />
            <span className="font-extrabold text-[11px] sm:text-xs text-[#0F2324] dark:text-[#EAF3F3] tracking-tight uppercase whitespace-nowrap">
              {format(currentDate, "MMMM yyyy", { locale: id })}
            </span>
          </div>
          <button onClick={() => changePeriod(1)} className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer"><ChevronRight className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" /></button>
        </div>

        <span className="px-3 py-1.5 rounded-full bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] text-[10.5px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] shrink-0">
          {goals.length} Goals
        </span>
      </div>

      {/* 3. Goals List */}
      <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 px-1">
                <h3 className="font-black text-base md:text-lg text-[#0F2324] dark:text-[#EAF3F3] flex items-center gap-2">
                    <div className="p-1.5 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30]">
                      <Target className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    </div>
                    Tujuan Tabungan
                </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 md:gap-4">
                {/* Tabungan Umum Card */}
                <GlassCard className="p-5 md:p-6 border-dashed border-2 border-[#BFE0E0] dark:border-[#24474B] hover:border-[#0B6A6D]/60 dark:hover:border-[#55E3A8]/50 transition-all group relative overflow-hidden bg-[#F7FBFB] dark:bg-[#101E20]">
                    <div className="flex justify-between items-start mb-4">
                        <div className="space-y-0.5">
                            <h4 className="font-black text-base md:text-lg text-[#0F2324] dark:text-[#EAF3F3] group-hover:text-[#0B6A6D] dark:group-hover:text-[#55E3A8] transition-colors">Tabungan Umum</h4>
                            <p className="text-[10px] font-bold text-[#7A9596] uppercase tracking-wider">Total Seluruh Dana Tabungan</p>
                        </div>
                        <div className="p-2.5 rounded-2xl bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8]">
                            <Wallet className="w-4 h-4 md:w-5 md:h-5" />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="flex justify-between items-end">
                            <div className="space-y-1">
                                <span className="text-[10px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider block">Total Tersedia</span>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xl md:text-2xl font-black text-[#0B6A6D] dark:text-[#55E3A8] tracking-tight tabular-nums">{renderBalance(totalSavingsPool)}</span>
                                    <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${periodStats.totalActivity >= 0 ? 'bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8]' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'}`}>
                                        {periodStats.totalActivity >= 0 ? '+' : ''} {renderBalance(periodStats.totalActivity, "")}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Allocations breakdown */}
                        <div className="pt-3 border-t border-[#E4EFEF] dark:border-[#1B3134]">
                          {goals.filter(g => Number(g.balance || 0) > 0).length > 0 ? (
                            <div className="space-y-2">
                              <span className="text-[9px] font-extrabold text-[#7A9596] uppercase tracking-wider block">Pembagian Alokasi:</span>
                              <div className="flex flex-wrap gap-1.5">
                                {goals.filter(g => Number(g.balance || 0) > 0).map(g => (
                                  <div key={g.id} className="text-[10px] font-bold bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] px-2.5 py-1 rounded-lg">
                                    {g.name}: {renderBalance(Number(g.balance))}
                                  </div>
                                ))}
                                {unallocatedSavings > 0 && (
                                  <div className="text-[10px] font-bold bg-[#EEF5F5] dark:bg-[#182B2D] text-[#5C7677] dark:text-[#86A4A5] px-2.5 py-1 rounded-lg">
                                    Belum Dialokasikan: {renderBalance(unallocatedSavings)}
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <p className="text-[10px] text-[#7A9596] italic">Belum ada dana yang dialokasikan ke goal spesifik.</p>
                          )}
                        </div>

                        <div className="p-3 bg-white dark:bg-[#0D1A1C] rounded-2xl border border-[#E4EFEF] dark:border-[#1B3134] flex items-center justify-between gap-3">
                            <p className="text-[10px] font-semibold text-[#6B8586] dark:text-[#86A4A5] leading-tight">
                                Alokasikan dana ke goal tertentu kapan saja.
                            </p>
                            <button 
                                onClick={() => {
                                    setActionModalMode("ALLOCATE");
                                    setIsActionModalOpen(true);
                                }}
                                className="px-3.5 py-2 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-all shrink-0 active:scale-95 cursor-pointer"
                            >
                                Alokasi
                            </button>
                        </div>
                    </div>
                </GlassCard>

                {goals.map((goal, goalIdx) => {
                    const goalBalance = Number(goal.balance || 0);
                    const targetAmount = Number(goal.targetAmount);
                    const progress = Math.min((goalBalance / targetAmount) * 100, 100);
                    const actualProgress = (goalBalance / targetAmount) * 100;
                    const isMain = goal.isMain;
                    const monthlyPlan = computeGoalMonthlyPlan({
                        targetAmount,
                        currentBalance: goalBalance,
                        savedThisMonth: Number(goal.savedThisMonth || 0),
                        isMonthlyPlanActive: Boolean(goal.isMonthlyPlanActive),
                        planMode: goal.planMode || "DYNAMIC",
                        planStartDate: goal.planStartDate,
                        targetDate: goal.targetDate,
                        manualMonthlyAmount: goal.manualMonthlyAmount,
                    });
                    
                    return (
                        <GlassCard
                          key={goal.id}
                          style={{ "--stagger-i": goalIdx + 1 } as React.CSSProperties}
                          className={`ft-stagger-item p-5 md:p-6 hover:border-[#0E787B]/50 transition-all group relative overflow-hidden ${isMain ? 'border-[#0B6A6D] dark:border-[#55E3A8] ring-2 ring-[#0B6A6D]/15 dark:ring-[#55E3A8]/15' : ''}`}
                        >
                            {isMain && (
                                <div className="absolute top-0 right-0">
                                    <div className="bg-[#0B6A6D] text-[#CCF669] text-[8px] font-black uppercase tracking-widest px-2.5 py-1 rounded-bl-xl flex items-center gap-1">
                                        <Star className="w-2.5 h-2.5 fill-[#CCF669]" />
                                        Utama
                                    </div>
                                </div>
                            )}
                            <div className="flex justify-between items-start mb-4 gap-3">
                                <div className="space-y-0.5 min-w-0 flex-1 text-left">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h4 className="font-black text-base md:text-lg text-[#0F2324] dark:text-[#EAF3F3] group-hover:text-[#0B6A6D] dark:group-hover:text-[#55E3A8] transition-colors leading-snug">{goal.name}</h4>
                                        <button 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                startTransition(async () => {
                                                    const res = await setMainGoal(isMain ? null : goal.id);
                                                    if (res.error) toast.error(res.error);
                                                    else toast.success(isMain ? "Berhasil menghapus goals utama" : `"${goal.name}" dipilih sebagai goals utama!`);
                                                });
                                            }}
                                            className={`p-1.5 rounded-xl transition-all shrink-0 cursor-pointer ${isMain ? 'text-amber-500 bg-amber-50 dark:bg-amber-900/25' : 'text-[#A0B8B9] hover:text-amber-500 hover:bg-[#F3F8F8] dark:hover:bg-[#172B2D]'}`}
                                            title={isMain ? "Hapus dari Utama" : "Set sebagai Utama"}
                                        >
                                            <Star className={`w-3.5 h-3.5 ${isMain ? 'fill-amber-500' : ''}`} />
                                        </button>
                                    </div>
                                    <p className="text-[10px] font-bold text-[#7A9596] uppercase tracking-wider">Target: Rp {targetAmount.toLocaleString("id-ID")}</p>
                                </div>
                                <div className="flex gap-1.5 shrink-0">
                                    <div className={`p-2 rounded-2xl transition-all ${progress >= 100 ? 'bg-[#0B6A6D] text-[#CCF669]' : 'bg-[#EEF6F6] dark:bg-[#152B2D] text-[#0B6A6D] dark:text-[#55E3A8]'}`}>
                                        <Trophy className="w-4 h-4" />
                                    </div>
                                    <GoalActionMenu 
                                        goal={goal} 
                                        onEdit={(g) => {
                                            setSelectedGoal(g);
                                            setIsGoalModalOpen(true);
                                        }} 
                                    />
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-0.5 text-left">
                                    <span className="text-[10px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider block">Terkumpul</span>
                                    <div className="flex flex-wrap items-baseline gap-1.5">
                                        <span className="text-xl md:text-2xl font-black text-[#0B6A6D] dark:text-[#55E3A8] tracking-tight tabular-nums">{renderBalance(goalBalance)}</span>
                                        <span className="text-[10px] font-bold text-[#7A9596]">/ Rp {targetAmount.toLocaleString("id-ID")}</span>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex justify-between items-end">
                                        <span className="text-[10px] font-extrabold text-[#7A9596] uppercase tracking-wider">Pencapaian</span>
                                        <span className="text-xs font-black text-[#0B6A6D] dark:text-[#55E3A8] tabular-nums">{actualProgress.toFixed(1)}%</span>
                                    </div>
                                    <div className="h-2.5 bg-[#EAF2F2] dark:bg-[#16292B] rounded-full overflow-hidden p-0.5">
                                        <div 
                                            className="h-full bg-gradient-to-r from-[#0B6A6D] to-[#2BB59D] dark:from-[#169C98] dark:to-[#55E3A8] rounded-full transition-all duration-1000 ease-out"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                </div>

                                {monthlyPlan && (() => {
                                    const suggestedAmount = monthlyPlan.isNotStartedYet
                                        ? monthlyPlan.monthlyTarget
                                        : monthlyPlan.shortfallThisMonth;

                                    return (
                                        <div className="p-3 rounded-2xl bg-[#F4F9F9] dark:bg-[#0D1A1C] border border-[#DCEAEA] dark:border-[#1B3134] space-y-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-[10px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                                                    {monthlyPlan.isNotStartedYet ? "Patokan Nabung" : "Patokan Bulan Ini"} ({monthlyPlan.mode === "DYNAMIC" ? "Dinamis" : "Tetap"})
                                                </span>
                                                <span
                                                    className={`text-[9.5px] font-black px-2 py-0.5 rounded-full ${
                                                        monthlyPlan.isCompleted
                                                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                                            : monthlyPlan.isNotStartedYet
                                                              ? "bg-[#E9F7F5] text-[#0B6A6D] dark:bg-[#143032] dark:text-[#55E3A8]"
                                                              : monthlyPlan.isMonthFulfilled
                                                                ? "bg-[#E9F7F5] text-[#0B6A6D] dark:bg-[#143032] dark:text-[#55E3A8]"
                                                                : monthlyPlan.isOverdue
                                                                  ? "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
                                                                  : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                                                    }`}
                                                >
                                                    {monthlyPlan.isCompleted
                                                        ? "Target Tercapai ✓"
                                                        : monthlyPlan.isNotStartedYet
                                                          ? `Mulai ${monthlyPlan.startLabel}`
                                                          : monthlyPlan.isMonthFulfilled
                                                            ? "Terpenuhi ✓"
                                                            : monthlyPlan.isOverdue
                                                              ? "Lewat Target"
                                                              : <>Kurang {renderBalance(monthlyPlan.shortfallThisMonth)}</>}
                                                </span>
                                            </div>
                                            <div className="flex items-baseline justify-between gap-2 text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                                                {monthlyPlan.isNotStartedYet ? (
                                                    <span>
                                                        {renderBalance(monthlyPlan.monthlyTarget)}{" "}
                                                        <span className="text-[10px] font-bold text-[#7A9596]">/ bln</span>
                                                    </span>
                                                ) : (
                                                    <span>
                                                        {renderBalance(monthlyPlan.savedThisMonth)}{" "}
                                                        <span className="text-[10px] font-bold text-[#7A9596]">
                                                            / {renderBalance(monthlyPlan.monthlyTarget)}
                                                        </span>
                                                    </span>
                                                )}
                                                {monthlyPlan.estimatedMonths !== null && !monthlyPlan.isCompleted && (
                                                    <span className="text-[10px] font-bold text-[#6B8586] dark:text-[#86A4A5]">
                                                        {monthlyPlan.mode === "DYNAMIC"
                                                            ? `Sisa ${monthlyPlan.estimatedMonths} bln`
                                                            : `±${monthlyPlan.estimatedMonths} bln`}
                                                    </span>
                                                )}
                                            </div>
                                            {!monthlyPlan.isCompleted && suggestedAmount > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setPrefillSaving({
                                                            goalId: goal.id,
                                                            amount: suggestedAmount,
                                                            description: `Setoran patokan ${goal.name}`,
                                                        });
                                                        setActionModalMode("SAVING");
                                                        setIsActionModalOpen(true);
                                                    }}
                                                    className="w-full py-2 px-3 rounded-xl bg-[#0B6A6D] hover:bg-[#095557] dark:bg-[#169C98] dark:hover:bg-[#138784] text-white text-[10.5px] font-black tracking-wide transition-all flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer"
                                                >
                                                    <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                                                    <span>Nabung Rp {suggestedAmount.toLocaleString("id-ID")}</span>
                                                </button>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </GlassCard>
                    );
                })}

                {goals.length === 0 && (
                    <div className="flex flex-col items-center justify-center p-8 md:p-10 border-2 border-dashed border-[#D3E5E5] dark:border-[#1F373A] rounded-[24px] bg-[#F7FAFA] dark:bg-[#0D1A1C]">
                        <Target className="w-7 h-7 text-[#9BB4B5] mb-3" />
                        <p className="text-xs font-extrabold text-[#7A9596] uppercase tracking-wider">Belum ada Goal Spesifik</p>
                    </div>
                )}
            </div>
      </div>

      {/* Savings Rotation & Movement Analytics */}
      <SavingsAnalyticsCard history={history} showBalances={showBalances} />

      {/* Transaction History */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 px-1">
          <h3 className="font-black text-lg md:text-xl text-[#0F2324] dark:text-[#EAF3F3] flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30]">
                <History className="w-4 h-4 md:w-5 md:h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
              </div>
              Riwayat Tabungan
          </h3>
        </div>
        <GlassCard className="p-0 overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] shadow-sm">
            {history.length === 0 ? (
                <div className="p-10 md:p-16 text-center">
                    <p className="text-xs md:text-sm text-[#7A9596] font-bold italic">Belum ada riwayat setoran tabungan.</p>
                </div>
            ) : (
                <>
                    <div className="overflow-x-auto no-scrollbar">
                    <table className="w-full text-left border-collapse min-w-[700px] md:min-w-full">
                        <thead>
                            <tr className="bg-[#F6FAFA] dark:bg-[#0D1A1C]">
                                <th className="px-4 md:px-6 py-4 text-[10px] md:text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134] whitespace-nowrap">Tanggal</th>
                                <th className="px-4 md:px-6 py-4 text-[10px] md:text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134] whitespace-nowrap">Jenis</th>
                                <th className="px-4 md:px-6 py-4 text-[10px] md:text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134] text-center whitespace-nowrap">Goal</th>
                                <th className="px-4 md:px-6 py-4 text-[10px] md:text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134] whitespace-nowrap">Keterangan</th>
                                <th className="px-4 md:px-6 py-4 text-[10px] md:text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134] text-center whitespace-nowrap">Nominal</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF5F5] dark:divide-[#1B3134]">
                            {paginatedHistory.map((item) => (
                                <tr key={item.id} className="hover:bg-[#F6FAFA] dark:hover:bg-[#142527] transition-colors group">
                                    <td className="px-4 md:px-6 py-4 text-xs md:text-sm text-[#4F6B6C] dark:text-[#98B4B5] font-bold whitespace-nowrap">
                                        {format(new Date(item.date), "dd/MM/yyyy")}
                                    </td>
                                    <td className="px-4 md:px-6 py-4">
                                        {item.type === 'ALLOCATION' ? (
                                            <span className="flex items-center gap-1.5 text-[10px] font-black text-[#0B6A6D] dark:text-[#55E3A8] uppercase tracking-wider whitespace-nowrap">
                                                <ArrowRightLeft className="w-3.5 h-3.5" />
                                                Alokasi
                                            </span>
                                        ) : !item.accountId && item.type === 'SAVING' ? (
                                            <span className="flex items-center gap-1.5 text-[10px] font-black text-[#0B6A6D] dark:text-[#55E3A8] uppercase tracking-wider whitespace-nowrap">
                                                <ArrowUpCircle className="w-3.5 h-3.5" />
                                                Masuk
                                            </span>
                                        ) : !item.accountId && item.type === 'WITHDRAWAL' ? (
                                            <span className="flex items-center gap-1.5 text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider whitespace-nowrap">
                                                <ArrowDownCircle className="w-3.5 h-3.5" />
                                                Keluar
                                            </span>
                                        ) : item.type === 'SAVING' ? (
                                            <span className="flex items-center gap-1.5 text-[10px] font-black text-[#0B6A6D] dark:text-[#55E3A8] uppercase tracking-wider whitespace-nowrap">
                                                <ArrowUpCircle className="w-3.5 h-3.5" />
                                                Nabung
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1.5 text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider whitespace-nowrap">
                                                <ArrowDownCircle className="w-3.5 h-3.5" />
                                                Tarik
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 md:px-6 py-4 text-[10px] font-extrabold uppercase tracking-wider">
                                        <div className="flex items-center justify-center gap-2">
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-[#EEF5F5] dark:bg-[#162A2C] text-[#4F6B6C] dark:text-[#98B4B5] whitespace-nowrap">
                                                {item.goalName}
                                            </span>
                                            {item.type === 'ALLOCATION' && (
                                                <>
                                                    <ChevronRight className="w-3 h-3 text-[#7A9596] shrink-0" />
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-xl bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] whitespace-nowrap">
                                                        {item.destinationGoalName}
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 md:px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs md:text-sm text-[#5C7677] dark:text-[#86A4A5] font-medium max-w-[160px] truncate">
                                                {item.description || "-"}
                                            </span>
                                            {item.memberName && (
                                                <span className={getMemberTagClass(item.memberName)}>
                                                    {item.memberName}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className={`px-4 md:px-6 py-4 text-xs md:text-sm font-black text-center whitespace-nowrap tabular-nums ${
                                        item.type === 'SAVING' || item.type === 'ALLOCATION'
                                          ? 'text-[#0B6A6D] dark:text-[#55E3A8]'
                                          : 'text-rose-600 dark:text-rose-400'
                                    }`}>
                                        {item.type === 'SAVING' || item.type === 'ALLOCATION' ? '+' : '-'} Rp {Number(item.amount).toLocaleString("id-ID")}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pagination 
                  currentPage={currentPage}
                  totalPages={Math.ceil(history.length / pageSize)}
                  totalItems={history.length}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={setPageSize}
                />
                </>
            )}
        </GlassCard>
      </div>

      <GoalModal 
        isOpen={isGoalModalOpen} 
        onClose={() => {
            setIsGoalModalOpen(false);
            setSelectedGoal(null);
        }} 
        initialData={selectedGoal}
      />
      <SavingsActionModal 
        isOpen={isActionModalOpen}
        onClose={() => {
          setIsActionModalOpen(false);
          setPrefillSaving(null);
        }}
        mode={actionModalMode}
        accounts={accounts}
        goals={goals}
        unallocatedSavings={unallocatedSavings}
        members={members}
        initialGoalId={prefillSaving?.goalId}
        initialAmount={prefillSaving?.amount}
        initialDescription={prefillSaving?.description}
      />
    </div>
  );
}
