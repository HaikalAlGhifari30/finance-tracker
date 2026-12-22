"use client";

import { useState, useEffect, useTransition, useMemo } from "react";
import { createPortal } from "react-dom";
import { X, Award, Banknote, Calendar, FileText, Loader2, Sparkles, User, Tag, ShieldCheck, AlertCircle, Wallet, PiggyBank } from "lucide-react";
import { createGoldAsset, updateGoldAsset, type GoldFundingContext, type GoldFundingSource } from "@/app/actions/gold";
import { GoldCoinIcon, GoldRingIcon } from "@/components/icons/GoldAssetIcons";
import { formatRupiah, formatPurityPercentage } from "@/lib/format";
import { toast } from "sonner";
import SlidingSegment from "@/components/motion/SlidingSegment";

interface GoldModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: any[];
  fundingContext: GoldFundingContext;
  initialData?: any;
  onSuccess?: () => void;
}

export default function GoldModal({ isOpen, onClose, members, fundingContext, initialData, onSuccess }: GoldModalProps) {
  const [mounted, setMounted] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = Boolean(initialData);

  const [memberId, setMemberId] = useState("");
  const [type, setType] = useState<"LOGAM_MULIA" | "PERHIASAN">("LOGAM_MULIA");
  const [brand, setBrand] = useState("");
  const [productName, setProductName] = useState("");
  const [jewelryType, setJewelryType] = useState("Cincin");
  const STANDARD_PURITY_OPTIONS = [
    "25%", "37.5%", "42%", "58.5%", "62.5%", "70%", "75%", "80%", "83.3%", "87.5%", "91.6%", "95.8%", "99.9%"
  ];

  const [puritySelect, setPuritySelect] = useState("75%");
  const [customPurity, setCustomPurity] = useState("");
  const [weight, setWeight] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState("");
  const [fundingSource, setFundingSource] = useState<GoldFundingSource>("ACCOUNT");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [selectedGoalId, setSelectedGoalId] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setErrors({});
    if (initialData) {
      setMemberId(initialData.memberId || "");
      setType(initialData.type || "LOGAM_MULIA");
      setBrand(initialData.brand || "");
      setProductName(initialData.productName || "");
      setJewelryType(initialData.jewelryType || "Cincin");
      
      const initPurity = initialData.purity || "75%";
      const normalizedInit = formatPurityPercentage(initPurity);
      const pLower = initPurity.trim().toLowerCase();
      
      if (STANDARD_PURITY_OPTIONS.includes(normalizedInit)) {
        setPuritySelect(normalizedInit);
        setCustomPurity("");
      } else if (pLower.includes("25") || pLower.includes("6 karat")) {
        setPuritySelect("25%");
        setCustomPurity("");
      } else if (pLower.includes("62.5") || pLower.includes("15 karat")) {
        setPuritySelect("62.5%");
        setCustomPurity("");
      } else if (pLower.includes("37.5") || pLower.includes("9 karat")) {
        setPuritySelect("37.5%");
        setCustomPurity("");
      } else if (pLower.includes("42") || pLower.includes("10 karat")) {
        setPuritySelect("42%");
        setCustomPurity("");
      } else if (pLower.includes("58.5") || pLower.includes("14 karat")) {
        setPuritySelect("58.5%");
        setCustomPurity("");
      } else if (pLower.includes("70") || pLower.includes("16") || pLower.includes("17")) {
        setPuritySelect("70%");
        setCustomPurity("");
      } else if (pLower.includes("75") || pLower.includes("18 karat")) {
        setPuritySelect("75%");
        setCustomPurity("");
      } else if (pLower.includes("80") || pLower.includes("19 karat")) {
        setPuritySelect("80%");
        setCustomPurity("");
      } else if (pLower.includes("83.3") || pLower.includes("20 karat")) {
        setPuritySelect("83.3%");
        setCustomPurity("");
      } else if (pLower.includes("87.5") || pLower.includes("21 karat")) {
        setPuritySelect("87.5%");
        setCustomPurity("");
      } else if (pLower.includes("91.6") || pLower.includes("22 karat")) {
        setPuritySelect("91.6%");
        setCustomPurity("");
      } else if (pLower.includes("95.8") || pLower.includes("23 karat")) {
        setPuritySelect("95.8%");
        setCustomPurity("");
      } else if (pLower.includes("99.9") || pLower.includes("24 karat")) {
        setPuritySelect("99.9%");
        setCustomPurity("");
      } else {
        setPuritySelect("CUSTOM");
        setCustomPurity(normalizedInit);
      }

      setWeight(initialData.weight ? String(initialData.weight) : "");
      setPurchasePrice(initialData.purchasePrice ? formatRupiah(String(initialData.purchasePrice)) : "");
      setPurchaseDate(initialData.purchaseDate ? initialData.purchaseDate.split("T")[0] : new Date().toISOString().split("T")[0]);
      setNote(initialData.note || "");
      const initSource = (initialData.fundingSource as GoldFundingSource | undefined) || "NONE";
      setFundingSource(initSource);
      setSelectedAccountId(initialData.accountId || fundingContext.accounts[0]?.id || "");
      setSelectedGoalId(initialData.goalId || "");
    } else {
      const defaultMemberId = members && members.length > 0 ? members[0].id : "";
      setMemberId(defaultMemberId);
      setType("LOGAM_MULIA");
      setBrand("Antam");
      setProductName("");
      setJewelryType("Cincin");
      setPuritySelect("75%");
      setCustomPurity("");
      setWeight("");
      setPurchasePrice("");
      setPurchaseDate(new Date().toISOString().split("T")[0]);
      setNote("");
      const memberAccounts = fundingContext.accounts.filter((a) => a.memberId === defaultMemberId);
      const preferredAccount = memberAccounts[0] || fundingContext.accounts[0];
      setFundingSource(preferredAccount ? "ACCOUNT" : "NONE");
      setSelectedAccountId(preferredAccount?.id || "");
      setSelectedGoalId("");
    }
  }, [initialData, isOpen, members, fundingContext.accounts]);

  const sortedAccounts = useMemo(() => {
    return [...fundingContext.accounts].sort((a, b) => {
      const aMatch = a.memberId === memberId ? 0 : 1;
      const bMatch = b.memberId === memberId ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return b.balance - a.balance;
    });
  }, [fundingContext.accounts, memberId]);

  const sortedGoals = useMemo(() => {
    return [...fundingContext.goals].sort((a, b) => b.balance - a.balance);
  }, [fundingContext.goals]);

  const defaultSavingsGoalId = useMemo(() => {
    if (fundingContext.unallocatedSavings > 0) return "";
    const fundedGoal = sortedGoals.find((g) => g.balance > 0);
    return fundedGoal ? fundedGoal.id : "";
  }, [fundingContext.unallocatedSavings, sortedGoals]);

  const rawPricePreview = Number(purchasePrice.replace(/[^0-9]/g, "")) || 0;

  const availableSelectedBalance = useMemo(() => {
    const oldAmount =
      isEdit && initialData?.purchaseTransactionId ? Number(initialData.purchasePrice || 0) : 0;

    if (fundingSource === "ACCOUNT") {
      const acc = fundingContext.accounts.find((a) => a.id === selectedAccountId);
      if (!acc) return 0;
      const refund =
        isEdit && initialData?.fundingSource === "ACCOUNT" && initialData?.accountId === acc.id
          ? oldAmount
          : 0;
      return acc.balance + refund;
    }

    if (fundingSource === "SAVINGS") {
      if (selectedGoalId) {
        const g = fundingContext.goals.find((item) => item.id === selectedGoalId);
        if (!g) return 0;
        const refund =
          isEdit && initialData?.fundingSource === "SAVINGS" && initialData?.goalId === g.id
            ? oldAmount
            : 0;
        return g.balance + refund;
      }
      const refund =
        isEdit && initialData?.fundingSource === "SAVINGS" && !initialData?.goalId
          ? oldAmount
          : 0;
      return fundingContext.unallocatedSavings + refund;
    }

    return Infinity;
  }, [fundingSource, selectedAccountId, selectedGoalId, fundingContext, isEdit, initialData]);

  const isInsufficientBalance =
    (fundingSource === "ACCOUNT" || fundingSource === "SAVINGS") &&
    rawPricePreview > 0 &&
    rawPricePreview > availableSelectedBalance;

  if (!isOpen || !mounted) return null;

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPurchasePrice(formatRupiah(e.target.value));
    if (errors.purchasePrice) setErrors(prev => ({ ...prev, purchasePrice: "" }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!memberId) {
      newErrors.memberId = "Pemilik aset wajib dipilih";
    }

    const numWeight = Number(weight.replace(",", "."));
    if (!weight.trim() || isNaN(numWeight) || numWeight <= 0) {
      newErrors.weight = "Berat emas (gram) wajib diisi";
    }

    const rawPrice = Number(purchasePrice.replace(/[^0-9]/g, ""));
    if (!purchasePrice.trim() || isNaN(rawPrice) || rawPrice <= 0) {
      newErrors.purchasePrice = "Harga beli (Rp) wajib diisi";
    }

    if (type === "PERHIASAN" && puritySelect === "CUSTOM" && !customPurity.trim()) {
      newErrors.customPurity = "Kadar emas custom wajib diisi";
    }

    if (fundingSource === "ACCOUNT" && !selectedAccountId) {
      newErrors.funding = "Silakan pilih rekening sumber dana";
    } else if (isInsufficientBalance) {
      newErrors.funding = `Saldo tidak mencukupi (Tersedia: Rp ${Math.max(0, availableSelectedBalance).toLocaleString("id-ID")})`;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const firstErr = Object.values(newErrors)[0];
      if (firstErr) toast.error(firstErr);
      return;
    }
    setErrors({});

    startTransition(async () => {
      const rawPurity = puritySelect === "CUSTOM" ? customPurity : puritySelect;
      const finalPurity = formatPurityPercentage(rawPurity);

      const payload = {
        memberId,
        type,
        brand: type === "LOGAM_MULIA" ? (brand || "Antam") : (brand || undefined),
        productName: type === "LOGAM_MULIA" ? (productName || `${brand || "Antam"} ${numWeight} gram`) : `${jewelryType} Emas`,
        jewelryType: type === "PERHIASAN" ? jewelryType : undefined,
        purity: type === "PERHIASAN" ? finalPurity : undefined,
        weight: numWeight,
        purchasePrice: rawPrice,
        purchaseDate,
        note,
        fundingSource,
        accountId: fundingSource === "ACCOUNT" ? selectedAccountId : undefined,
        goalId: fundingSource === "SAVINGS" ? selectedGoalId || undefined : undefined,
      };

      let res;
      if (isEdit && initialData) {
        res = await updateGoldAsset(initialData.id, payload);
      } else {
        res = await createGoldAsset(payload);
      }

      if (res.success) {
        toast.success(isEdit ? "Aset emas diperbarui" : "Aset emas berhasil dicatat");
        if (onSuccess) onSuccess();
        onClose();
      } else {
        toast.error(res.error || "Gagal menyimpan aset emas");
      }
    });
  };

  const content = (
    <div className="fixed inset-0 z-[99999] flex items-end md:items-center justify-center md:p-4 text-left">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-[12px] animate-in fade-in duration-300" onClick={onClose} />

      <div className="relative w-full md:max-w-lg bg-white dark:bg-[#101E20] rounded-t-[32px] md:rounded-[40px] shadow-[0_40px_100px_rgba(0,0,0,0.5)] overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] animate-in slide-in-from-bottom md:zoom-in-95 duration-300 flex flex-col max-h-[90dvh] md:max-h-[92vh]">
        {/* Mobile drag handle */}
        <div className="md:hidden flex justify-center pt-3 pb-1">
          <div className="w-12 h-1.5 rounded-full bg-gray-300 dark:bg-gray-600/80" />
        </div>

        {/* Modal Header */}
        <div className="px-5 md:px-8 py-4 border-b border-[#E4EFEF] dark:border-[#1B3134] flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/30 shrink-0">
          <div className="flex items-center gap-3 md:gap-4">
            <div className="p-2.5 md:p-3.5 rounded-[16px] md:rounded-[20px] bg-gradient-to-br from-[#0B6A6D] to-[#158F8C] text-[#CCF669] shadow-md shadow-teal-900/20">
              <Sparkles className="w-4 h-4 md:w-5 md:h-5" />
            </div>
            <div>
              <h3 className="font-black text-base md:text-xl text-gray-900 dark:text-gray-100 tracking-tight">
                {isEdit ? "Edit Aset Emas" : "Tambah Emas Physical"}
              </h3>
              <p className="text-[9px] md:text-[10px] font-black text-gray-400 uppercase tracking-widest mt-0.5">Physical Asset Tracker</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-2xl">
            <X className="w-5 h-5 md:w-6 md:h-6" />
          </button>
        </div>

        {/* Form Body */}
        <form noValidate onSubmit={handleSubmit} autoComplete="off" className="p-5 md:p-8 space-y-4 md:space-y-5 text-left overflow-y-auto custom-scrollbar pb-12 md:pb-16 flex-1">
          <div className="space-y-3.5 md:space-y-5">

            {/* Pilihan Jenis Emas */}
            <div className="space-y-1.5 md:space-y-2">
              <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Jenis Emas</label>
              <div className="grid grid-cols-2 gap-2 p-1.5 bg-gray-100 dark:bg-gray-900 rounded-[20px] border border-gray-200/50 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setType("LOGAM_MULIA")}
                  className={`py-2.5 md:py-3 rounded-[16px] font-black text-xs transition-all flex items-center justify-center gap-2 ${
                    type === "LOGAM_MULIA"
                      ? "bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white shadow-md shadow-teal-900/20"
                      : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                  }`}
                >
                  <GoldCoinIcon className="w-4 h-4 shrink-0" />
                  <span>Logam Mulia</span>
                </button>
                <button
                  type="button"
                  onClick={() => setType("PERHIASAN")}
                  className={`py-2.5 md:py-3 rounded-[16px] font-black text-xs transition-all flex items-center justify-center gap-2 ${
                    type === "PERHIASAN"
                      ? "bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white shadow-md shadow-teal-900/20"
                      : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                  }`}
                >
                  <GoldRingIcon className="w-4 h-4 shrink-0" />
                  <span>Perhiasan</span>
                </button>
              </div>
            </div>

            {/* Pemilik */}
            <div className="space-y-1.5 md:space-y-2">
              <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Pemilik Aset</label>
              <div className="relative group">
                <select
                  value={memberId}
                  required
                  onChange={(e) => setMemberId(e.target.value)}
                  className="w-full pl-11 pr-8 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm"
                >
                  {members.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {/* Field khusus Logam Mulia vs Perhiasan */}
            {type === "LOGAM_MULIA" ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5 md:space-y-2">
                    <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Brand / Produsen</label>
                    <div className="relative group">
                      <select
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        className="w-full pl-11 pr-8 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all appearance-none cursor-pointer font-bold text-xs md:text-sm"
                      >
                        <option value="Antam">Antam</option>
                        <option value="UBS">UBS</option>
                        <option value="Lotus Archi">Lotus Archi</option>
                        <option value="King Halim">King Halim</option>
                        <option value="Raja Emas">Raja Emas</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                      <Award className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    </div>
                  </div>

                  <div className="space-y-1.5 md:space-y-2">
                    <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Nama Produk / Ket.</label>
                    <input
                      type="text"
                      autoComplete="off"
                      name="gold_product_name"
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="cth: Antam 5 gram (Red-Cert)"
                      className="w-full px-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-bold text-xs md:text-sm"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5 md:space-y-2">
                    <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Jenis Perhiasan</label>
                    <select
                      value={jewelryType}
                      onChange={(e) => setJewelryType(e.target.value)}
                      className="w-full px-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-bold text-xs md:text-sm"
                    >
                      <option value="Cincin">Cincin</option>
                      <option value="Kalung">Kalung</option>
                      <option value="Gelang">Gelang</option>
                      <option value="Anting">Anting</option>
                      <option value="Liontin">Liontin</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 md:space-y-2">
                    <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Kadar / Karat Emas</label>
                    <select
                      value={puritySelect}
                      onChange={(e) => setPuritySelect(e.target.value)}
                      className="w-full px-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-bold text-xs md:text-sm"
                    >
                      <option value="25%">25% (6 Karat)</option>
                      <option value="37.5%">37.5% (9 Karat)</option>
                      <option value="42%">42% (10 Karat)</option>
                      <option value="58.5%">58.5% (14 Karat)</option>
                      <option value="62.5%">62.5% (15 Karat)</option>
                      <option value="70%">70% (16-17 Karat)</option>
                      <option value="75%">75% (18 Karat)</option>
                      <option value="80%">80% (19 Karat)</option>
                      <option value="83.3%">83.3% (20 Karat)</option>
                      <option value="87.5%">87.5% (21 Karat)</option>
                      <option value="91.6%">91.6% (22 Karat)</option>
                      <option value="95.8%">95.8% (23 Karat)</option>
                      <option value="99.9%">99.9% (24 Karat)</option>
                      <option value="CUSTOM">Custom (Input Sendiri)</option>
                    </select>
                  </div>
                </div>

                {puritySelect === "CUSTOM" && (
                  <div className="space-y-1.5 md:space-y-2 pt-1">
                    <label className="text-[10px] md:text-[11px] font-black text-amber-500 uppercase tracking-[0.2em] px-1">Kadar Custom (Input Sendiri)</label>
                    <input
                      type="text"
                      autoComplete="off"
                      name="gold_custom_purity"
                      value={customPurity}
                      onChange={(e) => setCustomPurity(e.target.value)}
                      placeholder="cth: 85% atau 15 Karat"
                      className="w-full px-4 py-3 md:py-3.5 rounded-[16px] md:rounded-[20px] border-2 border-amber-500/50 bg-amber-50/10 dark:bg-amber-900/10 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-amber-500 font-bold text-xs md:text-sm"
                      required
                    />
                  </div>
                )}

                <div className="space-y-1.5 md:space-y-2">
                  <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Brand / Toko (Opsional)</label>
                  <input
                    type="text"
                    autoComplete="off"
                    name="gold_brand_store"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="cth: Toko Emas Semar, UBS Jewelry, dll"
                    className="w-full px-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-bold text-xs md:text-sm"
                  />
                </div>
              </>
            )}

            {/* Berat & Harga Beli */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 md:space-y-2">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Berat (Gram)</label>
                <input
                  type="number"
                  step="0.001"
                  required
                  autoComplete="off"
                  name="gold_weight_gram"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-black text-base md:text-lg text-amber-600"
                />
              </div>

              <div className="space-y-1.5 md:space-y-2">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Harga Beli (Rp)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-sm text-amber-500">Rp</span>
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    name="gold_buy_price"
                    value={purchasePrice}
                    onChange={handlePriceChange}
                    placeholder="0"
                    className="w-full pl-11 pr-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-black text-base md:text-lg text-amber-600"
                  />
                </div>
              </div>
            </div>

            {/* Sumber Dana Pembelian (Rekening / Tabungan / Tanpa Potong Saldo) */}
            <div className="space-y-2.5 p-3.5 md:p-4 rounded-[20px] bg-[#F4F9F9] dark:bg-[#0D1A1C] border border-[#DCEAEA] dark:border-[#1B3134]">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <label className="text-[10px] md:text-[11px] font-black text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-[0.16em]">
                  Sumber Dana Pembelian
                </label>
                {fundingSource !== "NONE" && (
                  <span className="text-[10px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8]">
                    Saldo otomatis terpotong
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
                value={fundingSource}
                onChange={(next) => {
                  setFundingSource(next);
                  if (next === "ACCOUNT" && !selectedAccountId && sortedAccounts[0]) {
                    setSelectedAccountId(sortedAccounts[0].id);
                  }
                  if (next === "SAVINGS" && !selectedGoalId && defaultSavingsGoalId) {
                    setSelectedGoalId(defaultSavingsGoalId);
                  }
                }}
              />

              {fundingSource === "ACCOUNT" && (
                <div className="space-y-1.5">
                  <select
                    value={selectedAccountId}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    className="w-full px-3.5 py-2.5 md:py-3 rounded-2xl border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] font-bold text-xs md:text-sm cursor-pointer"
                  >
                    <option value="">Pilih Rekening Sumber Dana</option>
                    {sortedAccounts.map((acc) => {
                      const ownerName = members.find((m) => m.id === acc.memberId)?.name;
                      return (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} {ownerName ? `(${ownerName})` : ""} — Rp {acc.balance.toLocaleString("id-ID")}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {fundingSource === "SAVINGS" && (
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
                    value={selectedGoalId}
                    onChange={(e) => setSelectedGoalId(e.target.value)}
                    className="w-full px-3.5 py-2.5 md:py-3 rounded-2xl border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] font-bold text-xs md:text-sm cursor-pointer"
                  >
                    {fundingContext.unallocatedSavings > 0 && (
                      <option value="">
                        Dana Belum Dialokasikan — Rp {fundingContext.unallocatedSavings.toLocaleString("id-ID")}
                      </option>
                    )}
                    {sortedGoals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} — Rp {Math.max(0, g.balance).toLocaleString("id-ID")}
                      </option>
                    ))}
                    {fundingContext.unallocatedSavings <= 0 && (
                      <option value="">
                        Dana Belum Dialokasikan — Rp 0
                      </option>
                    )}
                  </select>
                </div>
              )}

              {fundingSource === "NONE" && (
                <p className="text-[11px] font-medium text-[#6B8586] dark:text-[#86A4A5] px-0.5 leading-snug">
                  Cocok untuk mencatat emas lama, hadiah, atau warisan — saldo rekening &amp; tabungan tidak terpotong.
                </p>
              )}

              {isInsufficientBalance && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 text-[11px] font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    Saldo tersedia hanya Rp {Math.max(0, availableSelectedBalance).toLocaleString("id-ID")}. Pilih sumber dana lain atau gunakan &quot;Catat Saja&quot;.
                  </span>
                </div>
              )}
            </div>

            {/* Tanggal & Catatan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 md:space-y-2">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Tanggal Beli</label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    autoComplete="off"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-bold text-xs md:text-sm"
                  />
                  <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5 md:space-y-2">
                <label className="text-[10px] md:text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Catatan (Opsional)</label>
                <div className="relative">
                  <input
                    type="text"
                    autoComplete="off"
                    name="gold_note_text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="cth: Pembelian pribadi, kado, dll..."
                    className="w-full pl-11 pr-4 py-3 md:py-4 rounded-[16px] md:rounded-[24px] border-2 border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-medium text-xs md:text-sm"
                  />
                  <FileText className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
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
              className="flex-[1.5] bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-black py-3 md:py-5 rounded-[16px] md:rounded-[28px] shadow-lg shadow-teal-900/25 disabled:opacity-70 transition-all active:scale-95 flex items-center justify-center text-[10px] md:text-[11px] uppercase tracking-[0.2em] cursor-pointer"
            >
              {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : (isEdit ? "Simpan Perubahan" : "Konfirmasi Aset")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
