"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Receipt,
  Edit2,
  Trash2,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  X,
  Wallet,
  CalendarDays,
  List,
} from "lucide-react";
import BillsCalendarView from "./BillsCalendarView";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { GlassCard } from "@/components/ui/GlassCard";
import { MemberFilter } from "@/components/MemberFilter";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { formatRupiah, unformatRupiah } from "@/lib/format";
import {
  getBillsOverview,
  createRecurringBill,
  updateRecurringBill,
  toggleRecurringBillActive,
  deleteRecurringBill,
  payRecurringBill,
  cancelBillPayment,
  type BillsOverviewData,
  type RecurringBillItem,
  type BillType,
} from "@/app/actions/bills";
import { addCategory } from "@/app/actions/categories";

interface BillsClientPageProps {
  initialOverview: BillsOverviewData;
  initialMonth: number;
  initialYear: number;
  initialMember: string;
  members: any[];
  accounts: any[];
  categories: any[];
}

export default function BillsClientPage({
  initialOverview,
  initialMonth,
  initialYear,
  initialMember,
  members,
  accounts,
  categories,
}: BillsClientPageProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentMember = searchParams.get("member") || "all";

  const [currentDate, setCurrentDate] = useState(
    () => new Date(initialYear, initialMonth - 1, 1)
  );
  const [overview, setOverview] = useState<BillsOverviewData>(initialOverview);
  const [displayMode, setDisplayMode] = useState<"list" | "calendar">("calendar");
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Form Add/Edit Bill Modal
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBillItem | null>(null);
  const [billName, setBillName] = useState("");
  const [billType, setBillType] = useState<BillType>("RECURRING");
  const [billAmount, setBillAmount] = useState("");
  const [billTotalAmount, setBillTotalAmount] = useState("");
  const [billInitialPaidAmount, setBillInitialPaidAmount] = useState("");
  const [billDueDay, setBillDueDay] = useState("1");
  const [billStartPeriod, setBillStartPeriod] = useState(() => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth() + (now.getDate() > 1 ? 1 : 0), 1);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
  });
  const [startPeriodTouched, setStartPeriodTouched] = useState(false);
  const [billMemberId, setBillMemberId] = useState(members[0]?.id || "");
  const [billCategoryId, setBillCategoryId] = useState("");
  const [billAccountId, setBillAccountId] = useState("");
  const [billNote, setBillNote] = useState("");
  const [billErrors, setBillErrors] = useState<Record<string, string>>({});
  const [submittingBill, setSubmittingBill] = useState(false);
  const [localCategories, setLocalCategories] = useState(categories);
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState("");
  const [savingQuickCat, setSavingQuickCat] = useState(false);

  useEffect(() => {
    setLocalCategories(categories);
  }, [categories]);

  // Pay Modal (1-Click Pay with editable actuals)
  const [payingBill, setPayingBill] = useState<RecurringBillItem | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payAccountId, setPayAccountId] = useState("");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState("");
  const [payErrors, setPayErrors] = useState<Record<string, string>>({});
  const [submittingPay, setSubmittingPay] = useState(false);

  // Delete & Cancel Payment confirmations
  const [deletingBill, setDeletingBill] = useState<RecurringBillItem | null>(null);
  const [cancellingBill, setCancellingBill] = useState<RecurringBillItem | null>(null);

  const requestIdRef = useRef(0);
  const skippedInitialFetchRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const month = currentDate.getMonth() + 1;
  const year = currentDate.getFullYear();

  const fetchBills = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await getBillsOverview(month, year, currentMember);
      if (reqId !== requestIdRef.current) return;
      setOverview(data);
    } catch {
      if (reqId !== requestIdRef.current) return;
      toast.error("Gagal mengambil data tagihan rutin");
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [month, year, currentMember]);

  useEffect(() => {
    if (
      !skippedInitialFetchRef.current &&
      month === initialMonth &&
      year === initialYear &&
      currentMember === initialMember
    ) {
      skippedInitialFetchRef.current = true;
      return;
    }
    skippedInitialFetchRef.current = true;
    fetchBills();
  }, [month, year, currentMember, initialMonth, initialYear, initialMember, fetchBills]);

  const changeMonth = (delta: number) => {
    const next = new Date(currentDate);
    next.setMonth(next.getMonth() + delta);
    setCurrentDate(next);
  };

  const startPeriodOptions = useMemo(() => {
    const now = new Date();
    const opts: Array<{ value: string; label: string }> = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const prefix = i === 0 ? "Bulan Ini" : i === 1 ? "Bulan Depan" : "";
      const monthLabel = format(d, "MMMM yyyy", { locale: idLocale });
      opts.push({
        value: val,
        label: prefix ? `${prefix} (${monthLabel})` : monthLabel,
      });
    }
    if (billStartPeriod && !opts.some((o) => o.value === billStartPeriod)) {
      const [y, m] = billStartPeriod.split("-").map(Number);
      if (y && m) {
        opts.unshift({
          value: billStartPeriod,
          label: format(new Date(y, m - 1, 1), "MMMM yyyy", { locale: idLocale }),
        });
      }
    }
    return opts;
  }, [billStartPeriod]);

  const computeSmartStartPeriod = (dueDayNum: number) => {
    const now = new Date();
    const viewedYm = year * 12 + month;
    const currentYm = now.getFullYear() * 12 + (now.getMonth() + 1);
    if (viewedYm > currentYm) {
      return `${year}-${String(month).padStart(2, "0")}`;
    }
    const useNextMonth = dueDayNum < now.getDate();
    const d = new Date(now.getFullYear(), now.getMonth() + (useNextMonth ? 1 : 0), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };

  const openCreateModal = () => {
    const defaultMemberId =
      currentMember !== "all" ? currentMember : members[0]?.id || "";
    const memberAccounts = accounts.filter((a) => a.memberId === defaultMemberId);
    setEditingBill(null);
    setBillName("");
    setBillType("RECURRING");
    setBillAmount("");
    setBillTotalAmount("");
    setBillInitialPaidAmount("");
    setBillDueDay("1");
    setStartPeriodTouched(false);
    setBillStartPeriod(computeSmartStartPeriod(1));
    setBillMemberId(defaultMemberId);
    setBillCategoryId(categories[0]?.id || "");
    setBillAccountId(memberAccounts[0]?.id || accounts[0]?.id || "");
    setBillNote("");
    setBillErrors({});
    setIsBillModalOpen(true);
  };

  const openEditModal = (bill: RecurringBillItem) => {
    setEditingBill(bill);
    setBillName(bill.name);
    setBillType(bill.billType);
    setBillAmount(formatRupiah(bill.monthlyAmount));
    setBillTotalAmount(bill.totalAmount ? formatRupiah(bill.totalAmount) : "");
    setBillInitialPaidAmount(bill.initialPaidAmount ? formatRupiah(bill.initialPaidAmount) : "");
    setBillDueDay(String(bill.dueDay));
    setStartPeriodTouched(true);
    if (bill.startYear && bill.startMonth) {
      setBillStartPeriod(`${bill.startYear}-${String(bill.startMonth).padStart(2, "0")}`);
    } else {
      setBillStartPeriod(computeSmartStartPeriod(bill.dueDay));
    }
    setBillMemberId(bill.memberId || members[0]?.id || "");
    setBillCategoryId(bill.categoryId || "");
    setBillAccountId(bill.accountId || "");
    setBillNote(bill.note || "");
    setBillErrors({});
    setIsBillModalOpen(true);
  };

  const openPayModal = (bill: RecurringBillItem) => {
    const memberAccounts = accounts.filter(
      (a) => !bill.memberId || a.memberId === bill.memberId
    );
    setPayingBill(bill);
    setPayAmount(formatRupiah(bill.amount));
    setPayAccountId(bill.accountId || memberAccounts[0]?.id || accounts[0]?.id || "");
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNote("");
    setPayErrors({});
  };

  const filteredBillAccounts = useMemo(() => {
    if (!billMemberId) return accounts;
    const owned = accounts.filter((a) => a.memberId === billMemberId);
    return owned.length > 0 ? owned : accounts;
  }, [accounts, billMemberId]);

  const filteredPayAccounts = useMemo(() => {
    if (!payingBill?.memberId) return accounts;
    const owned = accounts.filter((a) => a.memberId === payingBill.memberId);
    return owned.length > 0 ? owned : accounts;
  }, [accounts, payingBill]);

  const handleSaveBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    const numericAmount = Number(unformatRupiah(billAmount));
    const numericTotal = Number(unformatRupiah(billTotalAmount));
    const numericInitialPaid = Number(unformatRupiah(billInitialPaidAmount)) || 0;
    const dueNum = Number(billDueDay);

    if (!billName.trim()) errors.name = "Nama tagihan wajib diisi";
    if (!numericAmount || numericAmount <= 0) {
      errors.amount =
        billType === "INSTALLMENT"
          ? "Nominal per bulan wajib diisi (> 0)"
          : "Nominal tagihan wajib diisi (> 0)";
    }
    if (billType === "INSTALLMENT" && (!numericTotal || numericTotal <= 0)) {
      errors.totalAmount = "Total tagihan wajib diisi (> 0)";
    }
    if (!dueNum || dueNum < 1 || dueNum > 31) {
      errors.dueDay = "Tanggal jatuh tempo harus antara 1–31";
    }
    if (!billStartPeriod) errors.startPeriod = "Bulan mulai wajib dipilih";
    if (!billMemberId) errors.memberId = "Anggota wajib dipilih";

    if (Object.keys(errors).length > 0) {
      setBillErrors(errors);
      toast.error("Lengkapi kolom yang wajib diisi");
      return;
    }
    setBillErrors({});

    setSubmittingBill(true);
    try {
      const [startYearNum, startMonthNum] = billStartPeriod.split("-").map(Number);
      const payload = {
        name: billName.trim(),
        billType,
        amount: numericAmount,
        totalAmount: billType === "INSTALLMENT" ? numericTotal : null,
        initialPaidAmount: billType === "INSTALLMENT" ? numericInitialPaid : 0,
        dueDay: Number(billDueDay) || 1,
        startMonth: startMonthNum,
        startYear: startYearNum,
        memberId: billMemberId,
        categoryId: billCategoryId || null,
        accountId: billAccountId || null,
        note: billNote.trim() || null,
      };
      if (editingBill) {
        await updateRecurringBill(editingBill.id, payload);
        toast.success("Tagihan rutin diperbarui");
        setIsBillModalOpen(false);
        await fetchBills();
      } else {
        await createRecurringBill(payload);
        const targetStartDate = new Date(startYearNum, startMonthNum - 1, 1);
        const isDifferentMonth = startYearNum !== year || startMonthNum !== month;
        if (isDifferentMonth) {
          toast.success(
            `Tagihan ditambahkan untuk ${format(targetStartDate, "MMMM yyyy", { locale: idLocale })}`
          );
          setIsBillModalOpen(false);
          setCurrentDate(targetStartDate);
        } else {
          toast.success("Tagihan rutin ditambahkan");
          setIsBillModalOpen(false);
          await fetchBills();
        }
      }
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan tagihan rutin");
    } finally {
      setSubmittingBill(false);
    }
  };

  const handlePayBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingBill) return;
    const errors: Record<string, string> = {};
    const numericAmount = Number(unformatRupiah(payAmount));

    if (!numericAmount || numericAmount <= 0) {
      errors.amount = "Nominal pembayaran wajib diisi (> 0)";
    }
    if (!payAccountId) {
      errors.accountId = "Rekening sumber wajib dipilih";
    }
    if (!payDate) {
      errors.paidAt = "Tanggal bayar wajib diisi";
    }

    const selectedPayAccount = filteredPayAccounts.find((a) => a.id === payAccountId);
    if (
      selectedPayAccount &&
      numericAmount > 0 &&
      Number(selectedPayAccount.balance) < numericAmount
    ) {
      errors.amount = `Saldo ${selectedPayAccount.name} tidak mencukupi (Tersedia: Rp ${formatRupiah(selectedPayAccount.balance)})`;
    }

    if (Object.keys(errors).length > 0) {
      setPayErrors(errors);
      toast.error(errors.amount || "Lengkapi kolom pembayaran yang wajib diisi");
      return;
    }
    setPayErrors({});

    setSubmittingPay(true);
    try {
      await payRecurringBill({
        billId: payingBill.id,
        month,
        year,
        amount: numericAmount,
        accountId: payAccountId,
        paidAt: payDate,
        note: payNote,
      });
      toast.success(`${payingBill.name} berhasil dibayar & dicatat ke pengeluaran`);
      setPayingBill(null);
      await fetchBills();
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal memproses pembayaran tagihan");
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleCancelPayment = async () => {
    if (!cancellingBill?.payment) return;
    try {
      await cancelBillPayment(cancellingBill.payment.id);
      toast.success("Pembayaran dibatalkan dan saldo rekening dikembalikan");
      setCancellingBill(null);
      await fetchBills();
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal membatalkan pembayaran");
    }
  };

  const handleDeleteBill = async () => {
    if (!deletingBill) return;
    try {
      await deleteRecurringBill(deletingBill.id);
      toast.success("Tagihan rutin dihapus");
      setDeletingBill(null);
      await fetchBills();
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus tagihan");
    }
  };

  const handleToggleActive = async (bill: RecurringBillItem) => {
    try {
      await toggleRecurringBillActive(bill.id, !bill.isActive);
      toast.success(bill.isActive ? "Tagihan dinonaktifkan" : "Tagihan diaktifkan kembali");
      await fetchBills();
      router.refresh();
    } catch {
      toast.error("Gagal mengubah status tagihan");
    }
  };

  const statusBadge = (bill: RecurringBillItem) => {
    switch (bill.status) {
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200/70 dark:border-emerald-700/40 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3 h-3" /> Lunas
          </span>
        );
      case "OVERDUE":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-900/30 border border-rose-200/70 dark:border-rose-700/40 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-3 h-3" /> Terlambat
          </span>
        );
      case "DUE_SOON":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-900/30 border border-amber-200/70 dark:border-amber-700/40 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
            <Clock className="w-3 h-3" /> Segera Jatuh Tempo
          </span>
        );
      case "INACTIVE":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-2.5 py-0.5 text-[10px] font-extrabold text-gray-500 dark:text-gray-400">
            Nonaktif
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF6F6] dark:bg-[#143032] border border-[#DCEAEA] dark:border-[#1E3B3E] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8]">
            <CalendarClock className="w-3 h-3" /> Tgl {bill.effectiveDueDay}
          </span>
        );
    }
  };

  const progressPct =
    overview.summary.totalCommitted > 0
      ? Math.min(
          100,
          Math.round((overview.summary.totalPaid / overview.summary.totalCommitted) * 100)
        )
      : 0;

  return (
    <div className="space-y-5 md:space-y-7 animate-fade-in text-left pb-10">
      {/* 1. Summary Card FIRST — Clean Smooth Deep Teal with Integrated Actions */}
      <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] rounded-[24px] p-5 md:p-6 text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/75">
              Tagihan Rutin • {format(currentDate, "MMM yyyy", { locale: idLocale })}
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight mt-1 tabular-nums leading-none">
              Rp {formatRupiah(overview.summary.totalCommitted)}
            </h2>
          </div>
          <span className="inline-flex items-center rounded-full bg-white/14 border border-white/20 px-3 py-1 text-[10.5px] font-extrabold text-[#CCF669] shrink-0">
            {overview.summary.paidCount}/{overview.summary.activeCount} Lunas
          </span>
        </div>

        <div className="mt-3.5 h-2 w-full rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#CCF669] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
              Sudah Dibayar
            </p>
            <p className="text-sm md:text-base font-black text-white mt-0.5 tabular-nums truncate">
              Rp {formatRupiah(overview.summary.totalPaid)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
              Belum Dibayar
            </p>
            <p className="text-sm md:text-base font-black text-[#CCF669] mt-0.5 tabular-nums truncate">
              Rp {formatRupiah(overview.summary.totalUnpaid)}
            </p>
          </div>
        </div>

        {/* Integrated Quick Actions Inside Card */}
        <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <Link
            href="/dashboard/budget"
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/20 text-xs font-extrabold text-white transition-all active:scale-95 whitespace-nowrap sm:min-w-[145px]"
          >
            <CalendarClock className="w-3.5 h-3.5 text-[#CCF669]" />
            <span>Alokasi Dana</span>
          </Link>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-[#F2FAFA] text-[#0B6A6D] text-xs font-black shadow-sm transition-all active:scale-95 whitespace-nowrap cursor-pointer sm:min-w-[165px]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Tambah Tagihan</span>
          </button>
        </div>
      </div>

      {/* 2. Compact Single-Row Filter Bar BELOW Card */}
      <div className="flex items-center gap-2 w-full">
        <div className="flex-1 min-w-0 sm:max-w-[200px]">
          <MemberFilter members={members} className="w-full" />
        </div>

        <div className="flex items-center justify-between gap-1 bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] p-1 rounded-[18px] shadow-xs shrink-0 sm:ml-auto">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer shrink-0"
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </button>
          <span className="px-1.5 font-extrabold text-[11px] md:text-xs text-[#0F2324] dark:text-[#EAF3F3] tracking-tight uppercase whitespace-nowrap truncate">
            <span className="sm:hidden">{format(currentDate, "MMM yyyy", { locale: idLocale })}</span>
            <span className="hidden sm:inline">{format(currentDate, "MMMM yyyy", { locale: idLocale })}</span>
          </span>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer shrink-0"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setDisplayMode((m) => (m === "list" ? "calendar" : "list"))}
          aria-label={displayMode === "list" ? "Tampilan Kalender" : "Tampilan Daftar"}
          title={displayMode === "list" ? "Ubah ke Tampilan Kalender" : "Ubah ke Tampilan Daftar"}
          className={`p-3 rounded-[18px] border transition-all shadow-xs flex items-center justify-center shrink-0 cursor-pointer active:scale-95 ${
            displayMode === "calendar"
              ? "bg-[#0B6A6D] border-[#0B6A6D] text-white"
              : "bg-white dark:bg-[#101E20] border-[#E4EFEF] dark:border-[#1B3134] text-[#0B6A6D] dark:text-[#55E3A8] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]"
          }`}
        >
          {displayMode === "list" ? (
            <CalendarDays className="w-4 h-4" />
          ) : (
            <List className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Bills List */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-24 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E4EFEF] dark:border-[#1B3134]" />
          <div className="h-24 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E4EFEF] dark:border-[#1B3134]" />
        </div>
      ) : overview.bills.length === 0 ? (
        <GlassCard className="p-8 md:p-12 text-center border-dashed">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center mx-auto mb-3">
            <Receipt className="w-6 h-6" />
          </div>
          <h3 className="text-base font-black text-[#0F2324] dark:text-[#EAF3F3]">
            Belum ada tagihan rutin
          </h3>
          <p className="text-xs text-[#5C7677] dark:text-[#86A4A5] mt-1 max-w-sm mx-auto">
            Tambahkan tagihan tetap seperti Kosan, WiFi, Listrik, atau Cicilan agar otomatis masuk ke Alokasi Dana setiap bulan.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white font-bold text-xs shadow-sm hover:brightness-110 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Buat Tagihan Pertama
          </button>
        </GlassCard>
      ) : displayMode === "calendar" ? (
        <GlassCard className="p-0 overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] shadow-sm">
          <BillsCalendarView
            currentDate={currentDate}
            bills={overview.bills}
            onPay={(bill) => openPayModal(bill)}
            onEdit={(bill) => openEditModal(bill)}
          />
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {overview.bills.map((bill) => {
            const isPaid = bill.status === "PAID";
            return (
              <GlassCard
                key={bill.id}
                className={`p-4 md:p-5 flex flex-col justify-between gap-4 transition-all ${
                  !bill.isActive ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm md:text-base font-black text-[#0F2324] dark:text-[#EAF3F3] truncate">
                        {bill.name}
                      </h3>
                      {statusBadge(bill)}
                      {bill.billType === "INSTALLMENT" && bill.totalInstallments != null && (
                        <span className="inline-flex items-center rounded-full bg-orange-50 dark:bg-orange-900/30 border border-orange-200/80 dark:border-orange-700/40 px-2 py-0.5 text-[10px] font-extrabold text-orange-600 dark:text-orange-300">
                          {bill.isFullyPaid
                            ? "Lunas Total"
                            : `Cicilan ${bill.currentInstallment}/${bill.totalInstallments}`}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-[#5C7677] dark:text-[#86A4A5] mt-1.5">
                      <span>Jatuh tempo tgl {bill.effectiveDueDay}</span>
                      {bill.categoryName && <span>• {bill.categoryName}</span>}
                      {bill.accountName && <span>• {bill.accountName}</span>}
                      {bill.memberName && <span>• {bill.memberName}</span>}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-base md:text-lg font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                      Rp {formatRupiah(isPaid && bill.payment ? bill.payment.amount : bill.amount)}
                    </p>
                    {bill.billType === "INSTALLMENT" && bill.remainingAmount != null && (
                      <p className="text-[10px] font-bold text-orange-600 dark:text-orange-300 tabular-nums">
                        Sisa Rp {formatRupiah(bill.remainingAmount)}
                      </p>
                    )}
                    {isPaid && bill.payment && (
                      <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        Dibayar {format(new Date(bill.payment.paidAt), "dd MMM", { locale: idLocale })}
                      </p>
                    )}
                  </div>
                </div>

                {bill.note && (
                  <p className="text-[11px] text-[#6B8586] dark:text-[#7E9B9C] bg-[#F4F8F8] dark:bg-[#0D1A1C] rounded-xl px-3 py-1.5">
                    {bill.note}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDF4F4] dark:border-[#1B3134]">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(bill)}
                      title="Edit tagihan"
                      className="p-2 rounded-xl text-[#5C7677] hover:text-[#0B6A6D] hover:bg-[#EBF6F6] dark:hover:bg-[#162C2E] transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(bill)}
                      title={bill.isActive ? "Nonaktifkan tagihan" : "Aktifkan tagihan"}
                      className="p-2 rounded-xl text-[#5C7677] hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors cursor-pointer"
                    >
                      {bill.isActive ? (
                        <PauseCircle className="w-3.5 h-3.5" />
                      ) : (
                        <PlayCircle className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBill(bill)}
                      title="Hapus tagihan"
                      className="p-2 rounded-xl text-[#5C7677] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {bill.isActive &&
                    (isPaid ? (
                      <button
                        type="button"
                        onClick={() => setCancellingBill(bill)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCEAEA] dark:border-[#1F3A3D] text-[11px] font-bold text-[#5C7677] dark:text-[#98B4B5] hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Batalkan Bayar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openPayModal(bill)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white text-xs font-extrabold shadow-xs hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        Bayar Sekarang
                      </button>
                    ))}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Tagihan Rutin */}
      {mounted &&
        isBillModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#051819]/65 backdrop-blur-sm"
              onClick={() => setIsBillModalOpen(false)}
            />
            <div className={`relative z-10 w-full max-w-md rounded-[28px] bg-white dark:bg-[#101E20] border shadow-2xl overflow-hidden flex flex-col max-h-[88dvh] transition-colors ${
              billType === "INSTALLMENT"
                ? "border-orange-200 dark:border-orange-900/50"
                : "border-[#E4EFEF] dark:border-[#1B3134]"
            }`}>
              <div className={`px-5 py-4 text-white flex items-center justify-between transition-all ${
                billType === "INSTALLMENT"
                  ? "bg-gradient-to-br from-[#F97316] to-[#FB923C]"
                  : "bg-gradient-to-br from-[#0B6A6D] to-[#128684]"
              }`}>
                <div>
                  <h2 className="text-base font-black">
                    {editingBill
                      ? billType === "INSTALLMENT"
                        ? "Edit Cicilan / PayLater"
                        : "Edit Tagihan Rutin"
                      : billType === "INSTALLMENT"
                        ? "Tambah Cicilan / PayLater"
                        : "Tambah Tagihan Rutin"}
                  </h2>
                  <p className="text-[11px] text-white/80">
                    {billType === "INSTALLMENT"
                      ? "Otomatis lunas & berhenti saat total tagihan tercapai"
                      : "Otomatis masuk ke Alokasi Dana tiap bulan"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBillModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form noValidate onSubmit={handleSaveBill} className="p-5 space-y-4 overflow-y-auto">
                <div className={`grid grid-cols-2 gap-2 p-1 rounded-2xl border transition-colors ${
                  billType === "INSTALLMENT"
                    ? "bg-orange-50/70 dark:bg-orange-950/20 border-orange-200/80 dark:border-orange-800/40"
                    : "bg-[#F4F8F8] dark:bg-[#0B1718] border-[#DCEAEA] dark:border-[#1E3639]"
                }`}>
                  <button
                    type="button"
                    onClick={() => setBillType("RECURRING")}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      billType === "RECURRING"
                        ? "bg-white dark:bg-[#14292B] text-[#0B6A6D] dark:text-[#55E3A8] shadow-xs"
                        : "text-[#6B8586] dark:text-[#7E9B9C]"
                    }`}
                  >
                    Rutin Bulanan
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillType("INSTALLMENT")}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      billType === "INSTALLMENT"
                        ? "bg-white dark:bg-[#2A180E] text-orange-600 dark:text-orange-300 shadow-xs"
                        : "text-[#6B8586] dark:text-[#7E9B9C]"
                    }`}
                  >
                    Cicilan / PayLater
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                    Nama Tagihan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={billName}
                    onChange={(e) => {
                      setBillName(e.target.value);
                      if (billErrors.name) setBillErrors((prev) => ({ ...prev, name: "" }));
                    }}
                    placeholder={billType === "INSTALLMENT" ? "Contoh: SPayLater HP, Cicilan Motor" : "Contoh: Kosan, WiFi IndiHome, Listrik PLN"}
                    className={`w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] ${
                      billErrors.name ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                    }`}
                  />
                  {billErrors.name && (
                    <p className="text-[11px] font-semibold text-rose-500">{billErrors.name}</p>
                  )}
                </div>

                {billType === "INSTALLMENT" && (
                  <div className="p-3.5 rounded-2xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200/80 dark:border-orange-800/40 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-extrabold text-orange-700 dark:text-orange-300 uppercase tracking-wider">
                          Total Tagihan (Rp) <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={billTotalAmount}
                          onChange={(e) => {
                            setBillTotalAmount(formatRupiah(e.target.value));
                            if (billErrors.totalAmount) setBillErrors((prev) => ({ ...prev, totalAmount: "" }));
                          }}
                          placeholder="3.200.000"
                          className={`w-full px-3.5 py-2.5 bg-white dark:bg-[#101E20] border rounded-xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-orange-400 ${
                            billErrors.totalAmount ? "border-rose-500" : "border-orange-200 dark:border-orange-800/50"
                          }`}
                        />
                        {billErrors.totalAmount && (
                          <p className="text-[10.5px] font-semibold text-rose-500">{billErrors.totalAmount}</p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10.5px] font-extrabold text-orange-700 dark:text-orange-300 uppercase tracking-wider">
                          Sudah Terbayar (Rp)
                        </label>
                        <input
                          type="text"
                          value={billInitialPaidAmount}
                          onChange={(e) => setBillInitialPaidAmount(formatRupiah(e.target.value))}
                          placeholder="0 (opsional)"
                          className="w-full px-3.5 py-2.5 bg-white dark:bg-[#101E20] border border-orange-200 dark:border-orange-800/50 rounded-xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-orange-400"
                        />
                      </div>
                    </div>
                    {(() => {
                      const tot = Number(unformatRupiah(billTotalAmount)) || 0;
                      const perMo = Number(unformatRupiah(billAmount)) || 0;
                      const initPaid = Number(unformatRupiah(billInitialPaidAmount)) || 0;
                      const rem = Math.max(0, tot - initPaid);
                      if (tot > 0 && perMo > 0) {
                        const estMonths = Math.max(1, Math.ceil(rem / perMo));
                        return (
                          <p className="text-[11px] font-bold text-orange-700 dark:text-orange-300">
                            Estimasi {estMonths}x bayar lagi • Sisa Rp {formatRupiah(rem)}
                          </p>
                        );
                      }
                      return null;
                    })()}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      {billType === "INSTALLMENT" ? "Bayar per Bulan (Rp)" : "Nominal (Rp)"} <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={billAmount}
                      onChange={(e) => {
                        setBillAmount(formatRupiah(e.target.value));
                        if (billErrors.amount) setBillErrors((prev) => ({ ...prev, amount: "" }));
                      }}
                      placeholder="0"
                      className={`w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] ${
                        billErrors.amount ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                      }`}
                    />
                    {billErrors.amount && (
                      <p className="text-[11px] font-semibold text-rose-500">{billErrors.amount}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Jatuh Tempo (Tgl) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      required
                      value={billDueDay}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBillDueDay(val);
                        if (billErrors.dueDay) setBillErrors((prev) => ({ ...prev, dueDay: "" }));
                        if (!editingBill && !startPeriodTouched && val) {
                          setBillStartPeriod(computeSmartStartPeriod(Number(val) || 1));
                        }
                      }}
                      className={`w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] ${
                        billErrors.dueDay ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                      }`}
                    />
                    {billErrors.dueDay && (
                      <p className="text-[11px] font-semibold text-rose-500">{billErrors.dueDay}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                    Mulai Berlaku <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={billStartPeriod}
                    onChange={(e) => {
                      setStartPeriodTouched(true);
                      setBillStartPeriod(e.target.value);
                      if (billErrors.startPeriod) setBillErrors((prev) => ({ ...prev, startPeriod: "" }));
                    }}
                    className={`w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] ${
                      billErrors.startPeriod ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                    }`}
                  >
                    {startPeriodOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Anggota <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={billMemberId}
                      onChange={(e) => {
                        setBillMemberId(e.target.value);
                        if (billErrors.memberId) setBillErrors((prev) => ({ ...prev, memberId: "" }));
                      }}
                      className={`w-full px-3 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] ${
                        billErrors.memberId ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                      }`}
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    {billErrors.memberId && (
                      <p className="text-[11px] font-semibold text-rose-500">{billErrors.memberId}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                        Kategori <span className="font-semibold opacity-70">(Opsional)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowQuickCat((prev) => !prev)}
                        className="text-[10.5px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] hover:underline cursor-pointer"
                      >
                        {showQuickCat ? "Tutup" : "+ Baru"}
                      </button>
                    </div>
                    {showQuickCat ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={quickCatName}
                          onChange={(e) => setQuickCatName(e.target.value)}
                          placeholder="Nama kategori"
                          className="flex-1 min-w-0 px-3 py-2.5 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#0B6A6D] rounded-xl text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingQuickCat}
                          onClick={async () => {
                            if (!quickCatName.trim()) {
                              toast.error("Nama kategori wajib diisi");
                              return;
                            }
                            setSavingQuickCat(true);
                            const res = await addCategory(quickCatName.trim(), "EXPENSE");
                            setSavingQuickCat(false);
                            if (res.error) {
                              toast.error(res.error);
                            } else if (res.category) {
                              setLocalCategories((prev) => [...prev, res.category!]);
                              setBillCategoryId(res.category.id);
                              setQuickCatName("");
                              setShowQuickCat(false);
                              toast.success("Kategori ditambahkan");
                            }
                          }}
                          className="px-3 py-2.5 rounded-xl bg-[#0B6A6D] text-white text-xs font-extrabold cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          {savingQuickCat ? "..." : "Simpan"}
                        </button>
                      </div>
                    ) : (
                      <select
                        value={billCategoryId}
                        onChange={(e) => setBillCategoryId(e.target.value)}
                        className="w-full px-3 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                      >
                        <option value="">Tanpa Kategori</option>
                        {localCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                    Rekening Sumber Default
                  </label>
                  <select
                    value={billAccountId}
                    onChange={(e) => setBillAccountId(e.target.value)}
                    className="w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                  >
                    <option value="">Pilih saat bayar</option>
                    {filteredBillAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (Rp {formatRupiah(a.balance)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                    Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={billNote}
                    onChange={(e) => setBillNote(e.target.value)}
                    placeholder="Contoh: ID Pelanggan 123456"
                    className="w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingBill}
                  className={`w-full py-3.5 rounded-2xl text-white font-black text-sm shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer transition-all ${
                    billType === "INSTALLMENT"
                      ? "bg-gradient-to-r from-[#F97316] to-[#FB923C]"
                      : "bg-gradient-to-r from-[#0B6A6D] to-[#128684]"
                  }`}
                >
                  {submittingBill
                    ? "Menyimpan..."
                    : editingBill
                      ? "Simpan Perubahan"
                      : billType === "INSTALLMENT"
                        ? "Simpan Cicilan"
                        : "Simpan Tagihan"}
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Modal 1-Click Bayar Tagihan */}
      {mounted &&
        payingBill &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#051819]/65 backdrop-blur-sm"
              onClick={() => setPayingBill(null)}
            />
            <div className="relative z-10 w-full max-w-md rounded-[28px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl overflow-hidden">
              <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] px-5 py-4 text-white flex items-center justify-between">
                <div>
                  <h2 className="text-base font-black">Bayar {payingBill.name}</h2>
                  <p className="text-[11px] text-white/80">
                    Otomatis dicatat ke Pengeluaran &amp; Alokasi Dana
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayingBill(null)}
                  className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form noValidate onSubmit={handlePayBill} className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                    Nominal Pembayaran (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={payAmount}
                    onChange={(e) => {
                      setPayAmount(formatRupiah(e.target.value));
                      if (payErrors.amount) setPayErrors((prev) => ({ ...prev, amount: "" }));
                    }}
                    className={`w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-base font-black text-[#0F2324] dark:text-[#EAF3F3] ${
                      payErrors.amount ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                    }`}
                  />
                  {payErrors.amount && (
                    <p className="text-[11px] font-semibold text-rose-500">{payErrors.amount}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                    Bayar Dari Rekening <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={payAccountId}
                    onChange={(e) => {
                      setPayAccountId(e.target.value);
                      if (payErrors.accountId) setPayErrors((prev) => ({ ...prev, accountId: "" }));
                    }}
                    className={`w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] ${
                      payErrors.accountId ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                    }`}
                  >
                    <option value="">Pilih rekening</option>
                    {filteredPayAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (Rp {formatRupiah(a.balance)})
                      </option>
                    ))}
                  </select>
                  {payErrors.accountId && (
                    <p className="text-[11px] font-semibold text-rose-500">{payErrors.accountId}</p>
                  )}
                  {(() => {
                    const selectedAcc = filteredPayAccounts.find((a) => a.id === payAccountId);
                    const amt = Number(unformatRupiah(payAmount)) || 0;
                    if (selectedAcc && amt > 0 && Number(selectedAcc.balance) < amt) {
                      return (
                        <p className="text-[11px] font-semibold text-rose-500">
                          Saldo {selectedAcc.name} Rp {formatRupiah(selectedAcc.balance)} tidak mencukupi.
                        </p>
                      );
                    }
                    return null;
                  })()}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Tanggal Bayar <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => {
                        setPayDate(e.target.value);
                        if (payErrors.paidAt) setPayErrors((prev) => ({ ...prev, paidAt: "" }));
                      }}
                      className={`w-full px-3 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] ${
                        payErrors.paidAt ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                      }`}
                    />
                    {payErrors.paidAt && (
                      <p className="text-[11px] font-semibold text-rose-500">{payErrors.paidAt}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Catatan
                    </label>
                    <input
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Opsional"
                      className="w-full px-3 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingPay}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white font-black text-sm shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  {submittingPay ? "Memproses..." : "Konfirmasi & Bayar"}
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Confirmation Modals */}
      <ConfirmationModal
        isOpen={Boolean(deletingBill)}
        onClose={() => setDeletingBill(null)}
        onConfirm={handleDeleteBill}
        title="Hapus Tagihan Rutin?"
        message={`Tagihan "${deletingBill?.name || ""}" beserta riwayat transaksi pembayarannya di Pengeluaran akan dihapus dan saldo rekening akan dikembalikan.`}
        confirmText="Ya, Hapus"
        variant="danger"
      />

      <ConfirmationModal
        isOpen={Boolean(cancellingBill)}
        onClose={() => setCancellingBill(null)}
        onConfirm={handleCancelPayment}
        title="Batalkan Pembayaran?"
        message={`Pembayaran "${cancellingBill?.name || ""}" bulan ini akan dibatalkan, transaksi pengeluaran terkait dihapus, dan saldo rekening dikembalikan.`}
        confirmText="Ya, Batalkan"
        variant="warning"
      />
    </div>
  );
}
