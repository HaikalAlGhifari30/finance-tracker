"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { X, Scale, Calendar, ArrowUpRight, ArrowDownRight, CheckCircle2, FileText } from "lucide-react";
import { toast } from "sonner";
import { adjustAccountBalance } from "@/app/actions/accounts";
import { formatRupiah, unformatRupiah } from "@/lib/format";
import { getAccountBrand } from "@/lib/constants";
import { useAnimatedMount } from "@/components/motion/useMotion";

export interface AdjustBalanceAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
  accountNumber?: string | null;
}

interface AdjustBalanceModalProps {
  account: AdjustBalanceAccount | null;
  onClose: () => void;
  onAdjusted: (newBalance: number) => void;
}

function getTodayLocalDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const NEGATIVE_PRESETS = [
  "Biaya admin bank",
  "Selisih uang tunai",
  "Biaya transfer / potongan",
  "Lupa catat pengeluaran",
];

const POSITIVE_PRESETS = [
  "Bunga bank / bagi hasil",
  "Cashback / bonus",
  "Selisih uang tunai",
  "Saldo awal rekening",
];

export default function AdjustBalanceModal({
  account,
  onClose,
  onAdjusted,
}: AdjustBalanceModalProps) {
  const { mounted, isExiting } = useAnimatedMount(Boolean(account), 200);
  const [cachedAccount, setCachedAccount] = useState<AdjustBalanceAccount | null>(account);
  const [actualBalanceStr, setActualBalanceStr] = useState(() =>
    account ? formatRupiah(String(Math.max(0, Math.round(account.balance)))) : ""
  );
  const [date, setDate] = useState(getTodayLocalDateStr);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (account && (account.id !== cachedAccount?.id || account.balance !== cachedAccount?.balance)) {
    setCachedAccount(account);
    setActualBalanceStr(formatRupiah(String(Math.max(0, Math.round(account.balance)))));
    setDate(getTodayLocalDateStr());
    setNote("");
  }

  const activeAccount = account ?? cachedAccount;

  useEffect(() => {
    if (!account) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [account, onClose]);

  const parsedActual = useMemo(() => {
    const raw = unformatRupiah(actualBalanceStr);
    if (raw === "") return null;
    const num = Number(raw);
    return Number.isFinite(num) ? num : null;
  }, [actualBalanceStr]);

  const diff = useMemo(() => {
    if (!activeAccount || parsedActual === null) return 0;
    return Math.round((parsedActual - activeAccount.balance) * 100) / 100;
  }, [activeAccount, parsedActual]);

  if (!mounted || !activeAccount || typeof document === "undefined") return null;

  const brand = getAccountBrand(activeAccount.name, activeAccount.type);
  const BrandIcon = brand.icon;
  const presets = diff < 0 ? NEGATIVE_PRESETS : POSITIVE_PRESETS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    if (parsedActual === null || parsedActual < 0) {
      toast.error("Masukkan nominal saldo sebenarnya yang valid");
      return;
    }
    if (diff === 0) {
      toast.error("Saldo sudah sama dengan catatan saat ini");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await adjustAccountBalance({
        accountId: activeAccount.id,
        actualBalance: parsedActual,
        date,
        note,
      });

      if (res.success) {
        const sign = diff > 0 ? "+" : "-";
        toast.success(
          `Saldo ${activeAccount.name} disesuaikan (${sign}Rp ${Math.abs(diff).toLocaleString("id-ID")})`
        );
        onAdjusted(parsedActual);
        onClose();
      } else {
        toast.error(res.error || "Gagal menyesuaikan saldo");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyesuaikan saldo");
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
      <div
        className={`fixed inset-0 bg-[#051819]/70 backdrop-blur-md ${
          isExiting ? "ft-backdrop-exit pointer-events-none" : "ft-backdrop-enter"
        }`}
        onClick={onClose}
      />
      <div
        className={`w-full max-w-md relative z-10 overflow-hidden rounded-[28px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl flex flex-col max-h-[90dvh] origin-center ${
          isExiting ? "ft-modal-exit pointer-events-none" : "ft-modal-enter"
        }`}
      >
        {/* Header */}
        <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {brand.logo ? (
              <div className="w-11 h-8 rounded-xl bg-white px-1.5 py-1 flex items-center justify-center shrink-0 shadow-sm">
                <img src={brand.logo} alt={activeAccount.name} className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <BrandIcon className="w-4 h-4 text-[#CCF669]" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-black text-white leading-tight truncate flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-[#CCF669] shrink-0" />
                <span>Sesuaikan Saldo</span>
              </h2>
              <p className="text-[11px] font-medium text-white/80 truncate">{activeAccount.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal penyesuaian saldo"
            className="w-8 h-8 rounded-full bg-white/15 border border-white/25 hover:bg-white/25 flex items-center justify-center text-white ft-press-sm shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
          {/* Current Balance Info */}
          <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
            <span className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
              Saldo Tercatat
            </span>
            <span className="text-sm font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
              Rp {activeAccount.balance.toLocaleString("id-ID")}
            </span>
          </div>

          {/* Target Actual Balance Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                Saldo Sebenarnya
              </label>
              {actualBalanceStr && (
                <button
                  type="button"
                  onClick={() => setActualBalanceStr("")}
                  className="text-[10.5px] font-bold text-[#0B6A6D] dark:text-[#55E3A8] hover:underline cursor-pointer"
                >
                  Kosongkan
                </button>
              )}
            </div>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-[#0B6A6D] dark:text-[#55E3A8]">
                Rp
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={actualBalanceStr}
                onChange={(e) => setActualBalanceStr(formatRupiah(e.target.value))}
                placeholder="0"
                required
                className="w-full pl-11 pr-4 py-3.5 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-black text-[#0F2324] dark:text-[#EAF3F3] text-lg tabular-nums"
              />
            </div>
            <p className="text-[10.5px] text-[#7A9596] dark:text-[#86A4A5] px-0.5">
              Masukkan saldo asli sesuai m-banking, e-wallet, atau uang di dompet saat ini.
            </p>
          </div>

          {/* Live Diff Preview */}
          {parsedActual !== null && (
            <div
              className={`p-3.5 rounded-2xl border flex items-start gap-3 transition-colors ${
                diff === 0
                  ? "bg-[#F4F8F8] dark:bg-[#0D1A1C] border-[#DCEAEA] dark:border-[#1E3639]"
                  : diff > 0
                  ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60"
                  : "bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  diff === 0
                    ? "bg-[#E4EFEF] dark:bg-[#172C2E] text-[#5C7677] dark:text-[#86A4A5]"
                    : diff > 0
                    ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300"
                }`}
              >
                {diff === 0 ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : diff > 0 ? (
                  <ArrowUpRight className="w-4 h-4" />
                ) : (
                  <ArrowDownRight className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5C7677] dark:text-[#86A4A5]">
                    Selisih Penyesuaian
                  </span>
                  <span
                    className={`text-sm font-black tabular-nums ${
                      diff === 0
                        ? "text-[#5C7677] dark:text-[#86A4A5]"
                        : diff > 0
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {diff === 0
                      ? "Rp 0"
                      : `${diff > 0 ? "+" : "-"}Rp ${Math.abs(diff).toLocaleString("id-ID")}`}
                  </span>
                </div>
                <p className="text-[11px] font-medium text-[#5C7677] dark:text-[#8FA8A9] mt-0.5 leading-snug">
                  {diff === 0
                    ? "Saldo sudah sesuai, ubah nominal di atas untuk melakukan penyesuaian."
                    : diff > 0
                    ? "Akan dicatat otomatis sebagai Pemasukan (Kategori: Penyesuaian)."
                    : "Akan dicatat otomatis sebagai Pengeluaran (Kategori: Penyesuaian)."}
                </p>
              </div>
            </div>
          )}

          {/* Date */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Tanggal Penyesuaian</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
            />
          </div>

          {/* Note + Quick Presets */}
          <div className="space-y-2">
            <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Catatan</span>
              <span className="font-semibold opacity-70">(Opsional)</span>
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Biaya admin bulanan, bunga bank..."
              className="w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
            />
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => {
                const isSelected = note === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNote(isSelected ? "" : preset)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition-all cursor-pointer active:scale-95 ${
                      isSelected
                        ? "border-[#0B6A6D] dark:border-[#55E3A8] bg-[#EBF6F6] dark:bg-[#153134] text-[#0B6A6D] dark:text-[#55E3A8]"
                        : "border-[#E4EFEF] dark:border-[#1B3134] bg-[#F7FAFA] dark:bg-[#0D1A1C] text-[#5C7677] dark:text-[#8FA8A9] hover:border-[#0E787B]/40"
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3.5 rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#142527] text-[#5C7677] dark:text-[#8DA9AA] font-extrabold text-xs uppercase tracking-wider hover:bg-[#F3F8F8] dark:hover:bg-[#1A2F31] transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || parsedActual === null || diff === 0}
              className="flex-[1.7] py-3.5 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-teal-900/25 hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Penyesuaian"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
