"use client";

import { useState, useEffect, useTransition, useMemo, useRef } from "react";
import { X, Loader2, CreditCard, Calendar, Tag, FileText, Banknote, Award, Wallet, Target, Trophy, ChevronDown, Mic, MicOff, AlertCircle, CheckCircle2, PenLine, ArrowLeft } from "lucide-react";
import { addTransaction, updateTransaction } from "@/app/actions/transactions";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { formatRupiah, unformatRupiah } from "@/lib/format";
import { getBudgetPeriod, getCategoryExpensesForPeriod } from "@/app/actions/budget";
import { parseIndonesianVoiceExpense } from "@/lib/voice-expense-parser";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  initialData?: any;
  categories: any[];
  goals: any[];
  accounts: any[];
  totalSavings: number;
  members: any[];
  currentMember: string;
  initialStage?: "form" | "voice";
}

const isSaving = (name?: string) => name?.toLowerCase() === "tabungan";

export default function ExpenseModal({ isOpen, onClose, mode, initialData, categories, goals, accounts, totalSavings, members, currentMember, initialStage = "form" }: Props) {
  const [isPending, startTransition] = useTransition();
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [date, setDate] = useState(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    return new Date(now.getTime() - (offset * 60 * 1000)).toISOString().split('T')[0];
  });
  const [mounted, setMounted] = useState(false);
  const [budgetItems, setBudgetItems] = useState<any[]>([]);
  const [categoryExpenses, setCategoryExpenses] = useState<Record<string, number>>({});
  const [stage, setStage] = useState<"voice" | "form">("form");
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceMissingFields, setVoiceMissingFields] = useState<string[]>([]);
  const [voiceParsedDone, setVoiceParsedDone] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [voiceErrorMsg, setVoiceErrorMsg] = useState<string | null>(null);
  const [quickSentence, setQuickSentence] = useState("");

  const recognitionRef = useRef<any>(null);
  const skipAutoAccountRef = useRef(false);
  const sampleAccountName = useMemo(() => {
    const first = accounts[0]?.name?.trim();
    if (!first) return "BCA";
    return first.replace(/^bank\s+/i, "");
  }, [accounts]);

  const voiceExample = useMemo(() => {
    if (members.length > 1 && members[0]?.name) {
      return `${members[0].name} beli makan 50 ribu pakai ${sampleAccountName}`;
    }
    return `Beli makan 50 ribu pakai ${sampleAccountName}`;
  }, [members, sampleAccountName]);

  const voicePlaceholder = useMemo(() => {
    if (members.length > 1 && members[0]?.name) {
      return `Contoh: ${members[0].name} beli makan 50rb ${sampleAccountName}`;
    }
    return `Contoh: Beli makan 50rb ${sampleAccountName}`;
  }, [members, sampleAccountName]);

  // Filter out 'Tabungan' category to prevent conflicts with new logic
  const filteredCategories = useMemo(() => 
    categories.filter(c => c.name.toLowerCase() !== "tabungan"),
    [categories]
  );

  const fetchBudgetData = async (selectedDate: string, selectedMemberId: string) => {
    try {
      if (!selectedDate) return;
      
      const parts = selectedDate.split('-');
      const year = parts[0];
      const month = String(parseInt(parts[1], 10)); // e.g. "08" -> "8"
      
      const [initialPeriod, expenses] = await Promise.all([
        getBudgetPeriod(month, year, selectedMemberId || undefined),
        getCategoryExpensesForPeriod(month, year, selectedMemberId || undefined)
      ]);
      let period = initialPeriod;

      // If no member-specific budget found or no items, fallback to overall/null member budget
      if (!period || !period.items || period.items.length === 0) {
        const fallbackPeriod = await getBudgetPeriod(month, year);
        if (fallbackPeriod && fallbackPeriod.items && fallbackPeriod.items.length > 0) {
          period = fallbackPeriod;
        }
      }

      setBudgetItems(period?.items || []);
      setCategoryExpenses(expenses || {});
    } catch (error) {
      console.error("Error fetching budget data:", error);
    }
  };

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setSpeechSupported(Boolean(SpeechRec));
    }
    if (!isOpen) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsListening(false);
      return;
    }

    const nextStage = mode === "create" && initialStage === "voice" ? "voice" : "form";
    setStage(nextStage);
    setVoiceTranscript("");
    setVoiceMissingFields([]);
    setVoiceParsedDone(false);
    setVoiceErrorMsg(null);
    setQuickSentence("");
    skipAutoAccountRef.current = false;

    if (nextStage === "voice") {
      setTimeout(() => {
        handleToggleVoice();
      }, 150);
    }

    if (mode === "edit" && initialData) {
      skipAutoAccountRef.current = true;
      setAmount(formatRupiah(Number(initialData.amount)));
      setDescription(initialData.description || "");
      setCategoryId(initialData.categoryId || "");
      setAccountId(initialData.accountId ? initialData.accountId : "SAVINGS");
      setMemberId(initialData.memberId || "");
      const dStr = new Date(initialData.date).toISOString().split('T')[0];
      setDate(dStr);
    } else {
      setAmount("");
      setDescription("");
      setCategoryId(filteredCategories[0]?.id || "");
      const targetMember = currentMember !== "all" ? currentMember : (members[0]?.id || "");
      setMemberId(targetMember);
      
      const targetAccounts = accounts.filter(acc => acc.memberId === targetMember);
      const bcaAcc = targetAccounts.find(a => a.name.toLowerCase().includes("bca"));
      setAccountId(bcaAcc ? bcaAcc.id : (targetAccounts[0]?.id || ""));

      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const day = String(now.getDate()).padStart(2, "0");
      setDate(`${year}-${month}-${day}`);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && date) {
      fetchBudgetData(date, memberId);
    }
  }, [date, memberId, isOpen]);

  const filteredAccounts = accounts.filter(acc => acc.memberId === memberId);

  const effectiveAvailableBalance = useMemo(() => {
    if (!accountId) return 0;
    const prevAmount =
      mode === "edit" && initialData ? Number(initialData.amount) || 0 : 0;
    if (accountId === "SAVINGS") {
      const sameSource = mode === "edit" && initialData && !initialData.accountId;
      return totalSavings + (sameSource ? prevAmount : 0);
    }
    const selectedAcc = accounts.find((a) => a.id === accountId);
    if (!selectedAcc) return 0;
    const sameSource =
      mode === "edit" && initialData && initialData.accountId === accountId;
    return (selectedAcc.balance || 0) + (sameSource ? prevAmount : 0);
  }, [accountId, accounts, totalSavings, mode, initialData]);

  const insufficientBalanceWarning = useMemo(() => {
    const cleanAmount = Number(unformatRupiah(amount));
    if (!cleanAmount || isNaN(cleanAmount) || !accountId) return null;
    if (accountId === "SAVINGS") {
      if (cleanAmount > effectiveAvailableBalance) {
        return `Saldo Tabungan tidak mencukupi (Tersedia: Rp ${effectiveAvailableBalance.toLocaleString("id-ID")}).`;
      }
      return null;
    }
    const selectedAcc = accounts.find((a) => a.id === accountId);
    if (selectedAcc && cleanAmount > effectiveAvailableBalance) {
      return `Saldo ${selectedAcc.name} tidak mencukupi (Tersedia: Rp ${effectiveAvailableBalance.toLocaleString("id-ID")}).`;
    }
    return null;
  }, [amount, accountId, accounts, effectiveAvailableBalance]);

  useEffect(() => {
    if (!isOpen) return;
    if (skipAutoAccountRef.current) {
      skipAutoAccountRef.current = false;
      return;
    }
    if (memberId && accountId !== "SAVINGS") {
      if (filteredAccounts.length > 0 && !filteredAccounts.find(a => a.id === accountId)) {
        const bcaAcc = filteredAccounts.find(a => a.name.toLowerCase().includes("bca"));
        setAccountId(bcaAcc ? bcaAcc.id : filteredAccounts[0].id);
      } else if (filteredAccounts.length === 0) {
        setAccountId("SAVINGS");
      }
    } else if (!memberId) {
      setAccountId("");
    }
  }, [memberId, isOpen, accounts]);

  const applyVoiceTranscript = (transcriptText: string) => {
    const parsed = parseIndonesianVoiceExpense(transcriptText, {
      accounts,
      categories: filteredCategories,
      members,
    });

    // Auto-fill member if the user only has 1 member (single-user account)
    let resolvedMemberId = parsed.memberId;
    let resolvedMissing = [...parsed.missingFields];
    if (!resolvedMemberId && members.length === 1) {
      resolvedMemberId = members[0].id;
      resolvedMissing = resolvedMissing.filter((f) => f !== "Anggota");
    }

    setAmount(parsed.amount && parsed.amount > 0 ? formatRupiah(parsed.amount) : "");
    setDescription(parsed.description || "");
    setDate(parsed.date);
    setCategoryId(parsed.categoryId);

    // Prevent auto-filling account if voice did not mention an account
    if (resolvedMemberId && !parsed.accountId) {
      skipAutoAccountRef.current = true;
    }
    setMemberId(resolvedMemberId);
    setAccountId(parsed.accountId);
    setVoiceMissingFields(resolvedMissing);
    setVoiceParsedDone(true);
    setStage("form");
  };

  const handleToggleVoice = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListening(false);
      return;
    }

    const SpeechRec =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRec) {
      setSpeechSupported(false);
      toast.error("Browser ini belum mendukung input suara");
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = "id-ID";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      let latestTranscript = "";

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceTranscript("");
        setVoiceMissingFields([]);
        setVoiceParsedDone(false);
        setVoiceErrorMsg(null);
      };

      recognition.onresult = (event: any) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript + " ";
        }
        latestTranscript = combined.trim();
        setVoiceTranscript(latestTranscript);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        const errCode = event?.error || "unknown";
        if (errCode === "not-allowed") {
          const msg = "Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser.";
          setVoiceErrorMsg(msg);
          toast.error(msg);
        } else if (errCode === "service-not-allowed") {
          const msg = "Layanan dikte suara browser/perangkat belum aktif. Gunakan dikte keyboard atau ketik kalimat cepat di bawah.";
          setVoiceErrorMsg(msg);
          toast.error("Layanan suara tidak diizinkan oleh browser");
        } else if (errCode === "network") {
          const msg = "Layanan pengenalan suara browser butuh akses internet/Google Speech (tidak tersedia di browser ini). Anda tetap bisa pakai dikte keyboard HP/Mac atau ketik cepat di bawah.";
          setVoiceErrorMsg(msg);
          toast.error("Layanan suara browser tidak terjangkau (network)");
        } else if (errCode === "audio-capture") {
          const msg = "Mikrofon tidak ditemukan atau sedang dipakai aplikasi lain.";
          setVoiceErrorMsg(msg);
          toast.error(msg);
        } else if (errCode !== "no-speech" && errCode !== "aborted") {
          const msg = `Gagal merekam suara (${errCode}). Silakan coba lagi atau ketik cepat di bawah.`;
          setVoiceErrorMsg(msg);
          toast.error(`Gagal merekam suara (${errCode})`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        if (latestTranscript.trim()) {
          applyVoiceTranscript(latestTranscript.trim());
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      toast.error("Tidak dapat memulai mikrofon");
    }
  };

  const handleChooseManual = () => {
    setVoiceParsedDone(false);
    setVoiceMissingFields([]);
    setCategoryId(filteredCategories[0]?.id || "");
    const targetMember = currentMember !== "all" ? currentMember : (members[0]?.id || "");
    setMemberId(targetMember);
    const targetAccounts = accounts.filter(acc => acc.memberId === targetMember);
    const bcaAcc = targetAccounts.find(a => a.name.toLowerCase().includes("bca"));
    setAccountId(bcaAcc ? bcaAcc.id : (targetAccounts[0]?.id || ""));
    setStage("form");
  };

  const handleChooseVoice = () => {
    setVoiceTranscript("");
    setVoiceMissingFields([]);
    setVoiceParsedDone(false);
    setVoiceErrorMsg(null);
    setQuickSentence("");
    setStage("voice");
    setTimeout(() => {
      handleToggleVoice();
    }, 120);
  };

  if (!isOpen || !mounted) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAmount = Number(unformatRupiah(amount));
    if (!cleanAmount || isNaN(cleanAmount)) {
      toast.error("Nominal tidak valid");
      return;
    }
    if (!memberId) {
      toast.error("Harap pilih anggota");
      return;
    }
    if (!accountId) {
      toast.error("Harap pilih rekening / sumber dana");
      return;
    }
    if (!categoryId) {
      toast.error("Harap pilih kategori");
      return;
    }

    // Balance Validation
    if (accountId === "SAVINGS") {
      if (cleanAmount > effectiveAvailableBalance) {
        toast.error(`Saldo tabungan tidak mencukupi (Tersedia: Rp ${effectiveAvailableBalance.toLocaleString('id-ID')})`);
        return;
      }
    } else {
      const selectedAcc = accounts.find(a => a.id === accountId);
      if (selectedAcc && cleanAmount > effectiveAvailableBalance) {
        toast.error(`Saldo ${selectedAcc.name} tidak mencukupi (Tersedia: Rp ${effectiveAvailableBalance.toLocaleString('id-ID')})`);
        return;
      }
    }

    startTransition(async () => {
      const data = {
        amount: cleanAmount,
        categoryId,
        description,
        date,
        type: 'EXPENSE' as const,
        accountId: accountId === "SAVINGS" ? "" : accountId,
        goalId: accountId === "SAVINGS" ? (initialData?.goalId || undefined) : undefined,
        memberId
      };

      const res = mode === "create"
        ? await addTransaction(data)
        : await updateTransaction(initialData.id, data);

      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(mode === "create" ? "Pengeluaran berhasil dicatat" : "Data berhasil diupdate");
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
            <div className="p-2.5 md:p-4 rounded-[16px] md:rounded-[24px] bg-rose-600 text-white shadow-lg shadow-rose-500/20">
              <CreditCard className="w-4 h-4 md:w-6 md:h-6" />
            </div>
            <div>
              <h3 className="font-black text-base md:text-2xl text-gray-900 dark:text-gray-100 tracking-tight">
                {mode === "create" ? "Catat Pengeluaran" : "Edit Pengeluaran"}
              </h3>
              <p className="text-[9px] md:text-[10px] font-black text-gray-400 uppercase tracking-widest mt-0.5">Sistem Keuangan Terpadu</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-2 md:p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-2xl">
            <X className="w-5 h-5 md:w-7 md:h-7" />
          </button>
        </div>

        {stage === "voice" && mode === "create" && (
          <div className="p-6 md:p-9 flex flex-col items-center text-center space-y-5 overflow-y-auto pb-[max(1.75rem,env(safe-area-inset-bottom))]">
            <div className="w-full flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  try { recognitionRef.current?.stop(); } catch {}
                  setIsListening(false);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Tutup</span>
              </button>
              <button
                type="button"
                onClick={handleChooseManual}
                className="text-xs font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] hover:underline cursor-pointer"
              >
                Isi Manual
              </button>
            </div>

            {!speechSupported ? (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-xs font-semibold text-amber-800 dark:text-amber-200">
                Browser ini belum mendukung rekam suara langsung. Gunakan dikte keyboard di bawah atau pilih Isi Manual.
              </div>
            ) : (
              <div className="py-4 flex flex-col items-center space-y-4">
                <div className="relative flex items-center justify-center">
                  {isListening && (
                    <>
                      <span className="absolute w-32 h-32 rounded-full bg-rose-500/20 animate-ping" />
                      <span className="absolute w-28 h-28 rounded-full bg-rose-500/25 animate-pulse" />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    className={`relative z-10 w-24 h-24 rounded-full flex items-center justify-center text-white shadow-2xl transition-all cursor-pointer active:scale-95 ${
                      isListening
                        ? "bg-rose-600 shadow-rose-500/40 scale-105"
                        : "bg-gradient-to-br from-[#0B6A6D] to-[#128684] shadow-teal-600/30 hover:scale-105"
                    }`}
                    aria-label={isListening ? "Berhenti merekam" : "Mulai merekam suara"}
                  >
                    {isListening ? <MicOff className="w-10 h-10" /> : <Mic className="w-10 h-10" />}
                  </button>
                </div>

                <div className="space-y-1">
                  <p className="text-base md:text-lg font-black text-gray-900 dark:text-white">
                    {isListening ? "Silakan bicara..." : "Tap mikrofon untuk bicara"}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Contoh: &quot;{voiceExample}&quot;
                  </p>
                </div>

                {voiceTranscript && (
                  <div className="w-full max-w-sm p-3.5 rounded-2xl bg-[#F2F7F7] dark:bg-[#152628] border border-[#DCEAEA] dark:border-[#1E3639] text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]">
                    &ldquo;{voiceTranscript}&rdquo;
                  </div>
                )}
              </div>
            )}

            {voiceErrorMsg && (
              <div className="w-full p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 text-xs font-semibold text-rose-700 dark:text-rose-200 text-left">
                {voiceErrorMsg}
              </div>
            )}

            <div className="w-full pt-2 border-t border-[#E4EFEF] dark:border-[#1B3134] space-y-2">
              <p className="text-[11px] font-bold text-gray-400 text-left">
                Atau pakai dikte keyboard / ketik cepat:
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={quickSentence}
                  onChange={(e) => setQuickSentence(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && quickSentence.trim()) {
                      e.preventDefault();
                      setVoiceTranscript(quickSentence.trim());
                      applyVoiceTranscript(quickSentence.trim());
                    }
                  }}
                  placeholder={voicePlaceholder}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-[#DCEAEA] dark:border-[#1E3639] text-xs font-semibold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!quickSentence.trim()) return;
                    setVoiceTranscript(quickSentence.trim());
                    applyVoiceTranscript(quickSentence.trim());
                  }}
                  disabled={!quickSentence.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#0B6A6D] text-white text-xs font-black shrink-0 disabled:opacity-40 cursor-pointer"
                >
                  Proses
                </button>
              </div>
            </div>
          </div>
        )}

        {stage === "form" && (
        <form noValidate onSubmit={handleSubmit} className="p-5 md:p-10 space-y-4 md:space-y-6 text-left overflow-y-auto custom-scrollbar pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {mode === "create" && voiceParsedDone && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#5C7677] dark:text-[#86A4A5] truncate">
                  Hasil suara: &ldquo;{voiceTranscript}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={handleChooseVoice}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-[11px] font-extrabold shrink-0 cursor-pointer"
                >
                  <Mic className="w-3 h-3" />
                  <span>Rekam Ulang</span>
                </button>
              </div>

              {voiceMissingFields.length > 0 ? (
                <div className="flex items-start gap-2 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div className="text-xs leading-snug">
                    <p className="font-black">Data belum jelas, silakan lengkapi:</p>
                    <p className="font-semibold mt-0.5">
                      {voiceMissingFields.join(", ")} belum terdeteksi dari suara.
                    </p>
                  </div>
                </div>
              ) : !insufficientBalanceWarning ? (
                <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Semua data terdeteksi! Silakan cek kembali sebelum Simpan.</span>
                </div>
              ) : null}
            </div>
          )}

          {insufficientBalanceWarning && (
            <div className="flex items-start gap-2 p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <div className="text-xs leading-snug">
                <p className="font-black">Saldo tidak mencukupi</p>
                <p className="font-semibold mt-0.5">{insufficientBalanceWarning}</p>
              </div>
            </div>
          )}

          <div className="space-y-3.5 md:space-y-6">
            <div className="space-y-1.5 md:space-y-3">
              <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Jumlah Nominal (Rp)</label>
              <div className="relative group">
                <div className="absolute left-4 md:left-6 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none z-10">
                  <Banknote className="hidden sm:block w-7 h-7 text-gray-300 group-hover:text-rose-400 transition-colors" />
                  <span className="font-black text-base md:text-2xl text-rose-500 group-focus-within:text-rose-600 transition-colors">Rp</span>
                </div>
                <input
                  type="text"
                  required
                  value={amount}
                  onChange={handleAmountChange}
                  placeholder="0"
                  className="w-full pl-14 sm:pl-24 pr-4 md:pr-8 py-3 md:py-5 rounded-[18px] md:rounded-[32px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-rose-500/50 transition-all font-black text-xl md:text-3xl text-rose-600 shadow-inner group-hover:border-rose-200 dark:group-hover:border-rose-800 no-spinner"
                />
              </div>
            </div>

            <div className="space-y-1.5 md:space-y-3">
              <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Anggota</label>
              <div className="relative group">
                <select
                  value={memberId}
                  required
                  onChange={(e) => setMemberId(e.target.value)}
                  className="w-full pl-11 pr-8 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-rose-500/50 transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm group-hover:border-rose-200 dark:group-hover:border-rose-800"
                >
                  <option value="" disabled className="bg-white dark:bg-[#101E20] text-gray-400">Pilih Anggota</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id} className="bg-white dark:bg-[#101E20] text-gray-900 dark:text-white font-bold">{m.name}</option>
                  ))}
                </select>
                <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {memberId && (
              <div className="space-y-1.5 md:space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Keluar dari rekening</label>
                <div className="relative group">
                  <select
                    value={accountId}
                    required
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full pl-11 pr-8 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500/50 transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm group-hover:border-emerald-200 dark:group-hover:border-emerald-800"
                  >
                    <option value="" disabled>Pilih Sumber Dana</option>
                    <optgroup label="Rekening Personal">
                      {filteredAccounts.map(acc => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} (Rp {acc.balance?.toLocaleString('id-ID') || 0})
                        </option>
                      ))}
                      {filteredAccounts.length === 0 && <option value="" disabled>Tidak ada rekening personal</option>}
                    </optgroup>
                    <optgroup label="Tabungan & Simpanan">
                      <option value="SAVINGS">
                        Tabungan (Rp {totalSavings.toLocaleString('id-ID')})
                      </option>
                    </optgroup>
                  </select>
                  <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-6">
              <div className="space-y-1.5 md:space-y-3">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Kategori</label>
                <div className="relative group">
                  <select
                    value={categoryId}
                    required
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full pl-11 pr-8 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-rose-500/50 transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm group-hover:border-rose-200 dark:group-hover:border-rose-800"
                  >
                    <option value="" disabled className="bg-white dark:bg-[#101E20] text-gray-400">Pilih Kategori</option>
                    {filteredCategories.map(cat => {
                      const budget = budgetItems.find(item => item.categoryId === cat.id);
                      let label = cat.name;
                      if (budget) {
                        const spent = categoryExpenses[cat.id] || 0;
                        const remaining = budget.amount - spent;
                        label += ` (Sisa: Rp ${remaining.toLocaleString('id-ID')})`;
                      }
                      return (
                        <option key={cat.id} value={cat.id}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                  <Tag className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
                
                {/* Budget Info & Live 80%/100% Alert Display */}
                {categoryId && budgetItems.length > 0 && (
                  <div className="mt-1.5 px-1">
                    {(() => {
                      const budget = budgetItems.find(item => item.categoryId === categoryId);
                      if (!budget || Number(budget.amount) <= 0) {
                        return <span className="text-[10px] text-gray-400 font-bold italic px-1">Belum ada alokasi dana</span>;
                      }

                      const budgetAmount = Number(budget.amount);
                      const baseSpent = categoryExpenses[categoryId] || 0;
                      const editOffset =
                        mode === "edit" && initialData?.categoryId === categoryId
                          ? Number(initialData.amount || 0)
                          : 0;
                      const inputAmount = Number(unformatRupiah(amount)) || 0;
                      const projectedSpent = Math.max(0, baseSpent - editOffset) + inputAmount;
                      const projectedRemaining = budgetAmount - projectedSpent;
                      const projectedPct = Math.round((projectedSpent / budgetAmount) * 100);
                      const isOver = projectedSpent >= budgetAmount;
                      const isWarning = !isOver && projectedPct >= 80;

                      return (
                        <div className="flex flex-col gap-1.5 w-full">
                          <div className="px-1 flex flex-col gap-0.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                {inputAmount > 0 ? "Sisa Setelah Ini:" : "Sisa Alokasi:"}
                              </span>
                              <span
                                className={`text-[10px] font-black tracking-tight tabular-nums ${
                                  isOver
                                    ? "text-rose-500"
                                    : isWarning
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                Rp {projectedRemaining.toLocaleString("id-ID")} ({projectedPct}%)
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden mt-0.5">
                              <div
                                className={`h-full transition-all duration-300 ${
                                  isOver
                                    ? "bg-rose-500"
                                    : isWarning
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                                }`}
                                style={{ width: `${Math.min(100, projectedPct)}%` }}
                              />
                            </div>
                          </div>

                          {(isOver || isWarning) && (
                            <div
                              className={`flex items-start gap-2 px-2.5 py-2 rounded-xl border text-[10.5px] leading-snug font-bold ${
                                isOver
                                  ? "bg-rose-50/90 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300"
                                  : "bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300"
                              }`}
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>
                                {isOver
                                  ? projectedRemaining < 0
                                    ? `Melebihi budget Rp ${Math.abs(projectedRemaining).toLocaleString("id-ID")} (${projectedPct}% terpakai).`
                                    : `Budget kategori ini tepat habis (100% terpakai).`
                                  : `Perhatian: budget kategori ini mencapai ${projectedPct}%, sisa Rp ${projectedRemaining.toLocaleString("id-ID")}.`}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 md:space-y-3">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Tanggal</label>
                <div className="relative group">
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full pl-11 pr-8 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-rose-500/50 transition-all font-bold text-xs md:text-sm group-hover:border-rose-200 dark:group-hover:border-rose-800"
                  />
                  <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="space-y-1.5 md:space-y-3">
              <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Keterangan Opsional</label>
              <div className="relative group">
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="cth: Makan siang, bayar kos, dll..."
                  className="w-full pl-11 pr-8 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-rose-500/50 transition-all font-medium text-xs md:text-sm group-hover:border-rose-200 dark:group-hover:border-rose-800"
                />
                <FileText className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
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
              disabled={isPending}
              className="flex-[1.5] bg-rose-500 hover:bg-rose-600 text-white font-black py-3 md:py-5 rounded-[16px] md:rounded-[28px] shadow-xl shadow-rose-500/30 disabled:opacity-70 transition-all active:scale-95 flex items-center justify-center text-[10px] md:text-[11px] uppercase tracking-[0.2em]"
            >
              {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : (mode === "create" ? "Konfirmasi" : "Simpan Perubahan")}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
