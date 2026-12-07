"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  Plus,
  HandCoins,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  RotateCcw,
  Wallet,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { GlassCard } from "@/components/ui/GlassCard";
import { MemberFilter } from "@/components/MemberFilter";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { formatRupiah, unformatRupiah } from "@/lib/format";
import {
  getDebtsOverview,
  createDebt,
  addDebtPayment,
  cancelDebtPayment,
  deleteDebt,
  type DebtsOverviewData,
  type DebtItem,
  type DebtType,
  type DebtPaymentItem,
} from "@/app/actions/debts";

interface DebtsClientPageProps {
  initialOverview: DebtsOverviewData;
  initialMember: string;
  members: any[];
  accounts: any[];
}

export default function DebtsClientPage({
  initialOverview,
  initialMember,
  members,
  accounts,
}: DebtsClientPageProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentMember = searchParams.get("member") || "all";

  const [activeTab, setActiveTab] = useState<DebtType>("RECEIVABLE");
  const [overview, setOverview] = useState<DebtsOverviewData>(initialOverview);
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  // Add Debt Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formType, setFormType] = useState<DebtType>("RECEIVABLE");
  const [personName, setPersonName] = useState("");
  const [amount, setAmount] = useState("");
  const [memberId, setMemberId] = useState(members[0]?.id || "");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [affectBalance, setAffectBalance] = useState(true);
  const [accountId, setAccountId] = useState(accounts[0]?.id || "");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Payment Modal
  const [payingDebt, setPayingDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payAccountId, setPayAccountId] = useState("");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState("");
  const [payErrors, setPayErrors] = useState<Record<string, string>>({});
  const [submittingPay, setSubmittingPay] = useState(false);

  // Confirmations
  const [deletingDebt, setDeletingDebt] = useState<DebtItem | null>(null);
  const [cancellingPayment, setCancellingPayment] = useState<{
    debt: DebtItem;
    payment: DebtPaymentItem;
  } | null>(null);

  const requestIdRef = useRef(0);
  const skippedInitialRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchDebts = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await getDebtsOverview(currentMember);
      if (reqId !== requestIdRef.current) return;
      setOverview(data);
    } catch {
      if (reqId !== requestIdRef.current) return;
      toast.error("Gagal memuat data hutang & piutang");
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [currentMember]);

  useEffect(() => {
    if (!skippedInitialRef.current && currentMember === initialMember) {
      skippedInitialRef.current = true;
      return;
    }
    skippedInitialRef.current = true;
    fetchDebts();
  }, [currentMember, initialMember, fetchDebts]);

  const receivables = useMemo(
    () => overview.items.filter((i) => i.type === "RECEIVABLE"),
    [overview.items]
  );
  const payables = useMemo(
    () => overview.items.filter((i) => i.type === "PAYABLE"),
    [overview.items]
  );
  const displayedItems = activeTab === "RECEIVABLE" ? receivables : payables;

  const filteredAccounts = useMemo(() => {
    if (!memberId) return accounts;
    const owned = accounts.filter((a) => a.memberId === memberId);
    return owned.length > 0 ? owned : accounts;
  }, [accounts, memberId]);

  const filteredPayAccounts = useMemo(() => {
    if (!payingDebt?.memberId) return accounts;
    const owned = accounts.filter((a) => a.memberId === payingDebt.memberId);
    return owned.length > 0 ? owned : accounts;
  }, [accounts, payingDebt]);

  const openAddModal = (defaultType: DebtType = activeTab) => {
    const defaultMem = currentMember !== "all" ? currentMember : members[0]?.id || "";
    const ownedAccs = accounts.filter((a) => a.memberId === defaultMem);
    setFormType(defaultType);
    setPersonName("");
    setAmount("");
    setMemberId(defaultMem);
    setDueDate("");
    setNote("");
    setAffectBalance(true);
    setAccountId(ownedAccs[0]?.id || accounts[0]?.id || "");
    setFormErrors({});
    setIsAddOpen(true);
  };

  const openPayModal = (debt: DebtItem) => {
    const ownedAccs = accounts.filter(
      (a) => !debt.memberId || a.memberId === debt.memberId
    );
    setPayingDebt(debt);
    setPayAmount(formatRupiah(debt.remainingAmount));
    setPayAccountId(ownedAccs[0]?.id || accounts[0]?.id || "");
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNote("");
    setPayErrors({});
  };

  const handleSaveDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    const numAmt = Number(unformatRupiah(amount));

    if (!personName.trim()) errors.personName = "Nama pihak wajib diisi";
    if (!numAmt || numAmt <= 0) errors.amount = "Nominal wajib diisi (> 0)";
    if (!memberId) errors.memberId = "Anggota wajib dipilih";
    if (affectBalance && !accountId) errors.accountId = "Rekening wajib dipilih";

    if (affectBalance && formType === "RECEIVABLE") {
      const selectedAcc = filteredAccounts.find((a) => a.id === accountId);
      if (selectedAcc && numAmt > 0 && Number(selectedAcc.balance) < numAmt) {
        errors.amount = `Saldo ${selectedAcc.name} tidak mencukupi (Tersedia: Rp ${formatRupiah(selectedAcc.balance)})`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      toast.error(errors.amount || "Lengkapi kolom yang wajib diisi");
      return;
    }

    setSubmittingAdd(true);
    try {
      await createDebt({
        type: formType,
        personName: personName.trim(),
        amount: numAmt,
        memberId,
        dueDate: dueDate || null,
        note: note.trim() || null,
        affectBalance,
        accountId: affectBalance ? accountId : null,
      });
      toast.success(
        formType === "RECEIVABLE" ? "Piutang ditambahkan" : "Hutang ditambahkan"
      );
      setActiveTab(formType);
      setIsAddOpen(false);
      await fetchDebts();
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan data");
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handlePayDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebt) return;

    const errors: Record<string, string> = {};
    const numAmt = Number(unformatRupiah(payAmount));

    if (!numAmt || numAmt <= 0) errors.amount = "Nominal wajib diisi (> 0)";
    if (numAmt > payingDebt.remainingAmount) {
      errors.amount = `Melebihi sisa (Maks: Rp ${formatRupiah(payingDebt.remainingAmount)})`;
    }
    if (!payAccountId) errors.accountId = "Rekening wajib dipilih";
    if (!payDate) errors.paidAt = "Tanggal wajib diisi";

    if (payingDebt.type === "PAYABLE") {
      const selectedAcc = filteredPayAccounts.find((a) => a.id === payAccountId);
      if (selectedAcc && numAmt > 0 && Number(selectedAcc.balance) < numAmt) {
        errors.amount = `Saldo ${selectedAcc.name} tidak mencukupi (Tersedia: Rp ${formatRupiah(selectedAcc.balance)})`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setPayErrors(errors);
      toast.error(errors.amount || "Lengkapi kolom pembayaran");
      return;
    }

    setSubmittingPay(true);
    try {
      await addDebtPayment({
        debtId: payingDebt.id,
        amount: numAmt,
        accountId: payAccountId,
        paidAt: payDate,
        note: payNote,
      });
      toast.success(
        payingDebt.type === "RECEIVABLE"
          ? "Pelunasan piutang diterima & saldo bertambah"
          : "Pembayaran hutang berhasil & saldo berkurang"
      );
      setPayingDebt(null);
      await fetchDebts();
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal memproses pembayaran");
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDebt) return;
    try {
      await deleteDebt(deletingDebt.id);
      toast.success("Data hutang/piutang dihapus");
      setDeletingDebt(null);
      await fetchDebts();
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus data");
    }
  };

  const handleConfirmCancelPayment = async () => {
    if (!cancellingPayment) return;
    try {
      await cancelDebtPayment(cancellingPayment.payment.id);
      toast.success("Pembayaran dibatalkan & saldo dikembalikan");
      setCancellingPayment(null);
      await fetchDebts();
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal membatalkan pembayaran");
    }
  };

  const statusBadge = (item: DebtItem) => {
    switch (item.status) {
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200/70 dark:border-emerald-700/40 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3 h-3" /> Lunas
          </span>
        );
      case "OVERDUE":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-900/30 border border-rose-200/70 dark:border-rose-700/40 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-3 h-3" /> Lewat Tempo
          </span>
        );
      case "PARTIAL":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 dark:bg-orange-900/30 border border-orange-200/70 dark:border-orange-700/40 px-2.5 py-0.5 text-[10px] font-extrabold text-orange-600 dark:text-orange-300">
            <Clock className="w-3 h-3" /> Dicicil
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF6F6] dark:bg-[#143032] border border-[#DCEAEA] dark:border-[#1E3B3E] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8]">
            Aktif
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 md:space-y-7 animate-fade-in text-left pb-10">
      {/* 1. Summary Hero Card */}
      <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] rounded-[24px] p-5 md:p-6 text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/75">
              Posisi Bersih Hutang &amp; Piutang
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight mt-1 tabular-nums leading-none">
              {overview.summary.netPosition >= 0 ? "+" : "-"}Rp{" "}
              {formatRupiah(Math.abs(overview.summary.netPosition))}
            </h2>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <HandCoins className="w-5 h-5 text-[#CCF669]" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
              Piutang ({overview.summary.receivableActiveCount} aktif)
            </p>
            <p className="text-sm md:text-base font-black text-[#CCF669] mt-0.5 tabular-nums truncate">
              Rp {formatRupiah(overview.summary.totalReceivableRemaining)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
              Hutang ({overview.summary.payableActiveCount} aktif)
            </p>
            <p className="text-sm md:text-base font-black text-white mt-0.5 tabular-nums truncate">
              Rp {formatRupiah(overview.summary.totalPayableRemaining)}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/15 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => openAddModal(activeTab)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-white hover:bg-[#F2FAFA] text-[#0B6A6D] text-xs font-black shadow-sm transition-all active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Catat Hutang / Piutang</span>
          </button>
        </div>
      </div>

      {/* 2. Tabs + Member Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xs sm:min-w-[320px]">
          <button
            type="button"
            onClick={() => setActiveTab("RECEIVABLE")}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "RECEIVABLE"
                ? "bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white shadow-xs"
                : "text-[#5C7677] dark:text-[#86A4A5]"
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            Piutang ({receivables.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("PAYABLE")}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "PAYABLE"
                ? "bg-gradient-to-r from-[#F97316] to-[#FB923C] text-white shadow-xs"
                : "text-[#5C7677] dark:text-[#86A4A5]"
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            Hutang ({payables.length})
          </button>
        </div>

        <div className="w-fit min-w-[140px] sm:w-[200px] self-end sm:self-auto">
          <MemberFilter members={members} className="w-full" />
        </div>
      </div>

      {/* 3. Debts List */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-28 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E4EFEF] dark:border-[#1B3134]" />
          <div className="h-28 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E4EFEF] dark:border-[#1B3134]" />
        </div>
      ) : displayedItems.length === 0 ? (
        <GlassCard className="p-8 md:p-12 text-center border-dashed">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center mx-auto mb-3">
            <HandCoins className="w-6 h-6" />
          </div>
          <h3 className="text-base font-black text-[#0F2324] dark:text-[#EAF3F3]">
            {activeTab === "RECEIVABLE"
              ? "Belum ada catatan piutang"
              : "Belum ada catatan hutang"}
          </h3>
          <p className="text-xs text-[#5C7677] dark:text-[#86A4A5] mt-1 max-w-sm mx-auto">
            {activeTab === "RECEIVABLE"
              ? "Catat uang yang dipinjam teman/keluarga agar mudah memantau pelunasannya."
              : "Catat pinjaman pribadi agar mudah melacak cicilan dan sisa yang harus dibayar."}
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {displayedItems.map((item) => {
            const pct =
              item.amount > 0
                ? Math.min(100, Math.round((item.paidAmount / item.amount) * 100))
                : 0;
            const isExpanded = Boolean(expandedHistoryIds[item.id]);
            return (
              <GlassCard key={item.id} className="p-4 md:p-5 flex flex-col gap-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm md:text-base font-black text-[#0F2324] dark:text-[#EAF3F3] truncate">
                        {item.personName}
                      </h3>
                      {statusBadge(item)}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-[#5C7677] dark:text-[#86A4A5] mt-1">
                      <span>Total Rp {formatRupiah(item.amount)}</span>
                      {item.dueDate && (
                        <span>
                          • Tempo{" "}
                          {format(new Date(item.dueDate), "dd MMM yyyy", {
                            locale: idLocale,
                          })}
                        </span>
                      )}
                      {item.memberName && <span>• {item.memberName}</span>}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[10px] font-bold uppercase text-[#6B8586] dark:text-[#86A4A5]">
                      Sisa
                    </p>
                    <p className="text-base md:text-lg font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                      Rp {formatRupiah(item.remainingAmount)}
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-[#EAF2F2] dark:bg-[#16292B] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        item.type === "RECEIVABLE"
                          ? "bg-gradient-to-r from-[#0B6A6D] to-[#2BB59D]"
                          : "bg-gradient-to-r from-[#F97316] to-[#FB923C]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10.5px] font-semibold text-[#6B8586] dark:text-[#86A4A5]">
                    <span>Terbayar Rp {formatRupiah(item.paidAmount)}</span>
                    <span>{pct}%</span>
                  </div>
                </div>

                {item.note && (
                  <p className="text-[11px] text-[#6B8586] dark:text-[#7E9B9C] bg-[#F4F8F8] dark:bg-[#0D1A1C] rounded-xl px-3 py-1.5">
                    {item.note}
                  </p>
                )}

                {/* Expandable payment history */}
                {item.payments.length > 0 && (
                  <div className="border-t border-[#EDF4F4] dark:border-[#1B3134] pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistoryIds((prev) => ({
                          ...prev,
                          [item.id]: !prev[item.id],
                        }))
                      }
                      className="w-full flex items-center justify-between text-[11px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] cursor-pointer py-1"
                    >
                      <span>Riwayat Pembayaran ({item.payments.length})</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {isExpanded && (
                      <div className="mt-1.5 space-y-1.5">
                        {item.payments.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 text-[11px] bg-[#F7FAFA] dark:bg-[#0D1A1C] rounded-xl px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                                Rp {formatRupiah(p.amount)}
                              </p>
                              <p className="text-[10px] text-[#6B8586] truncate">
                                {format(new Date(p.paidAt), "dd MMM yyyy", {
                                  locale: idLocale,
                                })}
                                {p.accountName ? ` • ${p.accountName}` : ""}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setCancellingPayment({ debt: item, payment: p })
                              }
                              title="Batalkan pembayaran"
                              className="p-1.5 rounded-lg text-[#6B8586] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDF4F4] dark:border-[#1B3134]">
                  <button
                    type="button"
                    onClick={() => setDeletingDebt(item)}
                    title="Hapus data"
                    className="p-2 rounded-xl text-[#5C7677] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  {item.remainingAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => openPayModal(item)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-extrabold shadow-xs hover:brightness-110 active:scale-95 transition-all cursor-pointer ${
                        item.type === "RECEIVABLE"
                          ? "bg-gradient-to-r from-[#0B6A6D] to-[#128684]"
                          : "bg-gradient-to-r from-[#F97316] to-[#FB923C]"
                      }`}
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      {item.type === "RECEIVABLE" ? "Terima Bayar" : "Bayar Hutang"}
                    </button>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Add Debt Modal */}
      {mounted &&
        isAddOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#051819]/65 backdrop-blur-sm"
              onClick={() => setIsAddOpen(false)}
            />
            <div className="relative z-10 w-full max-w-md rounded-[28px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]">
              <div
                className={`px-5 py-4 text-white flex items-center justify-between ${
                  formType === "PAYABLE"
                    ? "bg-gradient-to-br from-[#F97316] to-[#FB923C]"
                    : "bg-gradient-to-br from-[#0B6A6D] to-[#128684]"
                }`}
              >
                <div>
                  <h2 className="text-base font-black">
                    {formType === "RECEIVABLE" ? "Catat Piutang Baru" : "Catat Hutang Baru"}
                  </h2>
                  <p className="text-[11px] text-white/80">
                    {formType === "RECEIVABLE"
                      ? "Orang lain meminjam uang ke Anda"
                      : "Anda meminjam uang ke orang lain"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form noValidate onSubmit={handleSaveDebt} className="p-5 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639]">
                  <button
                    type="button"
                    onClick={() => setFormType("RECEIVABLE")}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      formType === "RECEIVABLE"
                        ? "bg-white dark:bg-[#14292B] text-[#0B6A6D] dark:text-[#55E3A8] shadow-xs"
                        : "text-[#6B8586]"
                    }`}
                  >
                    Piutang (Orang Pinjam)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormType("PAYABLE")}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      formType === "PAYABLE"
                        ? "bg-white dark:bg-[#2A180E] text-orange-600 dark:text-orange-300 shadow-xs"
                        : "text-[#6B8586]"
                    }`}
                  >
                    Hutang (Saya Pinjam)
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                    {formType === "RECEIVABLE" ? "Nama Peminjam" : "Pinjam Dari"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={personName}
                    onChange={(e) => {
                      setPersonName(e.target.value);
                      if (formErrors.personName) setFormErrors((p) => ({ ...p, personName: "" }));
                    }}
                    placeholder="Contoh: Budi, Kakak, Teman Kantor"
                    className={`w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none ${
                      formErrors.personName ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                    }`}
                  />
                  {formErrors.personName && (
                    <p className="text-[11px] font-semibold text-rose-500">{formErrors.personName}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Nominal (Rp) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={amount}
                      onChange={(e) => {
                        setAmount(formatRupiah(e.target.value));
                        if (formErrors.amount) setFormErrors((p) => ({ ...p, amount: "" }));
                      }}
                      placeholder="0"
                      className={`w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none ${
                        formErrors.amount ? "border-rose-500" : "border-[#DCEAEA] dark:border-[#1E3639]"
                      }`}
                    />
                    {formErrors.amount && (
                      <p className="text-[11px] font-semibold text-rose-500">{formErrors.amount}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Anggota <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={memberId}
                      onChange={(e) => setMemberId(e.target.value)}
                      className="w-full px-3 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 p-3.5 rounded-2xl bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639]">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={affectBalance}
                      onChange={(e) => setAffectBalance(e.target.checked)}
                      className="w-4 h-4 accent-[#0B6A6D] rounded"
                    />
                    <span className="text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3]">
                      {formType === "RECEIVABLE"
                        ? "Potong saldo rekening sekarang"
                        : "Tambah ke saldo rekening sekarang"}
                    </span>
                  </label>
                  <p className="text-[10.5px] text-[#6B8586] dark:text-[#86A4A5] pl-6">
                    Matikan jika ini hanya catatan lama sebelum memakai FinTrack.
                  </p>

                  {affectBalance && (
                    <div className="pt-1">
                      <select
                        value={accountId}
                        onChange={(e) => {
                          setAccountId(e.target.value);
                          if (formErrors.accountId) setFormErrors((p) => ({ ...p, accountId: "" }));
                        }}
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] rounded-xl text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                      >
                        <option value="">Pilih Rekening</option>
                        {filteredAccounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} (Rp {formatRupiah(a.balance)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Jatuh Tempo <span className="opacity-70">(Opsional)</span>
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Catatan <span className="opacity-70">(Opsional)</span>
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Opsional"
                      className="w-full px-3 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingAdd}
                  className={`w-full py-3.5 rounded-2xl text-white font-black text-sm shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer ${
                    formType === "PAYABLE"
                      ? "bg-gradient-to-r from-[#F97316] to-[#FB923C]"
                      : "bg-gradient-to-r from-[#0B6A6D] to-[#128684]"
                  }`}
                >
                  {submittingAdd ? "Menyimpan..." : "Simpan Catatan"}
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Payment Modal */}
      {mounted &&
        payingDebt &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#051819]/65 backdrop-blur-sm"
              onClick={() => setPayingDebt(null)}
            />
            <div className="relative z-10 w-full max-w-md rounded-[28px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl overflow-hidden">
              <div
                className={`px-5 py-4 text-white flex items-center justify-between ${
                  payingDebt.type === "PAYABLE"
                    ? "bg-gradient-to-br from-[#F97316] to-[#FB923C]"
                    : "bg-gradient-to-br from-[#0B6A6D] to-[#128684]"
                }`}
              >
                <div>
                  <h2 className="text-base font-black">
                    {payingDebt.type === "RECEIVABLE"
                      ? `Terima dari ${payingDebt.personName}`
                      : `Bayar ke ${payingDebt.personName}`}
                  </h2>
                  <p className="text-[11px] text-white/80">
                    Sisa: Rp {formatRupiah(payingDebt.remainingAmount)} (bisa dicicil)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayingDebt(null)}
                  className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form noValidate onSubmit={handlePayDebt} className="p-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                    Nominal (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={payAmount}
                    onChange={(e) => {
                      setPayAmount(formatRupiah(e.target.value));
                      if (payErrors.amount) setPayErrors((p) => ({ ...p, amount: "" }));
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
                    {payingDebt.type === "RECEIVABLE"
                      ? "Masuk ke Rekening"
                      : "Bayar Dari Rekening"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={payAccountId}
                    onChange={(e) => {
                      setPayAccountId(e.target.value);
                      if (payErrors.accountId) setPayErrors((p) => ({ ...p, accountId: "" }));
                    }}
                    className="w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                  >
                    <option value="">Pilih rekening</option>
                    {filteredPayAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (Rp {formatRupiah(a.balance)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Tanggal <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full px-3 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                      Catatan <span className="opacity-70">(Opsional)</span>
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
                  className={`w-full py-3.5 rounded-2xl text-white font-black text-sm shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer ${
                    payingDebt.type === "PAYABLE"
                      ? "bg-gradient-to-r from-[#F97316] to-[#FB923C]"
                      : "bg-gradient-to-r from-[#0B6A6D] to-[#128684]"
                  }`}
                >
                  {submittingPay ? "Memproses..." : "Konfirmasi"}
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}

      <ConfirmationModal
        isOpen={Boolean(deletingDebt)}
        onClose={() => setDeletingDebt(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Data Hutang / Piutang?"
        message={`Catatan "${deletingDebt?.personName || ""}" beserta riwayat transaksi saldonya akan dihapus dan saldo rekening akan disesuaikan kembali.`}
        confirmText="Ya, Hapus"
        variant="danger"
      />

      <ConfirmationModal
        isOpen={Boolean(cancellingPayment)}
        onClose={() => setCancellingPayment(null)}
        onConfirm={handleConfirmCancelPayment}
        title="Batalkan Pembayaran?"
        message={`Pembayaran sebesar Rp ${formatRupiah(cancellingPayment?.payment.amount || 0)} akan dibatalkan dan saldo rekening dikembalikan.`}
        confirmText="Ya, Batalkan"
        variant="warning"
      />
    </div>
  );
}
