"use client";

import { useState, useEffect, useTransition, useMemo } from "react";

import { X, Loader2, Calendar, FileText, Banknote, Wallet, Target, ArrowRightLeft, ChevronDown, ArrowUpCircle, ArrowDownCircle, AlertCircle } from "lucide-react";
import { addTransaction } from "@/app/actions/transactions";
import { allocateSavings } from "@/app/actions/goals";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { formatRupiah, unformatRupiah } from "@/lib/format";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  mode: "SAVING" | "WITHDRAWAL" | "ALLOCATE";
  accounts: { id: string; name: string; balance: number; memberId?: string | null }[];
  goals: { id: string; name: string; balance: string | number }[];
  unallocatedSavings: number;
  members: { id: string; name: string }[];
  initialGoalId?: string;
  initialAmount?: number;
  initialDescription?: string;
}

export default function SavingsActionModal({ isOpen, onClose, mode, accounts, goals, unallocatedSavings, members, initialGoalId, initialAmount, initialDescription }: Props) {
  const [isPending, startTransition] = useTransition();
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [memberId, setMemberId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [goalId, setGoalId] = useState(""); // Destination Goal
  const [sourceGoalId, setSourceGoalId] = useState(""); // Source Goal
  const [fromBudget, setFromBudget] = useState(false); // Whether this saving should reduce budget allocation
  const [date, setDate] = useState(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    return new Date(now.getTime() - (offset * 60 * 1000)).toISOString().split('T')[0];
  });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!isOpen) return;

    setAmount(initialAmount && initialAmount > 0 ? formatRupiah(initialAmount) : "");
    setDescription(initialDescription || "");
    const targetMember = members[0]?.id || "";
    setMemberId(targetMember);
    const targetAccounts = accounts.filter(acc => acc.memberId === targetMember);
    const bcaAcc = targetAccounts.find(a => a.name.toLowerCase().includes("bca"));
    setAccountId(bcaAcc ? bcaAcc.id : (targetAccounts[0]?.id || ""));
    setGoalId(initialGoalId || ""); // Default to "Tabungan Umum" (Empty) or prefilled goal
    setSourceGoalId(""); // Default to "Tabungan Umum" (Empty)
    setFromBudget(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialGoalId, initialAmount, initialDescription]);

  const filteredAccounts = accounts.filter(acc => acc.memberId === memberId);

  const insufficientBalanceWarning = useMemo(() => {
    const cleanAmount = Number(unformatRupiah(amount));
    if (!cleanAmount || isNaN(cleanAmount)) return null;

    if (mode === "SAVING") {
      if (!accountId) return null;
      const selectedAcc = accounts.find((a) => a.id === accountId);
      if (selectedAcc && cleanAmount > (selectedAcc.balance || 0)) {
        return `Saldo ${selectedAcc.name} tidak mencukupi (Tersedia: Rp ${(selectedAcc.balance || 0).toLocaleString("id-ID")}).`;
      }
      return null;
    }

    if (mode === "WITHDRAWAL") {
      const available =
        goalId === ""
          ? unallocatedSavings
          : Number(goals.find((g) => g.id === goalId)?.balance || 0);
      if (cleanAmount > available) {
        const label = goalId === "" ? "Tabungan Umum" : goals.find((g) => g.id === goalId)?.name || "Goal";
        return `Saldo ${label} tidak mencukupi (Tersedia: Rp ${available.toLocaleString("id-ID")}).`;
      }
      return null;
    }

    if (mode === "ALLOCATE") {
      const available =
        sourceGoalId === ""
          ? unallocatedSavings
          : Number(goals.find((g) => g.id === sourceGoalId)?.balance || 0);
      if (cleanAmount > available) {
        const label = sourceGoalId === "" ? "Tabungan Umum" : goals.find((g) => g.id === sourceGoalId)?.name || "Goal asal";
        return `Saldo ${label} tidak mencukupi (Tersedia: Rp ${available.toLocaleString("id-ID")}).`;
      }
    }

    return null;
  }, [amount, mode, accountId, accounts, goalId, sourceGoalId, goals, unallocatedSavings]);

  useEffect(() => {
    if (!isOpen) return;
    if (memberId && filteredAccounts.length > 0) {
      const currentValid = filteredAccounts.find(a => a.id === accountId);
      if (!currentValid) {
        const bcaAcc = filteredAccounts.find(a => a.name.toLowerCase().includes("bca"));
        setAccountId(bcaAcc ? bcaAcc.id : filteredAccounts[0].id);
      }
    } else {
      setAccountId("");
    }
  }, [memberId, isOpen, accounts]);

  if (!isOpen || !mounted) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAmount = Number(unformatRupiah(amount));
    if (!cleanAmount || isNaN(cleanAmount)) {
      toast.error("Jumlah tidak valid");
      return;
    }
    if (mode === "ALLOCATE") {
      if (sourceGoalId === goalId) {
        toast.error("Goal asal dan tujuan tidak boleh sama");
        return;
      }
      // Balance Validation for ALLOCATE
      let availableBalance = 0;
      if (sourceGoalId === "") {
        availableBalance = unallocatedSavings;
      } else {
        const goal = goals.find(g => g.id === sourceGoalId);
        availableBalance = goal ? Number(goal.balance) : 0;
      }

      if (cleanAmount > availableBalance) {
        toast.error(`Saldo ${sourceGoalId === "" ? "Tabungan Umum" : "goal asal"} tidak mencukupi (Tersedia: Rp ${availableBalance.toLocaleString('id-ID')})`);
        return;
      }
    } else if (!accountId) {
      toast.error("Harap pilih rekening");
      return;
    }

    // Balance Validation
    if (mode === "SAVING") {
      const account = accounts.find(a => a.id === accountId);
      if (account && cleanAmount > account.balance) {
        toast.error(`Saldo rekening tidak mencukupi (Tersedia: Rp ${account.balance.toLocaleString('id-ID')})`);
        return;
      }
    } else if (mode === "WITHDRAWAL") {
      // Withdrawal check
      let availableBalance = 0;
      if (goalId === "") {
        // Unallocated savings
        availableBalance = unallocatedSavings;
      } else {
        const goal = goals.find(g => g.id === goalId);
        availableBalance = goal ? Number(goal.balance) : 0;
      }

      if (cleanAmount > availableBalance) {
        toast.error(`Saldo tabungan tidak mencukupi (Tersedia: Rp ${availableBalance.toLocaleString('id-ID')})`);
        return;
      }
    }

    startTransition(async () => {
      if (mode === "ALLOCATE") {
        const res = await allocateSavings(cleanAmount, goalId, sourceGoalId, description, date);
        if (res.error) {
          toast.error(res.error);
        } else {
          toast.success("Dana berhasil dipindahkan!");
          onClose();
        }
        return;
      }

      const data = {
        amount: cleanAmount,
        description,
        date: new Date(date).toISOString(),
        type: mode as "SAVING" | "WITHDRAWAL",
        accountId: accountId,
        destinationAccountId: mode === "WITHDRAWAL" ? accountId : undefined,
        goalId: goalId,
        memberId: memberId,
        fromBudget: mode === "SAVING" ? fromBudget : undefined,
      };

      if (mode === "WITHDRAWAL") {
        data.accountId = ""; // For withdrawal, accountId is null (Savings Pool)
        data.destinationAccountId = accountId; // destination is the bank account
      }

      const res = await addTransaction(data);

      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          mode === "SAVING" ? "Dana berhasil disimpan ke tabungan" :
            "Dana berhasil ditarik ke rekening"
        );
        onClose();
      }
    });
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAmount(formatRupiah(e.target.value));
  };

  const content = (
    <div className="fixed inset-0 z-[99999] flex items-end md:items-center justify-center md:p-4 text-left">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-[12px] animate-in fade-in duration-300" onClick={onClose} />

      <div className="relative w-full md:max-w-lg bg-white dark:bg-[#101E20] rounded-t-[32px] md:rounded-[48px] shadow-[0_40px_100px_rgba(0,0,0,0.5)] overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] animate-in slide-in-from-bottom md:zoom-in-95 duration-300 flex flex-col max-h-[85dvh] md:max-h-[90vh]">
        {/* Mobile drag handle */}
        <div className="md:hidden flex justify-center pt-3 pb-1">
          <div className="w-12 h-1.5 rounded-full bg-gray-300 dark:bg-gray-600/80" />
        </div>
        <div className="px-5 md:px-10 py-3.5 md:py-8 border-b border-[#E4EFEF] dark:border-[#1B3134] flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/30">
          <div className="flex items-center gap-3 md:gap-5">
            <div className={`p-2.5 md:p-4 rounded-[16px] md:rounded-[24px] transition-all duration-300 shadow-md ${
              mode === 'WITHDRAWAL' 
                ? 'bg-rose-600 text-white shadow-rose-500/20' 
                : 'bg-gradient-to-br from-[#0B6A6D] to-[#158F8C] text-white shadow-teal-900/20'
              }`}>
              {mode === 'SAVING' ? <ArrowUpCircle className="w-4 h-4 md:w-6 md:h-6" /> :
                mode === 'WITHDRAWAL' ? <ArrowDownCircle className="w-4 h-4 md:w-6 md:h-6" /> :
                  <ArrowRightLeft className="w-4 h-4 md:w-6 md:h-6" />}
            </div>
            <div>
              <h3 className="font-black text-base md:text-2xl text-gray-900 dark:text-gray-100 tracking-tight">
                {mode === "SAVING" ? "Menabung" : mode === "WITHDRAWAL" ? "Tarik Tabungan" : "Alokasikan Dana"}
              </h3>
              <p className="text-[9px] md:text-[10px] font-black text-gray-400 uppercase tracking-widest mt-0.5">
                {mode === "ALLOCATE" ? "Internal Tabungan" : "Pengelolaan Dana Goals"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-2 md:p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-2xl">
            <X className="w-5 h-5 md:w-7 md:h-7" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-5 md:p-10 space-y-4 md:space-y-6 overflow-y-auto custom-scrollbar pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {insufficientBalanceWarning && (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <div className="text-xs leading-snug">
                <p className="font-black">Saldo tidak mencukupi</p>
                <p className="font-semibold opacity-90 mt-0.5">{insufficientBalanceWarning}</p>
              </div>
            </div>
          )}
          <div className="space-y-3.5 md:space-y-6">
            <div className="space-y-1.5 md:space-y-3">
              <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Jumlah Nominal (Rp)</label>
              <div className="relative group">
                <div className="absolute left-4 md:left-6 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none z-10">
                  <Banknote className={`hidden sm:block w-7 h-7 text-[#8DA7A8] transition-colors ${mode === 'WITHDRAWAL' ? 'group-hover:text-rose-500' : 'group-hover:text-[#0B6A6D]'}`} />
                  <span className={`font-black text-base md:text-2xl transition-colors ${mode === 'WITHDRAWAL' ? 'text-rose-600 dark:text-rose-400' : 'text-[#0B6A6D] dark:text-[#55E3A8]'}`}>Rp</span>
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  value={amount}
                  onChange={handleAmountChange}
                  placeholder="0"
                  className={`w-full pl-14 sm:pl-24 pr-4 md:pr-8 py-3 md:py-5 rounded-[18px] md:rounded-[32px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] focus:outline-none transition-all font-black text-xl md:text-3xl tabular-nums ${mode === 'WITHDRAWAL' ? 'text-rose-600 dark:text-rose-400 focus:border-rose-500' : 'text-[#0B6A6D] dark:text-[#55E3A8] focus:border-[#0B6A6D] dark:focus:border-[#55E3A8]'}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6">
              {mode !== "ALLOCATE" && (
                <div className="space-y-3">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Pilih Anggota</label>
                  <div className="relative group">
                    <select
                      value={memberId}
                      required
                      onChange={(e) => setMemberId(e.target.value)}
                      className="w-full pl-12 pr-8 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm"
                    >
                      <option value="" disabled>Pilih Anggota</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                    <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              )}

              {mode === "ALLOCATE" ? (
                <div className="space-y-3">
                  <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Alokasi ke Target Goal</label>
                  <div className="relative group">
                    <select
                      value={goalId}
                      required
                      onChange={(e) => setGoalId(e.target.value)}
                      className="w-full pl-12 pr-8 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm"
                    >
                      <option value="" disabled>Pilih Target Goal</option>
                      {goals.map(goal => (
                        <option key={goal.id} value={goal.id}>{goal.name} (Saldo: Rp {Number(goal.balance).toLocaleString('id-ID')})</option>
                      ))}
                    </select>
                    <Target className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
                  </div>
                </div>
              ) : (
                <>
                  {memberId && (
                    <div className="space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">
                        Sumber Dana (Rekening)
                      </label>
                      <div className="relative group">
                        <select
                          value={accountId}
                          required
                          onChange={(e) => setAccountId(e.target.value)}
                          className="w-full pl-12 pr-8 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm"
                        >
                          <option value="" disabled>Pilih Rekening</option>
                          {filteredAccounts.map(acc => (
                            <option key={acc.id} value={acc.id}>{acc.name} (Rp {acc.balance.toLocaleString('id-ID')})</option>
                          ))}
                        </select>
                        <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">
                      {mode === 'SAVING' ? "Tujuan Tabungan (Goal) - Opsional" : "Pindahkan ke Goal"}
                    </label>
                    <div className="relative group">
                      <select
                        value={goalId}
                        onChange={(e) => setGoalId(e.target.value)}
                        className="w-full pl-12 pr-8 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm"
                      >
                        <option value="">
                          {mode === 'SAVING' ? "Tabungan Umum (Tanpa Alokasi)" : `Tabungan Umum (Pindahkan Balik)`}
                        </option>
                        {goals.map(goal => (
                          <option key={goal.id} value={goal.id}>{goal.name} (Saldo: Rp {Number(goal.balance).toLocaleString('id-ID')})</option>
                        ))}
                      </select>
                      <Target className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-3">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Keterangan</label>
              <div className="relative group">
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={mode === 'SAVING' ? "cth: Setoran bulanan..." : "cth: Tarik untuk kebutuhan..."}
                  className="w-full pl-12 pr-8 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-medium text-xs md:text-sm"
                />
                <FileText className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Tanggal</label>
              <div className="relative group">
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-12 pr-8 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-bold text-xs md:text-sm"
                />
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              </div>
            </div>

            {/* Toggle: Potong dari Budget Alokasi? (only for SAVING mode) */}
            {mode === 'SAVING' && (
              <button
                type="button"
                onClick={() => setFromBudget(v => !v)}
                className={`w-full flex items-center justify-between gap-4 px-5 py-4 rounded-[20px] border-2 transition-all duration-300 ${
                  fromBudget
                    ? 'border-[#0B6A6D]/40 bg-[#E9F7F5]/60 dark:bg-[#143032]/70'
                    : 'border-[#E4EFEF] dark:border-[#1B3134] bg-[#F7FAFA] dark:bg-[#0D1A1C]'
                }`}
              >
                <div className="text-left">
                  <p className="text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3]">
                    Potong dari Budget Alokasi?
                  </p>
                  <p className="text-[10px] text-[#6B8586] dark:text-[#86A4A5] font-medium mt-0.5">
                    {fromBudget
                      ? 'Tabungan ini akan mengurangi Budget Alokasi bulan ini'
                      : 'Tabungan dari pemasukan tambahan, tidak mempengaruhi budget'
                    }
                  </p>
                </div>
                <div className={`relative w-12 h-6 rounded-full transition-all duration-300 shrink-0 ${
                  fromBudget ? 'bg-[#0B6A6D]' : 'bg-[#D3E3E3] dark:bg-[#1E3538]'
                }`}>
                  <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all duration-300 ${
                    fromBudget ? 'left-[calc(100%-1.375rem)]' : 'left-0.5'
                  }`} />
                </div>
              </button>
            )}

          </div>

          <div className="pt-3 md:pt-6 flex flex-row gap-3 md:gap-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 md:py-5 rounded-[16px] md:rounded-[28px] border-2 border-[#E4EFEF] dark:border-[#1B3134] font-black text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all active:scale-95 text-[10px] md:text-[11px] uppercase tracking-[0.2em]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending || Boolean(insufficientBalanceWarning)}
              className={`flex-[1.5] text-white font-black py-3 md:py-5 rounded-[16px] md:rounded-[28px] shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 transition-all active:scale-95 flex items-center justify-center text-[10px] md:text-[11px] uppercase tracking-[0.2em] cursor-pointer ${
                mode === 'WITHDRAWAL' 
                  ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/25' 
                  : 'bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 shadow-teal-900/25'
              }`}
            >
              {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Konfirmasi Transaksi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}


