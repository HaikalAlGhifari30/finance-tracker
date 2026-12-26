"use client";

import { useState, useTransition, useEffect } from "react";
import { X, Loader2, Target, Trophy, CalendarClock, Sparkles } from "lucide-react";
import { addGoal, updateGoal } from "@/app/actions/goals";
import { formatRupiah } from "@/lib/format";
import { addMonthsToDate, getRemainingMonths, getStartOfNextMonth, formatShortMonthYearId } from "@/lib/goal-plan";
import { createPortal } from "react-dom";
import { toast } from "sonner";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialData?: any;
}

export default function GoalModal({ isOpen, onClose, initialData }: Props) {
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [isMonthlyPlanActive, setIsMonthlyPlanActive] = useState(false);
  const [planMode, setPlanMode] = useState<"DYNAMIC" | "FIXED">("DYNAMIC");
  const [startTiming, setStartTiming] = useState<"THIS_MONTH" | "NEXT_MONTH">("THIS_MONTH");
  const [durationMonths, setDurationMonths] = useState("12");
  const [targetDateStr, setTargetDateStr] = useState("");
  const [manualMonthlyAmount, setManualMonthlyAmount] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      setName(initialData.name);
      setTargetAmount(Number(initialData.targetAmount).toLocaleString("id-ID"));
      setIsMonthlyPlanActive(Boolean(initialData.isMonthlyPlanActive));
      setPlanMode(initialData.planMode === "FIXED" ? "FIXED" : "DYNAMIC");
      const now = new Date();
      let isNextMonthStart = false;
      let anchor = now;
      if (initialData.planStartDate) {
        const s = new Date(initialData.planStartDate);
        if (
          !Number.isNaN(s.getTime()) &&
          (s.getFullYear() > now.getFullYear() ||
            (s.getFullYear() === now.getFullYear() && s.getMonth() > now.getMonth()))
        ) {
          isNextMonthStart = true;
          anchor = s;
        }
      }
      setStartTiming(isNextMonthStart ? "NEXT_MONTH" : "THIS_MONTH");
      if (initialData.targetDate) {
        const d = new Date(initialData.targetDate);
        if (!Number.isNaN(d.getTime())) {
          setTargetDateStr(d.toISOString().slice(0, 10));
          setDurationMonths(String(Math.max(1, getRemainingMonths(anchor, d))));
        }
      } else {
        const defaultDate = addMonthsToDate(anchor, 12);
        setTargetDateStr(defaultDate.toISOString().slice(0, 10));
        setDurationMonths("12");
      }
      setManualMonthlyAmount(
        initialData.manualMonthlyAmount
          ? Number(initialData.manualMonthlyAmount).toLocaleString("id-ID")
          : ""
      );
    } else {
      setName("");
      setTargetAmount("");
      setIsMonthlyPlanActive(false);
      setPlanMode("DYNAMIC");
      setStartTiming("THIS_MONTH");
      const defaultDate = addMonthsToDate(new Date(), 12);
      setTargetDateStr(defaultDate.toISOString().slice(0, 10));
      setDurationMonths("12");
      setManualMonthlyAmount("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const cleanTargetAmount = Number(targetAmount.replace(/\D/g, "")) || 0;
  const currentGoalBalance = Number(initialData?.balance || 0);
  const remainingTargetPreview = Math.max(0, cleanTargetAmount - currentGoalBalance);
  const parsedMonths = Math.max(1, parseInt(durationMonths, 10) || 1);
  const cleanManualMonthly = Number(manualMonthlyAmount.replace(/\D/g, "")) || 0;

  const dynamicPreviewMonthly =
    remainingTargetPreview > 0 ? Math.ceil(remainingTargetPreview / parsedMonths) : 0;
  const fixedPreviewMonths =
    cleanManualMonthly > 0 && remainingTargetPreview > 0
      ? Math.ceil(remainingTargetPreview / cleanManualMonthly)
      : null;

  const getAnchorDate = (timing: "THIS_MONTH" | "NEXT_MONTH" = startTiming) =>
    timing === "NEXT_MONTH" ? getStartOfNextMonth(new Date()) : new Date();

  const applyDurationMonths = (monthsVal: number, timing: "THIS_MONTH" | "NEXT_MONTH" = startTiming) => {
    const safeMonths = Math.max(1, Math.min(600, monthsVal));
    setDurationMonths(String(safeMonths));
    setTargetDateStr(addMonthsToDate(getAnchorDate(timing), safeMonths).toISOString().slice(0, 10));
  };

  const handleStartTimingChange = (nextTiming: "THIS_MONTH" | "NEXT_MONTH") => {
    setStartTiming(nextTiming);
    if (planMode === "DYNAMIC") {
      applyDurationMonths(parsedMonths, nextTiming);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Silakan isi nama goal / tujuan terlebih dahulu");
      return;
    }
    const cleanAmount = Number(targetAmount.replace(/\D/g, ""));
    if (!targetAmount || !cleanAmount || isNaN(cleanAmount) || cleanAmount <= 0) {
      toast.error("Silakan isi target nominal (Rp) dengan benar");
      return;
    }

    if (isMonthlyPlanActive && planMode === "DYNAMIC" && !targetDateStr) {
      toast.error("Silakan tentukan durasi atau tanggal target");
      return;
    }
    if (isMonthlyPlanActive && planMode === "FIXED" && cleanManualMonthly <= 0) {
      toast.error("Silakan isi nominal target nabung per bulan");
      return;
    }

    const planPayload = {
      isMonthlyPlanActive,
      planMode,
      planStartDate:
        startTiming === "NEXT_MONTH"
          ? getStartOfNextMonth(new Date()).toISOString()
          : null,
      targetDate: targetDateStr ? new Date(`${targetDateStr}T12:00:00`).toISOString() : null,
      manualMonthlyAmount: cleanManualMonthly > 0 ? cleanManualMonthly : null,
    };

    startTransition(async () => {
      const res = initialData 
        ? await updateGoal(initialData.id, name, cleanAmount, planPayload)
        : await addGoal(name, cleanAmount, planPayload);
        
      if (res.error) {
        toast.error(res.error);
      } else {
        setName("");
        setTargetAmount("");
        toast.success(initialData ? "Goal berhasil diperbarui!" : "Goal baru berhasil ditambahkan!");
        onClose();
      }
    });
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTargetAmount(formatRupiah(e.target.value));
  };

  const content = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-[8px] animate-in fade-in duration-300" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white dark:bg-[#101E20] rounded-[32px] md:rounded-[40px] shadow-2xl overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] animate-in zoom-in-95 duration-200">
        <div className="p-6 md:p-8 border-b border-[#E4EFEF] dark:border-[#1B3134] flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/30">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-[#0B6A6D] to-[#158F8C] text-white shadow-md shadow-teal-900/20">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
                <h3 className="font-black text-xl text-gray-900 dark:text-gray-100 tracking-tight">{initialData ? 'Edit Goal' : 'Tambah Goal'}</h3>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-0.5">{initialData ? 'Perbarui Target Finansial Anda' : 'Tentukan Target Finansial Anda'}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-6 md:p-10 space-y-6 md:space-y-8 text-left">
          <div className="space-y-4 md:space-y-6">
            <div className="space-y-2">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest px-1">Nama Goal / Tujuan</label>
              <div className="relative">
                <input 
                  type="text" 
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="cth: Tabungan Nikah, Beli HP, Dana Darurat..."
                  className="w-full pl-12 pr-6 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-bold text-sm"
                />
                <Target className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest px-1">Target Nominal (Rp)</label>
              <div className="relative">
                <input 
                  type="text" 
                  required
                  value={targetAmount}
                  onChange={handleAmountChange}
                  placeholder="0"
                  className="w-full pl-12 pr-6 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-black text-xl text-[#0B6A6D] dark:text-[#55E3A8] tabular-nums"
                />
                <div className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-[#0B6A6D] dark:text-[#55E3A8] text-sm">Rp</div>
              </div>
            </div>

            {/* Optional Monthly Savings Plan Toggle */}
            <div className="rounded-[22px] border border-[#DCEAEA] dark:border-[#1E3639] bg-[#F7FAFA] dark:bg-[#0D1A1C] p-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] shrink-0">
                    <CalendarClock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
                      Patokan Nabung Bulanan
                    </p>
                    <p className="text-[10px] font-medium text-[#6B8586] dark:text-[#86A4A5] leading-tight mt-0.5">
                      {isMonthlyPlanActive ? "Aktif — bisa dimatikan kapan saja" : "Nonaktif — menabung bebas tanpa patokan"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isMonthlyPlanActive}
                  onClick={() => setIsMonthlyPlanActive(!isMonthlyPlanActive)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                    isMonthlyPlanActive ? "bg-[#0B6A6D] dark:bg-[#169C98]" : "bg-[#CBDADA] dark:bg-[#223B3E]"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                      isMonthlyPlanActive ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {isMonthlyPlanActive && (
                <div className="space-y-3 pt-2 border-t border-[#E4EFEF] dark:border-[#1B3134]">
                  <div>
                    <label className="text-[10px] font-bold text-[#6B8586] block mb-1.5">Mulai Hitung Dari</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleStartTimingChange("THIS_MONTH")}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                          startTiming === "THIS_MONTH"
                            ? "bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] border-[#0B6A6D]/40"
                            : "bg-white dark:bg-[#101E20] text-[#5C7677] dark:text-[#86A4A5] border-[#DCEAEA] dark:border-[#1E3639]"
                        }`}
                      >
                        Bulan Ini ({formatShortMonthYearId(new Date())})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartTimingChange("NEXT_MONTH")}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                          startTiming === "NEXT_MONTH"
                            ? "bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] border-[#0B6A6D]/40"
                            : "bg-white dark:bg-[#101E20] text-[#5C7677] dark:text-[#86A4A5] border-[#DCEAEA] dark:border-[#1E3639]"
                        }`}
                      >
                        Bulan Depan ({formatShortMonthYearId(getStartOfNextMonth(new Date()))})
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPlanMode("DYNAMIC")}
                      className={`px-3 py-2 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                        planMode === "DYNAMIC"
                          ? "bg-[#0B6A6D] text-white border-[#0B6A6D]"
                          : "bg-white dark:bg-[#101E20] text-[#5C7677] dark:text-[#86A4A5] border-[#DCEAEA] dark:border-[#1E3639]"
                      }`}
                    >
                      Dinamis (Bagi Bulan)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanMode("FIXED")}
                      className={`px-3 py-2 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                        planMode === "FIXED"
                          ? "bg-[#0B6A6D] text-white border-[#0B6A6D]"
                          : "bg-white dark:bg-[#101E20] text-[#5C7677] dark:text-[#86A4A5] border-[#DCEAEA] dark:border-[#1E3639]"
                      }`}
                    >
                      Manual (Tetap/Bulan)
                    </button>
                  </div>

                  {planMode === "DYNAMIC" ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {[6, 12, 24, 36].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => applyDurationMonths(m)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all cursor-pointer ${
                              parsedMonths === m
                                ? "bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] border-[#0B6A6D]/40"
                                : "bg-white dark:bg-[#101E20] text-[#6B8586] border-[#DCEAEA] dark:border-[#1E3639]"
                            }`}
                          >
                            {m} Bulan
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-[#6B8586] block mb-1">Durasi (Bulan)</label>
                          <input
                            type="number"
                            min={1}
                            max={600}
                            value={durationMonths}
                            onChange={(e) => {
                              setDurationMonths(e.target.value);
                              const n = parseInt(e.target.value, 10);
                              if (n >= 1) {
                                setTargetDateStr(addMonthsToDate(getAnchorDate(), n).toISOString().slice(0, 10));
                              }
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-[#6B8586] block mb-1">Target Tanggal</label>
                          <input
                            type="date"
                            value={targetDateStr}
                            onChange={(e) => {
                              setTargetDateStr(e.target.value);
                              const d = new Date(`${e.target.value}T12:00:00`);
                              if (!Number.isNaN(d.getTime())) {
                                setDurationMonths(String(Math.max(1, getRemainingMonths(getAnchorDate(), d))));
                              }
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] outline-none"
                          />
                        </div>
                      </div>

                      {cleanTargetAmount > 0 && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] text-[11px] font-bold">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Patokan awal: <strong>Rp {dynamicPreviewMonthly.toLocaleString("id-ID")} / bulan</strong> (otomatis menyesuaikan tiap bulan)
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-[#6B8586] block">Target Nabung per Bulan (Rp)</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={manualMonthlyAmount}
                          onChange={(e) => setManualMonthlyAmount(formatRupiah(e.target.value))}
                          placeholder="cth: 1.000.000"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-sm font-black text-[#0B6A6D] dark:text-[#55E3A8] outline-none tabular-nums"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-[#0B6A6D] dark:text-[#55E3A8]">Rp</span>
                      </div>
                      {fixedPreviewMonths !== null && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] text-[11px] font-bold">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>Estimasi tercapai dalam <strong>±{fixedPreviewMonths} bulan</strong></span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row gap-3 md:gap-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-4 md:py-5 rounded-[20px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] font-black text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all active:scale-95 text-[10px] md:text-[11px] uppercase tracking-widest"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-[1.5] bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-black py-4 md:py-5 rounded-[20px] md:rounded-[24px] shadow-lg shadow-teal-900/20 disabled:opacity-70 transition-all active:scale-95 flex items-center justify-center text-[10px] md:text-[11px] uppercase tracking-widest cursor-pointer"
            >
              {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : (initialData ? "Simpan Perubahan" : "Simpan Goal")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
