"use client";

import { useState, useEffect, useTransition, useMemo } from "react";
import { createPortal } from "react-dom";
import { X, Banknote, Calendar, FileText, Loader2, DollarSign, TrendingUp, TrendingDown, Info, Wallet, PiggyBank } from "lucide-react";
import { sellGoldAsset, type GoldFundingContext, type GoldFundingSource } from "@/app/actions/gold";
import { formatRupiah } from "@/lib/format";
import { toast } from "sonner";
import SlidingSegment from "@/components/motion/SlidingSegment";

interface SellGoldModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: any;
  members: any[];
  fundingContext: GoldFundingContext;
  onSuccess?: () => void;
}

export default function SellGoldModal({ isOpen, onClose, asset, members, fundingContext, onSuccess }: SellGoldModalProps) {
  const [mounted, setMounted] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [salePrice, setSalePrice] = useState("");
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState("");
  const [destinationType, setDestinationType] = useState<GoldFundingSource>("ACCOUNT");
  const [destinationAccountId, setDestinationAccountId] = useState("");
  const [destinationGoalId, setDestinationGoalId] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const sortedAccounts = useMemo(() => {
    const ownerId = asset?.memberId;
    return [...fundingContext.accounts].sort((a, b) => {
      const aMatch = ownerId && a.memberId === ownerId ? 0 : 1;
      const bMatch = ownerId && b.memberId === ownerId ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return b.balance - a.balance;
    });
  }, [fundingContext.accounts, asset?.memberId]);

  useEffect(() => {
    if (!isOpen || !asset) return;
    setSalePrice("");
    setSaleDate(new Date().toISOString().split("T")[0]);
    setNote("");
    const preferredAcc =
      fundingContext.accounts.find((a) => a.id === asset.accountId) ||
      sortedAccounts[0];
    setDestinationType(preferredAcc ? "ACCOUNT" : "NONE");
    setDestinationAccountId(preferredAcc?.id || "");
    setDestinationGoalId(asset.goalId || "");
  }, [isOpen, asset, fundingContext.accounts, sortedAccounts]);

  if (!isOpen || !mounted || !asset) return null;

  const rawSalePrice = Number(salePrice.replace(/[^0-9]/g, ""));
  const purchasePrice = Number(asset.purchasePrice || 0);
  const diff = rawSalePrice - purchasePrice;
  const isProfit = diff >= 0;

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSalePrice(formatRupiah(e.target.value));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!salePrice || isNaN(rawSalePrice) || rawSalePrice <= 0) {
      toast.error("Silakan masukkan harga jual (Rp) dengan benar.");
      return;
    }

    if (destinationType === "ACCOUNT" && !destinationAccountId) {
      toast.error("Silakan pilih rekening tujuan hasil penjualan.");
      return;
    }

    startTransition(async () => {
      const res = await sellGoldAsset(asset.id, {
        salePrice: rawSalePrice,
        saleDate,
        note,
        destinationType,
        destinationAccountId: destinationType === "ACCOUNT" ? destinationAccountId : undefined,
        destinationGoalId: destinationType === "SAVINGS" ? destinationGoalId || undefined : undefined,
      });

      if (res.success) {
        toast.success("Penjualan emas berhasil dicatat!");
        if (onSuccess) onSuccess();
        onClose();
      } else {
        toast.error(res.error || "Gagal mencatat penjualan emas");
      }
    });
  };

  const content = (
    <div className="fixed inset-0 z-[99999] flex items-end md:items-center justify-center md:p-4 text-left">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-[12px] animate-in fade-in duration-300" onClick={onClose} />

      <div className="relative w-full md:max-w-lg bg-white dark:bg-[#101E20] rounded-t-[32px] md:rounded-[48px] shadow-[0_40px_100px_rgba(0,0,0,0.5)] overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] animate-in slide-in-from-bottom md:zoom-in-95 duration-300 flex flex-col max-h-[85dvh] md:max-h-[90vh]">
        {/* Mobile drag handle */}
        <div className="md:hidden flex justify-center pt-3 pb-1">
          <div className="w-12 h-1.5 rounded-full bg-gray-300 dark:bg-gray-600/80" />
        </div>

        {/* Modal Header */}
        <div className="px-5 md:px-10 py-3.5 md:py-8 border-b border-[#E4EFEF] dark:border-[#1B3134] flex justify-between items-center bg-emerald-50/50 dark:bg-emerald-900/10">
          <div className="flex items-center gap-3 md:gap-5">
            <div className="p-2.5 md:p-4 rounded-[16px] md:rounded-[24px] bg-emerald-600 text-white shadow-lg shadow-emerald-500/20">
              <Banknote className="w-4 h-4 md:w-6 md:h-6" />
            </div>
            <div>
              <h3 className="font-black text-base md:text-2xl text-gray-900 dark:text-gray-100 tracking-tight">
                Jual Emas Physical
              </h3>
              <p className="text-[9px] md:text-[10px] font-black text-gray-400 uppercase tracking-widest mt-0.5">Catatan Penjualan & Histori</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-2 md:p-3 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-2xl">
            <X className="w-5 h-5 md:w-7 md:h-7" />
          </button>
        </div>

        {/* Form Body */}
        <form noValidate onSubmit={handleSubmit} autoComplete="off" className="p-5 md:p-10 space-y-4 md:space-y-6 text-left overflow-y-auto custom-scrollbar pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {/* Target Asset Summary Box */}
          <div className="p-4 bg-gray-50 dark:bg-gray-900/60 rounded-[20px] border border-[#E4EFEF] dark:border-[#1B3134] flex justify-between items-center">
            <div>
              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Aset Yang Dijual</p>
              <h4 className="font-black text-sm md:text-base text-gray-900 dark:text-gray-100 mt-0.5">
                {asset.productName || `${asset.type === 'LOGAM_MULIA' ? 'Logam Mulia' : 'Perhiasan'} ${asset.weight}g`}
              </h4>
              <p className="text-xs font-bold text-gray-500 dark:text-gray-400">
                Berat: {asset.weight} gram • Pemilik: {asset.memberName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Harga Beli</p>
              <p className="font-black text-sm text-amber-600">Rp {purchasePrice.toLocaleString("id-ID")}</p>
            </div>
          </div>

          <div className="space-y-3.5 md:space-y-5">
            {/* Harga Jual */}
            <div className="space-y-1.5 md:space-y-2">
              <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Harga Penjualan (Rp)</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-base text-emerald-600">Rp</span>
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="off"
                  name="gold_sell_price"
                  value={salePrice}
                  onChange={handlePriceChange}
                  placeholder="0"
                  className="w-full pl-14 pr-4 py-3.5 md:py-4 rounded-[18px] md:rounded-[28px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500/50 transition-all font-black text-xl md:text-2xl text-emerald-600"
                />
              </div>
            </div>

            {/* Difference / Gain-Loss Box */}
            {rawSalePrice > 0 && (
              <div className={`p-4 rounded-[20px] border flex items-center justify-between transition-all ${
                isProfit 
                  ? "bg-emerald-50/60 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-300"
                  : "bg-rose-50/60 dark:bg-rose-900/20 border-rose-200 dark:border-rose-800/40 text-rose-700 dark:text-rose-300"
              }`}>
                <div className="flex items-center gap-2">
                  {isProfit ? <TrendingUp className="w-5 h-5 text-emerald-500" /> : <TrendingDown className="w-5 h-5 text-rose-500" />}
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Estimasi Selisih</p>
                    <p className="text-xs font-bold">{isProfit ? "Keuntungan (Profit)" : "Kerugian (Loss)"}</p>
                  </div>
                </div>
                <p className="font-black text-base md:text-lg tracking-tight">
                  {isProfit ? "+" : ""}Rp {diff.toLocaleString("id-ID")}
                </p>
              </div>
            )}

            {/* Tanggal & Catatan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 md:space-y-2">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Tanggal Jual</label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500/50 transition-all font-bold text-xs md:text-sm"
                  />
                  <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5 md:space-y-2">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Catatan (Opsional)</label>
                <div className="relative">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="cth: Dijual ke toko emas..."
                    className="w-full pl-11 pr-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500/50 transition-all font-medium text-xs md:text-sm"
                  />
                  <FileText className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Tujuan Hasil Penjualan */}
            <div className="space-y-2.5 p-3.5 md:p-4 rounded-[20px] bg-[#F4F9F9] dark:bg-[#0D1A1C] border border-[#DCEAEA] dark:border-[#1B3134]">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <label className="text-[10px] md:text-[11px] font-black text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-[0.16em]">
                  Masukkan Hasil Jual Ke
                </label>
                {destinationType !== "NONE" && (
                  <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                    Saldo otomatis bertambah
                  </span>
                )}
              </div>

              <SlidingSegment<GoldFundingSource>
                variant="card"
                options={[
                  { key: "ACCOUNT", label: "Rekening", icon: <Wallet className="w-3.5 h-3.5 shrink-0" /> },
                  { key: "SAVINGS", label: "Tabungan", icon: <PiggyBank className="w-3.5 h-3.5 shrink-0" /> },
                  { key: "NONE", label: "Catat Saja", icon: <FileText className="w-3.5 h-3.5 shrink-0" /> },
                ]}
                value={destinationType}
                onChange={(next) => {
                  setDestinationType(next);
                  if (next === "ACCOUNT" && !destinationAccountId && sortedAccounts[0]) {
                    setDestinationAccountId(sortedAccounts[0].id);
                  }
                }}
              />

              {destinationType === "ACCOUNT" && (
                <select
                  value={destinationAccountId}
                  onChange={(e) => setDestinationAccountId(e.target.value)}
                  className="w-full px-3.5 py-2.5 md:py-3 rounded-2xl border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-emerald-500 font-bold text-xs md:text-sm cursor-pointer"
                >
                  <option value="">Pilih Rekening Tujuan</option>
                  {sortedAccounts.map((acc) => {
                    const ownerName = members.find((m) => m.id === acc.memberId)?.name;
                    return (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} {ownerName ? `(${ownerName})` : ""} — Rp {acc.balance.toLocaleString("id-ID")}
                      </option>
                    );
                  })}
                </select>
              )}

              {destinationType === "SAVINGS" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1 text-[10.5px]">
                    <span className="font-bold text-[#6B8586] dark:text-[#86A4A5]">
                      Total Seluruh Tabungan
                    </span>
                    <span className="font-black text-[#0B6A6D] dark:text-[#55E3A8] tabular-nums">
                      Rp {Math.max(0, fundingContext.totalSavingsPool).toLocaleString("id-ID")}
                    </span>
                  </div>
                  <select
                    value={destinationGoalId}
                    onChange={(e) => setDestinationGoalId(e.target.value)}
                    className="w-full px-3.5 py-2.5 md:py-3 rounded-2xl border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-emerald-500 font-bold text-xs md:text-sm cursor-pointer"
                  >
                    <option value="">
                      Dana Belum Dialokasikan — Rp {Math.max(0, fundingContext.unallocatedSavings).toLocaleString("id-ID")}
                    </option>
                    {fundingContext.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} — Rp {Math.max(0, g.balance).toLocaleString("id-ID")}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {destinationType === "NONE" && (
                <div className="flex items-start gap-2 text-[10.5px] text-amber-800 dark:text-amber-300 font-medium leading-relaxed px-0.5">
                  <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>Hanya dicatat sebagai histori penjualan emas tanpa menambah saldo rekening atau tabungan.</span>
                </div>
              )}
            </div>

          </div>

          {/* Action Buttons */}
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
              className="flex-[1.5] bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-black py-3 md:py-5 rounded-[16px] md:rounded-[28px] shadow-xl shadow-emerald-500/30 disabled:opacity-70 transition-all active:scale-95 flex items-center justify-center text-[10px] md:text-[11px] uppercase tracking-[0.2em]"
            >
              {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Konfirmasi Jual"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
