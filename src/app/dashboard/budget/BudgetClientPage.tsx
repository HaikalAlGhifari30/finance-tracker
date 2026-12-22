"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { format, addMonths, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { id } from "date-fns/locale";
import { 
  Plus, 
  Copy, 
  Edit2, 
  RotateCcw, 
  ChevronLeft, 
  ChevronRight, 
  Calendar,
  AlertCircle,
  AlertTriangle,
  PieChart,
  ArrowRight,
  TrendingUp,
  Target,
  Wallet,
  PiggyBank,
  ArrowUpRight,
  Receipt,
  CheckCircle2,
  Clock
} from "lucide-react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/GlassCard";
import { getBudgetOverview, createBudgetPeriod, upsertBudgetItems, deleteBudgetPeriod, type BudgetOverviewData } from "@/app/actions/budget";
import { computeBudgetAlerts } from "@/lib/budget-alerts";
import BudgetActionModal from "./BudgetActionModal";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { MemberFilter } from "@/components/MemberFilter";
import { toast } from "sonner";
import { useSearchParams } from "next/navigation";
import { formatRupiah, unformatRupiah } from "@/lib/format";

interface BudgetClientPageProps {
  allCategories: any[];
  initialMonth: string;
  initialYear: string;
  members: any[];
  accounts: any[];
  initialOverview?: BudgetOverviewData;
  initialMemberId?: string;
}

export default function BudgetClientPage({ allCategories, initialMonth, initialYear, members, accounts, initialOverview, initialMemberId }: BudgetClientPageProps) {
  const searchParams = useSearchParams();
  const currentMember = useMemo(() => {
    const memParam = searchParams.get("member");
    if (!memParam || memParam === "all") {
      return members[0]?.id || "";
    }
    return memParam;
  }, [searchParams, members]);
  const [viewMode, setViewMode] = useState<"monthly" | "yearly">("monthly");
  const [currentDate, setCurrentDate] = useState(new Date(parseInt(initialYear), parseInt(initialMonth) - 1));
  const [budgetPeriod, setBudgetPeriod] = useState<any>(initialOverview?.period ?? null);
  const [categoryExpenses, setCategoryExpenses] = useState<Record<string, number>>(initialOverview?.categoryExpenses ?? {});
  const [netSavings, setNetSavings] = useState(initialOverview?.netSavings ?? 0);
  const [recurringBills, setRecurringBills] = useState(initialOverview?.recurringBills ?? []);
  const [billCategoryIds, setBillCategoryIds] = useState<string[]>(initialOverview?.billCategoryIds ?? []);
  const [loading, setLoading] = useState(!initialOverview);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isResetFinalConfirmOpen, setIsResetFinalConfirmOpen] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateAmount, setGenerateAmount] = useState("");
  const [mounted, setMounted] = useState(false);
  const requestIdRef = useRef(0);
  const skippedInitialFetchRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const monthStr = (currentDate.getMonth() + 1).toString();
  const yearStr = currentDate.getFullYear().toString();

  const changePeriod = (amount: number) => {
    const newDate = new Date(currentDate);
    if (viewMode === "monthly") {
      newDate.setMonth(newDate.getMonth() + amount);
    } else {
      newDate.setFullYear(newDate.getFullYear() + amount);
    }
    setCurrentDate(newDate);
  };

  const fetchBudgetData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const targetMemberId = currentMember === "all" ? undefined : currentMember;
      const overview = await getBudgetOverview(monthStr, yearStr, targetMemberId);
      if (reqId !== requestIdRef.current) return;
      setBudgetPeriod(overview.period);
      setCategoryExpenses(overview.categoryExpenses);
      setNetSavings(overview.netSavings);
      setRecurringBills(overview.recurringBills);
      setBillCategoryIds(overview.billCategoryIds);
    } catch (error) {
      if (reqId !== requestIdRef.current) return;
      toast.error("Gagal mengambil data alokasi");
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [monthStr, yearStr, currentMember]);

  useEffect(() => {
    if (viewMode !== "monthly") {
      setLoading(false);
      return;
    }

    if (
      !skippedInitialFetchRef.current &&
      initialOverview &&
      monthStr === initialMonth &&
      yearStr === initialYear &&
      currentMember === (initialMemberId ?? "")
    ) {
      skippedInitialFetchRef.current = true;
      return;
    }

    skippedInitialFetchRef.current = true;
    fetchBudgetData();
  }, [monthStr, yearStr, viewMode, currentMember, fetchBudgetData, initialOverview, initialMonth, initialYear, initialMemberId]);

  const billCategoryIdSet = useMemo(() => new Set(billCategoryIds), [billCategoryIds]);

  const eligibleExpenseCategories = useMemo(() => {
    return allCategories.filter(
      (c) => c.type === "EXPENSE" && !billCategoryIdSet.has(c.id)
    );
  }, [allCategories, billCategoryIdSet]);

  const billsSummary = useMemo(() => {
    let total = 0;
    let paid = 0;
    for (const bill of recurringBills) {
      const amt = bill.status === "PAID" && bill.payment ? bill.payment.amount : bill.amount;
      total += amt;
      if (bill.status === "PAID") paid += amt;
    }
    return { total, paid };
  }, [recurringBills]);

  const availableBalance = useMemo(() => {
    return accounts
      .filter(acc => acc.memberId === currentMember)
      .reduce((sum, acc) => sum + Number(acc.balance), 0);
  }, [accounts, currentMember]);

  const handleCreatePeriod = async (copy: boolean, initialTotalBudget: number = 0, autoGenerate: boolean = false) => {
    setLoading(true);
    try {
      const targetMemberId = currentMember === "all" ? undefined : currentMember;
      const periodId = await createBudgetPeriod(monthStr, yearStr, copy, targetMemberId, initialTotalBudget);
      
      if (autoGenerate) {
        if (eligibleExpenseCategories.length > 0) {
          const amountPerCategory = Math.floor(initialTotalBudget / eligibleExpenseCategories.length);
          const itemsToCreate = eligibleExpenseCategories.map((cat, idx) => {
            const amount = idx === eligibleExpenseCategories.length - 1
              ? initialTotalBudget - (amountPerCategory * (eligibleExpenseCategories.length - 1))
              : amountPerCategory;
            return { categoryId: cat.id, amount };
          });
          await upsertBudgetItems(periodId, itemsToCreate);
        }
      }
      
      toast.success(
        copy ? "Alokasi berhasil disalin" : 
        autoGenerate ? "Alokasi otomatis berhasil dibuat" : 
        "Periode alokasi baru dibuat"
      );
      await fetchBudgetData();
      if (!copy && !autoGenerate) {
        setIsModalOpen(true);
      }
    } catch (error) {
      toast.error("Gagal membuat periode alokasi");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!budgetPeriod) return;
    setIsResetConfirmOpen(true);
  };

  const handleConfirmReset = async () => {
    // Step 1: Open final confirmation
    setIsResetFinalConfirmOpen(true);
  };

  const handleConfirmResetFinal = async () => {
    if (!budgetPeriod) return;
    
    setLoading(true);
    try {
      await deleteBudgetPeriod(budgetPeriod.id);
      toast.success("Alokasi berhasil dikosongkan");
      fetchBudgetData();
    } catch (error) {
      toast.error("Gagal mengosongkan alokasi");
    } finally {
      setLoading(false);
      setIsResetFinalConfirmOpen(false);
      setIsResetConfirmOpen(false);
    }
  };

  const flexibleItems = useMemo(() => {
    if (!budgetPeriod?.items) return [];
    return budgetPeriod.items.filter((item: any) => !billCategoryIdSet.has(item.categoryId));
  }, [budgetPeriod, billCategoryIdSet]);

  const budgetStats = useMemo(() => {
    const totalBudget = budgetPeriod?.totalBudget || 0;
    let totalSpent = 0;

    flexibleItems.forEach((item: any) => {
      totalSpent += categoryExpenses[item.categoryId] || 0;
    });

    return { totalBudget, totalSpent };
  }, [budgetPeriod, flexibleItems, categoryExpenses]);

  const allocatedSum = useMemo(() => {
    return flexibleItems.reduce((sum: number, item: any) => sum + item.amount, 0);
  }, [flexibleItems]);

  // Budget Alokasi = totalBudget minus only savings explicitly from budget ([DARI_BUDGET])
  const adjustedTotalBudget = useMemo(() => {
    return Math.max(0, (budgetPeriod?.totalBudget || 0) - netSavings);
  }, [budgetPeriod?.totalBudget, netSavings]);

  // Proportionally scale each category's budget amount to match adjustedTotalBudget
  // so the category list total is always consistent with the budget summary card
  const adjustedItems = useMemo(() => {
    if (flexibleItems.length === 0) return [];
    if (allocatedSum === 0 || adjustedTotalBudget === 0) return flexibleItems;

    const scale = adjustedTotalBudget / allocatedSum;
    let distributed = 0;

    return flexibleItems.map((item: any, idx: number) => {
      const isLast = idx === flexibleItems.length - 1;
      let adjustedAmount: number;

      if (isLast) {
        adjustedAmount = Math.max(0, adjustedTotalBudget - distributed);
      } else {
        adjustedAmount = Math.round((item.amount * scale) / 1000) * 1000;
        if (adjustedAmount < 0) adjustedAmount = 0;
        distributed += adjustedAmount;
      }

      return { ...item, amount: adjustedAmount };
    });
  }, [flexibleItems, allocatedSum, adjustedTotalBudget]);

  const allocatedPercent = useMemo(() => {
    if (adjustedTotalBudget === 0) return 0;
    return Math.min((allocatedSum / adjustedTotalBudget) * 100, 100);
  }, [allocatedSum, adjustedTotalBudget]);

  const unallocatedAmount = useMemo(() => {
    return Math.max(0, availableBalance - adjustedTotalBudget);
  }, [availableBalance, adjustedTotalBudget]);

  const unallocatedPercent = useMemo(() => {
    if (adjustedTotalBudget === 0) return 0;
    return Math.min((unallocatedAmount / adjustedTotalBudget) * 100, 100);
  }, [unallocatedAmount, adjustedTotalBudget]);

  const budgetAlerts = useMemo(
    () => computeBudgetAlerts(adjustedItems, categoryExpenses),
    [adjustedItems, categoryExpenses]
  );

  const getCategoryIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes("makan") || lower.includes("minum") || lower.includes("food")) return "🍚";
    if (lower.includes("kos") || lower.includes("rumah") || lower.includes("kontrak") || lower.includes("sewa")) return "🏠";
    if (lower.includes("trans") || lower.includes("ojek") || lower.includes("bensin") || lower.includes("mobil") || lower.includes("motor")) return "🚗";
    if (lower.includes("listrik") || lower.includes("air") || lower.includes("wifi") || lower.includes("tagihan")) return "⚡";
    if (lower.includes("jajan") || lower.includes("cemilan") || lower.includes("snack")) return "🍡";
    if (lower.includes("skincare") || lower.includes("makeup") || lower.includes("cantik")) return "✨";
    return "📦";
  };

  const getCategoryColor = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes("makan")) return "bg-amber-500/10 text-amber-500";
    if (lower.includes("kos")) return "bg-blue-500/10 text-blue-500";
    if (lower.includes("trans")) return "bg-purple-500/10 text-purple-500";
    if (lower.includes("listrik") || lower.includes("tagihan")) return "bg-yellow-500/10 text-yellow-500";
    if (lower.includes("skincare")) return "bg-pink-500/10 text-pink-500";
    return "bg-emerald-500/10 text-emerald-500";
  };

  return (
    <div className="space-y-5 md:space-y-7 animate-fade-in text-left pb-10">
      {/* Clean Smooth Header Bar (No busy pattern) */}
      <div className="hidden md:flex items-center justify-between gap-4 pb-3 border-b border-[#E4EFEF] dark:border-[#1B3134]">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight leading-tight">
            Alokasi Dana
          </h1>
          <p className="text-xs md:text-sm font-medium text-[#6B8586] dark:text-[#86A4A5] mt-0.5">
            Atur batas pengeluaran per kategori untuk mengontrol keuangan Anda.
          </p>
        </div>
      </div>

      {/* 1. Unified Compact Budget Summary Card FIRST (Replaces 3 tall stacked cards on mobile) */}
      {(() => {
        const combinedTotalBudget = adjustedTotalBudget + billsSummary.total;
        const combinedTotalSpent = budgetStats.totalSpent + billsSummary.paid;
        const remainingBudget = Math.max(0, combinedTotalBudget - combinedTotalSpent);
        const spentPercent = combinedTotalBudget > 0
          ? Math.min((combinedTotalSpent / combinedTotalBudget) * 100, 100)
          : 0;
        const isOverTotal = combinedTotalBudget > 0 && combinedTotalSpent > combinedTotalBudget;

        return (
          <div className="p-5 md:p-6 rounded-[24px] bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-white/75 text-[10px] font-bold uppercase tracking-[0.15em]">
                  Budget Alokasi • {format(currentDate, "MMM yyyy", { locale: id })}
                </p>
                <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight mt-1 tabular-nums leading-none">
                  Rp {combinedTotalBudget.toLocaleString("id-ID")}
                </h2>
              </div>
              <span className={`inline-flex items-center rounded-full px-3 py-1 text-[10.5px] font-extrabold border shrink-0 ${
                isOverTotal
                  ? "bg-rose-400/25 border-rose-300/40 text-rose-100"
                  : "bg-white/14 border-white/20 text-[#CCF669]"
              }`}>
                {spentPercent.toFixed(0)}% terpakai
              </span>
            </div>

            {/* Mini Progress Bar */}
            <div className="mt-3.5 h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${isOverTotal ? "bg-rose-400" : "bg-[#CCF669]"}`}
                style={{ width: `${spentPercent}%` }}
              />
            </div>

            {/* 2-Col Compact Breakdown Inside Card */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">Terpakai</p>
                <p className="text-sm md:text-base font-black text-white mt-0.5 tabular-nums truncate">
                  Rp {combinedTotalSpent.toLocaleString("id-ID")}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">Sisa Budget</p>
                <p className="text-sm md:text-base font-black text-[#CCF669] mt-0.5 tabular-nums truncate">
                  Rp {remainingBudget.toLocaleString("id-ID")}
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2. Compact Single-Row Filter Bar BELOW Card */}
      <div className="grid grid-cols-12 sm:flex sm:items-center sm:justify-between gap-2">
        <div className="col-span-5 sm:w-auto sm:min-w-[180px]">
          <MemberFilter members={members} className="w-full" hideAll={true} />
        </div>

        <div className="col-span-7 sm:w-auto flex items-center justify-between gap-1 bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] p-1 rounded-[18px] shadow-xs">
          <button onClick={() => changePeriod(-1)} className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer shrink-0">
            <ChevronLeft className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </button>
          <span className="px-1.5 font-extrabold text-[11px] md:text-xs text-[#0F2324] dark:text-[#EAF3F3] tracking-tight uppercase whitespace-nowrap truncate">
            <span className="sm:hidden">{format(currentDate, "MMM yyyy", { locale: id })}</span>
            <span className="hidden sm:inline">{format(currentDate, "MMMM yyyy", { locale: id })}</span>
          </span>
          <button onClick={() => changePeriod(1)} className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer shrink-0">
            <ChevronRight className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </button>
        </div>
      </div>

      {/* Auto-Synced Recurring Bills Section (No manual allocation needed!) */}
      {recurringBills.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8]">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm md:text-base font-black text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
                  Tagihan Rutin (Otomatis)
                </h2>
                <p className="text-[10.5px] font-semibold text-[#6B8586] dark:text-[#86A4A5]">
                  Langsung terhitung • tidak perlu diatur ulang di Alokasi Dana
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/bills"
              className="text-[11px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] hover:underline shrink-0"
            >
              Kelola Tagihan →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {recurringBills.map((bill) => {
              const isPaid = bill.status === "PAID";
              const displayAmt = isPaid && bill.payment ? bill.payment.amount : bill.amount;
              return (
                <GlassCard
                  key={bill.id}
                  className="p-3.5 md:p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs md:text-sm font-extrabold text-[#0F2324] dark:text-[#EAF3F3] truncate">
                        {bill.name}
                      </span>
                      {bill.billType === "INSTALLMENT" && bill.totalInstallments != null && (
                        <span className="inline-flex items-center rounded-full bg-orange-50 dark:bg-orange-900/30 px-2 py-0.5 text-[9.5px] font-extrabold text-orange-600 dark:text-orange-300 shrink-0">
                          {bill.currentInstallment}/{bill.totalInstallments}
                        </span>
                      )}
                      {isPaid ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-700 dark:text-emerald-300 shrink-0">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Lunas
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 dark:bg-amber-900/30 px-2 py-0.5 text-[9.5px] font-extrabold text-amber-700 dark:text-amber-300 shrink-0">
                          <Clock className="w-2.5 h-2.5" /> Tgl {bill.effectiveDueDay}
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] font-semibold text-[#6B8586] dark:text-[#86A4A5] mt-0.5 truncate">
                      {bill.categoryName || "Tagihan Rutin"}
                    </p>
                  </div>
                  <span className="text-xs md:text-sm font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums shrink-0">
                    Rp {displayAmt.toLocaleString("id-ID")}
                  </span>
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-gray-100 dark:bg-gray-800/40 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : !budgetPeriod ? (
        <GlassCard className="p-8 md:p-14 text-center flex flex-col items-center gap-5 bg-white dark:bg-[#101E20] border-dashed border-2 border-[#CBE2E2] dark:border-[#1F373A]">
          <div className="w-16 h-16 bg-[#E9F7F5] dark:bg-[#143032] rounded-full flex items-center justify-center">
            <Calendar className="w-7 h-7 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg md:text-xl font-black text-[#0F2324] dark:text-[#EAF3F3]">Belum ada alokasi bulan ini</h3>
            <p className="text-xs md:text-sm text-[#6B8586] dark:text-[#86A4A5] max-w-xs mx-auto leading-relaxed">Mulai atur budget pengeluaran Anda untuk bulan {format(currentDate, "MMMM", { locale: id })}.</p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full">
            <button 
              onClick={() => handleCreatePeriod(false, 0)}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 bg-white dark:bg-[#142527] text-[#0B6A6D] dark:text-[#55E3A8] font-extrabold text-xs rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] hover:bg-[#ECF6F6] dark:hover:bg-[#193033] transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> <span>Mulai Kosong</span>
            </button>
            <button 
              onClick={() => handleCreatePeriod(true)}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 bg-white dark:bg-[#142527] text-[#0B6A6D] dark:text-[#55E3A8] font-extrabold text-xs rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] hover:bg-[#ECF6F6] dark:hover:bg-[#193033] transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <Copy className="w-4 h-4" /> <span>Gunakan Bulan Lalu</span>
            </button>
            <button 
              onClick={() => {
                setGenerateAmount("");
                setShowGenerateModal(true);
              }}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white font-extrabold text-xs rounded-2xl hover:opacity-95 transition-all shadow-lg shadow-teal-900/20 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> <span>Generate Otomatis</span>
            </button>
          </div>
        </GlassCard>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 px-1 pt-2">
            <h2 className="text-lg md:text-xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30]">
                <Target className="w-4 h-4 md:w-5 md:h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
              </div>
              Detail Anggaran
            </h2>
            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button 
                onClick={handleReset}
                className="flex-1 sm:flex-none p-3 text-[#7A9596] hover:text-rose-500 transition-all rounded-2xl bg-white dark:bg-[#101E20] hover:bg-rose-50 dark:hover:bg-rose-900/20 border border-[#E4EFEF] dark:border-[#1B3134] flex items-center justify-center cursor-pointer"
                title="Kosongkan Alokasi"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setIsModalOpen(true)}
                className="flex-[4] sm:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white font-extrabold text-xs rounded-2xl hover:opacity-95 transition-all shadow-lg shadow-teal-900/20 active:scale-95 whitespace-nowrap cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" /> Edit Alokasi
              </button>
            </div>
          </div>

          {/* Automatic Budget Alert Strip (shown only when any category reaches >=80% or >=100%) */}
          {budgetAlerts.length > 0 && (() => {
            const overCount = budgetAlerts.filter((a) => a.level === "OVER").length;
            const warnCount = budgetAlerts.filter((a) => a.level === "WARNING").length;
            const hasOver = overCount > 0;
            return (
              <div
                className={`rounded-[20px] border p-3.5 md:p-4 flex flex-col gap-2.5 ${
                  hasOver
                    ? "bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60"
                    : "bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      hasOver
                        ? "bg-rose-500 text-white"
                        : "bg-amber-500 text-white"
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs md:text-sm font-black leading-tight ${
                        hasOver
                          ? "text-rose-700 dark:text-rose-300"
                          : "text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      Peringatan Budget Bulan Ini
                    </p>
                    <p className="text-[11px] font-semibold text-[#5C7677] dark:text-[#98B4B5] mt-0.5">
                      {overCount > 0 && `${overCount} kategori melebihi batas (≥100%)`}
                      {overCount > 0 && warnCount > 0 && " • "}
                      {warnCount > 0 && `${warnCount} kategori hampir habis (≥80%)`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {budgetAlerts.map((alert) => (
                    <span
                      key={alert.categoryId}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border tabular-nums ${
                        alert.level === "OVER"
                          ? "bg-white dark:bg-[#151D1F] border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400"
                          : "bg-white dark:bg-[#151D1F] border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      <span>{alert.categoryName}</span>
                      <span>• {alert.percent}%</span>
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Category List - Clean Horizontal Row Cards */}
          <div className="flex flex-col gap-3">
            {adjustedItems.map((item: any) => {
              const spent = categoryExpenses[item.categoryId] || 0;
              const remaining = item.amount - spent;
              const rawPercent = item.amount > 0 ? (spent / item.amount) * 100 : 0;
              const progress = Math.min(rawPercent, 100);
              const isOver = item.amount > 0 && spent >= item.amount;
              const isWarning = !isOver && rawPercent >= 80;

              return (
                <GlassCard
                  key={item.id}
                  className={`p-4 md:p-5 bg-white dark:bg-[#101E20] border rounded-[20px] flex flex-col md:flex-row md:items-center justify-between gap-3.5 transition-all hover:border-[#0E787B]/40 ${
                    isOver
                      ? "border-rose-400/70 dark:border-rose-500/60"
                      : isWarning
                      ? "border-amber-400/70 dark:border-amber-500/60"
                      : "border-[#E4EFEF] dark:border-[#1B3134]"
                  }`}
                >
                  {/* Category Name */}
                  <div className="flex items-center gap-3 min-w-[200px]">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${getCategoryColor(item.categoryName)}`}>
                      <span className="text-lg">{getCategoryIcon(item.categoryName)}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm md:text-base font-extrabold text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
                          {item.categoryName}
                        </h4>
                        {isOver && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-[9.5px] font-black uppercase tracking-wider">
                            Overbudget
                          </span>
                        )}
                        {isWarning && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[9.5px] font-black uppercase tracking-wider">
                            Hampir Habis
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Columns */}
                  <div className="grid grid-cols-3 gap-2 flex-1 max-w-xl">
                    <div>
                      <span className="text-[#7A9596] text-[10px] font-bold uppercase block">Budget</span>
                      <span className="font-extrabold text-[#0F2324] dark:text-[#EAF3F3] text-xs md:text-sm tabular-nums">Rp {item.amount.toLocaleString("id-ID")}</span>
                    </div>
                    <div>
                      <span className="text-[#7A9596] text-[10px] font-bold uppercase block">Terpakai</span>
                      <span className="font-extrabold text-[#0F2324] dark:text-[#EAF3F3] text-xs md:text-sm tabular-nums">Rp {spent.toLocaleString("id-ID")}</span>
                    </div>
                    <div>
                      <span className="text-[#7A9596] text-[10px] font-bold uppercase block">Sisa</span>
                      <span className={`font-extrabold text-xs md:text-sm tabular-nums ${remaining < 0 ? 'text-rose-500' : isWarning ? 'text-amber-600 dark:text-amber-400' : 'text-[#0B6A6D] dark:text-[#55E3A8]'}`}>
                        Rp {remaining.toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>

                  {/* Progress Column */}
                  <div className="flex items-center gap-3 min-w-[150px]">
                    <div className="flex-1 h-2 bg-[#EAF2F2] dark:bg-[#16292B] rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-700 ${
                          isOver
                            ? "bg-rose-500"
                            : isWarning
                            ? "bg-amber-500"
                            : "bg-gradient-to-r from-[#0B6A6D] to-[#2BB59D] dark:from-[#169C98] dark:to-[#55E3A8]"
                        }`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <span
                      className={`text-xs font-black shrink-0 tabular-nums ${
                        isOver
                          ? "text-rose-500"
                          : isWarning
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-[#0B6A6D] dark:text-[#55E3A8]"
                      }`}
                    >
                      {Math.round(rawPercent)}%
                    </span>
                  </div>
                </GlassCard>
              );
            })}

            {budgetPeriod.items.length === 0 && (
              <div className="py-14 text-center bg-[#F7FAFA] dark:bg-[#0D1A1C] rounded-[24px] border border-dashed border-[#CBE2E2] dark:border-[#1F373A]">
                <AlertCircle className="w-10 h-10 text-[#9BB4B5] mx-auto mb-3" />
                <p className="text-xs md:text-sm text-[#6B8586] font-bold">Belum ada kategori yang dialokasikan.</p>
                <button 
                  onClick={() => setIsModalOpen(true)}
                  className="mt-3 text-[#0B6A6D] dark:text-[#55E3A8] font-black text-xs uppercase tracking-wider hover:underline cursor-pointer"
                >
                  Tambah Kategori Sekarang
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {isModalOpen && budgetPeriod && (
        <BudgetActionModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          periodId={budgetPeriod.id}
          allCategories={eligibleExpenseCategories}
          existingItems={budgetPeriod.items.filter((item: any) => !billCategoryIdSet.has(item.categoryId))}
          onSuccess={fetchBudgetData}
          totalBudget={budgetPeriod.totalBudget}
          totalSpent={budgetStats.totalSpent}
          availableBalance={availableBalance}
        />
      )}
      
      <ConfirmationModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={handleConfirmReset}
        title="Kosongkan Alokasi?"
        message="Apakah Anda yakin ingin menghapus semua alokasi dana untuk bulan ini?"
        confirmText="Ya, Kosongkan"
        variant="warning"
      />

      <ConfirmationModal
        isOpen={isResetFinalConfirmOpen}
        onClose={() => setIsResetFinalConfirmOpen(false)}
        onConfirm={handleConfirmResetFinal}
        title="Peringatan Terakhir! ⚠️"
        message="Tindakan ini akan menghapus seluruh data anggaran yang sudah Anda susun. Anda benar-benar yakin ingin melanjutkannya?"
        confirmText="Ya, Saya Yakin"
        variant="danger"
      />

      {/* Generate Otomatis Modal */}
      {showGenerateModal && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-[12px] animate-in fade-in duration-300" onClick={() => setShowGenerateModal(false)} />
          <GlassCard className="relative w-full max-w-md bg-white dark:bg-[#101E20] p-8 shadow-2xl animate-in zoom-in-95 duration-300 rounded-[2.5rem] border border-[#E4EFEF] dark:border-[#1B3134] text-left">
            <h3 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">Generate Alokasi Otomatis</h3>
            <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest mt-1 mb-6">Nominal akan dibagi rata ke setiap kategori</p>

            <form onSubmit={async (e) => {
              e.preventDefault();
              const amount = Number(unformatRupiah(generateAmount));
              if (!amount || amount <= 0) {
                toast.error("Nominal tidak valid");
                return;
              }
              if (amount > availableBalance) {
                toast.error(`Nominal melebihi saldo tersedia (Tersedia: Rp ${availableBalance.toLocaleString("id-ID")})`);
                return;
              }
              setShowGenerateModal(false);
              await handleCreatePeriod(false, amount, true);
            }} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider ml-0.5">Nominal yang Ingin Dialokasikan (Rp)</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={generateAmount}
                  onChange={(e) => setGenerateAmount(formatRupiah(e.target.value))}
                  placeholder="Contoh: 4.000.000"
                  className="w-full bg-[#F4F8F8] dark:bg-[#0B1718] rounded-2xl px-4 py-3.5 text-lg font-black text-[#0B6A6D] dark:text-[#55E3A8] border border-[#DCEAEA] dark:border-[#1E3639] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all tabular-nums"
                />
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="flex-1 py-3.5 bg-white dark:bg-[#142527] border border-[#DCEAEA] dark:border-[#1E3639] text-[#5C7677] dark:text-[#8DA9AA] font-extrabold text-xs uppercase tracking-wider rounded-2xl hover:bg-[#F3F8F8] transition-all cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-[1.5] py-3.5 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white font-black text-xs uppercase tracking-wider rounded-2xl hover:opacity-95 transition-all shadow-lg shadow-teal-900/20 cursor-pointer"
                >
                  Generate
                </button>
              </div>
            </form>
          </GlassCard>
        </div>,
        document.body
      )}
    </div>
  );
}
