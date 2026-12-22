"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Sparkles, Filter, Award, Scale, Banknote, Trash2, Edit3, DollarSign, Calendar, Info, CheckCircle2, History, ChevronRight, X, MoreVertical, SlidersHorizontal, RotateCcw, RefreshCw } from "lucide-react";
import { getMemberTagClass } from "@/lib/memberColors";
import { MemberFilter } from "@/components/MemberFilter";
import { GoldBarIcon } from "@/components/icons/GoldBarIcon";
import GoldModal from "./GoldModal";
import SellGoldModal from "./SellGoldModal";
import GoldDetailModal from "./GoldDetailModal";
import { deleteGoldAsset, type GoldFundingContext } from "@/app/actions/gold";
import { getGoldAssetIcon } from "@/lib/goldIcons";
import { GoldCoinIcon, GoldRingIcon } from "@/components/icons/GoldAssetIcons";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { formatPurityKarat } from "@/lib/format";
import { createPortal } from "react-dom";
import RollingNumber from "@/components/motion/RollingNumber";
import SlidingSegment from "@/components/motion/SlidingSegment";

interface GoldClientPageProps {
  initialAssets: any[];
  members: any[];
  fundingContext: GoldFundingContext;
}

export default function GoldClientPage({ initialAssets, members, fundingContext }: GoldClientPageProps) {
  const router = useRouter();
  const [assets, setAssets] = useState<any[]>(initialAssets);

  // Sync state with server props when initialAssets revalidate
  useEffect(() => {
    setAssets(initialAssets);
  }, [initialAssets]);
  const [selectedMember, setSelectedMember] = useState<string>("all");
  const [selectedType, setSelectedType] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("OWNED"); // OWNED | SOLD | all

  // Hero Card Flip View Toggle
  const [isSummaryFlipped, setIsSummaryFlipped] = useState(false);

  // Temp state for bottom sheet filter
  const [tempType, setTempType] = useState<string>("all");

  // Dropdowns & Modals state
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [isGoldModalOpen, setIsGoldModalOpen] = useState(false);
  const [modalInitialData, setModalInitialData] = useState<any>(null);

  const [isSellModalOpen, setIsSellModalOpen] = useState(false);
  const [targetSellAsset, setTargetSellAsset] = useState<any>(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailAsset, setDetailAsset] = useState<any>(null);

  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [isTypeFilterOpen, setIsTypeFilterOpen] = useState(false);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Filtered Assets based on Member, Type, and Status
  const filteredAssets = useMemo(() => {
    return assets.filter((asset) => {
      // Member filter
      if (selectedMember !== "all" && asset.memberId !== selectedMember) {
        return false;
      }
      // Type filter
      if (selectedType !== "all" && asset.type !== selectedType) {
        return false;
      }
      // Status filter
      if (selectedStatus !== "all" && asset.status !== selectedStatus) {
        return false;
      }
      return true;
    });
  }, [assets, selectedMember, selectedType, selectedStatus]);

  // Summary Metrics (ONLY for status OWNED, filtered by active member)
  const summaryMetrics = useMemo(() => {
    const ownedAssets = assets.filter((asset) => {
      if (asset.status !== "OWNED") return false;
      if (selectedMember !== "all" && asset.memberId !== selectedMember) return false;
      return true;
    });

    const totalWeight = ownedAssets.reduce((acc, curr) => acc + (Number(curr.weight) || 0), 0);
    const totalCount = ownedAssets.length;
    const totalPurchaseCost = ownedAssets.reduce((acc, curr) => acc + (Number(curr.purchasePrice) || 0), 0);

    return {
      totalWeight,
      totalCount,
      totalPurchaseCost,
    };
  }, [assets, selectedMember]);

  // Category Breakdown Metrics for Flipped Card View
  const breakdownMetrics = useMemo(() => {
    const ownedAssets = assets.filter((asset) => {
      if (asset.status !== "OWNED") return false;
      if (selectedMember !== "all" && asset.memberId !== selectedMember) return false;
      return true;
    });

    const logamMulia = ownedAssets.filter(a => a.type === "LOGAM_MULIA");
    const perhiasan = ownedAssets.filter(a => a.type === "PERHIASAN");

    const lmWeight = logamMulia.reduce((acc, curr) => acc + (Number(curr.weight) || 0), 0);
    const lmCost = logamMulia.reduce((acc, curr) => acc + (Number(curr.purchasePrice) || 0), 0);

    const pWeight = perhiasan.reduce((acc, curr) => acc + (Number(curr.weight) || 0), 0);
    const pCost = perhiasan.reduce((acc, curr) => acc + (Number(curr.purchasePrice) || 0), 0);

    return {
      lmCount: logamMulia.length,
      lmWeight,
      lmCost,
      pCount: perhiasan.length,
      pWeight,
      pCost,
    };
  }, [assets, selectedMember]);

  const handleOpenAdd = () => {
    setModalInitialData(null);
    setIsGoldModalOpen(true);
  };

  const handleOpenEdit = (asset: any) => {
    setModalInitialData(asset);
    setIsGoldModalOpen(true);
  };

  const handleOpenSell = (asset: any) => {
    setTargetSellAsset(asset);
    setIsSellModalOpen(true);
  };

  const handleOpenDetail = (asset: any) => {
    setDetailAsset(asset);
    setIsDetailModalOpen(true);
  };

  const handleSuccess = () => {
    router.refresh();
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    const res = await deleteGoldAsset(deleteTargetId);
    if (res.success) {
      setAssets((prev) => prev.filter((a) => a.id !== deleteTargetId));
      setDeleteTargetId(null);
      router.refresh();
    } else {
      alert(res.error || "Gagal menghapus aset emas");
    }
  };

  return (
    <div className="space-y-4 md:space-y-5 pb-3">
      {/* 1. Header Breadcrumb (Desktop) */}
      <div className="hidden md:block pb-2.5 border-b border-[#E4EFEF] dark:border-[#1B3134]">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl md:text-3xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight flex items-center gap-2">
            <span>Aset Emas</span>
            <GoldCoinIcon className="w-6 h-6 md:w-7 md:h-7 shrink-0" />
          </h1>
          <button
            onClick={() => setIsInfoModalOpen(true)}
            className="p-1 text-[#7A9596] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8] transition-colors rounded-lg cursor-pointer"
            title="Informasi Fitur Emas"
          >
            <Info className="w-4 h-4 md:w-5 md:h-5" />
          </button>
        </div>
        <p className="text-xs md:text-sm font-medium text-[#6B8586] dark:text-[#86A4A5] mt-0.5">
          Kelola dan pantau portofolio aset emas Anda.
        </p>
      </div>

      {/* 1. SUMMARY CARD FIRST — Clean In-Place Toggle (Zero empty gap, no broken 3D flip!) */}
      <div className="w-full bg-gradient-to-br from-[#0B4649] to-[#116466] dark:from-[#092E30] dark:to-[#0E4A4D] rounded-[24px] p-5 md:p-6 border border-white/10 shadow-[0_14px_32px_-14px_rgba(9,70,73,0.42)] text-white">
        {/* Card Header + View Switcher Pill */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-white/12 text-amber-300 rounded-xl border border-white/15 shrink-0">
              <GoldBarIcon className="w-4 h-4" />
            </div>
            <p className="text-[10px] font-black text-white/80 uppercase tracking-[0.16em]">
              {isSummaryFlipped ? "Rincian Kategori" : "Total Aset Emas"}
            </p>
          </div>

          <SlidingSegment<"total" | "detail">
            options={[
              { key: "total", label: "Total" },
              { key: "detail", label: "Rincian" },
            ]}
            value={isSummaryFlipped ? "detail" : "total"}
            onChange={(next) => setIsSummaryFlipped(next === "detail")}
            className="min-w-[136px] !bg-black/20 !border-white/15 !p-0.5"
            pillClassName="!bg-white !top-0.5 !bottom-0.5 !left-0.5"
            buttonClassName="!py-1 !px-2.5 !text-[10px] !text-white/80 data-[active=true]:!text-[#0B4649]"
          />
        </div>

        {/* Dynamic In-Place Content (Exact height, zero white gap!) */}
        {!isSummaryFlipped ? (
          <div className="mt-4 animate-in fade-in duration-200">
            <div className="flex items-baseline justify-between gap-3 flex-wrap">
              <div className="flex items-baseline gap-1.5">
                <h2 className="text-3xl md:text-4xl font-black text-amber-300 tracking-tight tabular-nums leading-none">
                  <RollingNumber
                    value={summaryMetrics.totalWeight}
                    prefix=""
                    maximumFractionDigits={3}
                  />
                </h2>
                <span className="text-sm font-bold text-white/80">gram</span>
              </div>
              <span className="inline-flex items-center rounded-full bg-white/12 border border-white/15 px-3 py-1 text-[10.5px] font-extrabold text-white">
                {summaryMetrics.totalCount} aset aktif
              </span>
            </div>

            <p className="text-[11px] font-semibold text-white/75 mt-2">
              Total Dana Pembelian:{" "}
              <span className="font-extrabold text-white tabular-nums">
                <RollingNumber value={summaryMetrics.totalPurchaseCost} />
              </span>
            </p>
          </div>
        ) : (
          <div className="mt-3.5 space-y-2 animate-in fade-in duration-200">
            <div className="flex items-center justify-between px-3 py-2.5 rounded-2xl bg-white/10 border border-white/12">
              <div className="flex items-center gap-2.5 min-w-0">
                <GoldCoinIcon className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white leading-tight">Logam Mulia</p>
                  <p className="text-[10px] font-semibold text-white/70">
                    {breakdownMetrics.lmCount} aset · {breakdownMetrics.lmWeight.toLocaleString("id-ID", { maximumFractionDigits: 3 })}g
                  </p>
                </div>
              </div>
              <p className="text-xs font-black text-amber-300 tabular-nums shrink-0">
                Rp {breakdownMetrics.lmCost.toLocaleString("id-ID")}
              </p>
            </div>

            <div className="flex items-center justify-between px-3 py-2.5 rounded-2xl bg-white/10 border border-white/12">
              <div className="flex items-center gap-2.5 min-w-0">
                <GoldRingIcon className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white leading-tight">Perhiasan</p>
                  <p className="text-[10px] font-semibold text-white/70">
                    {breakdownMetrics.pCount} aset · {breakdownMetrics.pWeight.toLocaleString("id-ID", { maximumFractionDigits: 3 })}g
                  </p>
                </div>
              </div>
              <p className="text-xs font-black text-amber-300 tabular-nums shrink-0">
                Rp {breakdownMetrics.pCost.toLocaleString("id-ID")}
              </p>
            </div>
          </div>
        )}

        {/* Integrated Quick Actions Footer Inside Card */}
        <div className="mt-4 pt-3.5 border-t border-white/15 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex-1 sm:flex-none sm:min-w-[155px] flex items-center justify-center gap-2 bg-white hover:bg-[#F2FAFA] text-[#0B4649] font-black px-4 py-2.5 rounded-2xl shadow-sm transition-all active:scale-95 text-xs whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span>Tambah Emas</span>
          </button>
          <button
            type="button"
            onClick={() => setIsInfoModalOpen(true)}
            className="px-3.5 py-2.5 bg-white/12 hover:bg-white/20 border border-white/20 text-white rounded-2xl text-xs font-extrabold flex items-center gap-1.5 active:scale-95 transition-all shrink-0 cursor-pointer"
            title="Informasi Fitur Emas"
          >
            <Info className="w-3.5 h-3.5 text-amber-300" />
            <span>Info</span>
          </button>
        </div>
      </div>

      {/* 2. FILTER BAR BELOW CARD (Member + Status + Jenis right above asset list) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 w-full">
        <div className="w-full sm:max-w-[200px]">
          <MemberFilter
            members={members}
            value={selectedMember}
            onChange={setSelectedMember}
            className="w-full"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Status Filter Dropdown Pill */}
          <div className="relative flex-1 sm:flex-none">
            <button
              onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
              className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-xs hover:bg-[#F3F8F8] dark:hover:bg-[#16292B] transition-all text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <span className={`w-2 h-2 rounded-full shrink-0 ${selectedStatus === "OWNED" ? 'bg-[#0B6A6D] dark:bg-[#55E3A8]' : (selectedStatus === "SOLD" ? 'bg-amber-500' : 'bg-[#7A9596]')}`} />
                <span className="font-bold truncate">{selectedStatus === "OWNED" ? "Dimiliki" : (selectedStatus === "SOLD" ? "Terjual" : "Semua Status")}</span>
              </div>
              <ChevronRight className={`w-3.5 h-3.5 text-[#7A9596] transition-transform shrink-0 ${isStatusDropdownOpen ? 'rotate-90' : ''}`} />
            </button>

            {isStatusDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsStatusDropdownOpen(false)} />
                <div className="absolute top-full left-0 mt-2 w-48 bg-white dark:bg-[#101E20] rounded-2xl shadow-2xl border border-[#E4EFEF] dark:border-[#1B3134] py-2 z-50 animate-in fade-in zoom-in-95 duration-200">
                  <div className="px-4 py-1.5 mb-1 border-b border-[#EDF5F5] dark:border-[#1B3134]">
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#7A9596]">Status Aset</span>
                  </div>
                  <button
                    onClick={() => { setSelectedStatus("OWNED"); setIsStatusDropdownOpen(false); }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 text-xs font-bold transition-colors ${selectedStatus === 'OWNED' ? 'bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8]' : 'text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]'}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#0B6A6D] dark:bg-[#55E3A8]" />
                      <span>Dimiliki</span>
                    </div>
                    {selectedStatus === 'OWNED' && <CheckCircle2 className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />}
                  </button>
                  <button
                    onClick={() => { setSelectedStatus("SOLD"); setIsStatusDropdownOpen(false); }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 text-xs font-bold transition-colors ${selectedStatus === 'SOLD' ? 'bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8]' : 'text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]'}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      <span>Terjual</span>
                    </div>
                    {selectedStatus === 'SOLD' && <CheckCircle2 className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />}
                  </button>
                  <button
                    onClick={() => { setSelectedStatus("all"); setIsStatusDropdownOpen(false); }}
                    className={`w-full flex items-center justify-between px-4 py-2.5 text-xs font-bold transition-colors ${selectedStatus === 'all' ? 'bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8]' : 'text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]'}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#7A9596]" />
                      <span>Semua</span>
                    </div>
                    {selectedStatus === 'all' && <CheckCircle2 className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Jenis Emas Filter Button (Opens Bottom Sheet) */}
          <button
            onClick={() => { setTempType(selectedType); setIsTypeFilterOpen(true); }}
            className={`flex-1 sm:flex-none px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer ${
              selectedType !== "all" 
                ? "bg-[#EBF6F6] dark:bg-[#143032] border-[#0B6A6D]/40 dark:border-[#55E3A8]/40 text-[#0B6A6D] dark:text-[#55E3A8] shadow-xs"
                : "bg-white dark:bg-[#101E20] border-[#E4EFEF] dark:border-[#1B3134] text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
            <span className="truncate">{selectedType === "LOGAM_MULIA" ? "Logam Mulia" : (selectedType === "PERHIASAN" ? "Perhiasan" : "Semua Jenis")}</span>
            {selectedType !== "all" && (
              <span className="w-2 h-2 rounded-full bg-[#0B6A6D] dark:bg-[#55E3A8] shrink-0" />
            )}
          </button>
        </div>
      </div>

      {/* 5. Section Header "EMAS SAYA" */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
            Emas Saya
          </h3>
          <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400">
            {filteredAssets.length} aset
          </span>
        </div>
      </div>

      {/* 6. INDIVIDUAL ASSET CARDS (NEUTRAL & COMPACT) */}
      {filteredAssets.length === 0 ? (
        <div className="bg-white dark:bg-[#101E20] rounded-[24px] p-8 text-center border border-[#E4EFEF] dark:border-[#1B3134] shadow-sm space-y-3">
          <div className="flex justify-center">
            <GoldCoinIcon className="w-10 h-10" />
          </div>
          <div className="max-w-xs mx-auto space-y-1">
            <h3 className="font-black text-sm text-gray-900 dark:text-gray-100">Belum ada aset emas</h3>
            <p className="text-xs text-gray-400 font-medium">
              Tambahkan emas pertama Anda untuk mulai mencatat aset.
            </p>
          </div>
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-extrabold px-4 py-2.5 rounded-xl shadow-md text-xs active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Emas</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {filteredAssets.map((asset) => {
            const isOwned = asset.status === "OWNED";
            const memberTagClass = getMemberTagClass(asset.memberName, "sm");
            const purchasePrice = Number(asset.purchasePrice || 0);

            return (
              <div
                key={asset.id}
                onClick={() => handleOpenDetail(asset)}
                style={{ "--stagger-i": filteredAssets.indexOf(asset) } as React.CSSProperties}
                className="ft-stagger-item ft-press bg-white dark:bg-[#101E20] rounded-[20px] p-4 border border-[#E4EFEF] dark:border-[#1B3134] shadow-[0_4px_18px_-10px_rgba(11,106,109,0.08)] hover:border-[#0E787B]/45 dark:hover:border-[#2A5357] cursor-pointer space-y-2.5 group"
              >
                {/* Row 1: Icon + Title + Status Badge */}
                <div className="flex justify-between items-start gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl shrink-0">
                      {getGoldAssetIcon(asset)}
                    </span>
                    <div>
                      <h4 className="font-extrabold text-sm text-[#0F2324] dark:text-[#EAF3F3] tracking-tight group-hover:text-[#0B6A6D] dark:group-hover:text-[#55E3A8] transition-colors">
                        {asset.productName || (asset.type === "LOGAM_MULIA" ? `${asset.brand || 'Antam'} ${asset.weight}g` : `${asset.jewelryType || 'Perhiasan'} Emas`)}
                      </h4>
                      <p className="text-[10px] font-semibold text-[#7A9596]">
                        {asset.type === "LOGAM_MULIA"
                          ? `Logam Mulia • ${asset.brand || "Antam"} • ${formatPurityKarat(asset.purity, "short", 24)}`
                          : `Perhiasan • ${formatPurityKarat(asset.purity, "short", 18)}`}
                      </p>
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded-md text-[8.5px] font-black uppercase tracking-wider shrink-0 ${
                    isOwned 
                      ? "bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8]" 
                      : "bg-[#EEF4F4] dark:bg-[#182B2D] text-[#6B8586] dark:text-[#86A4A5]"
                  }`}>
                    {isOwned ? "AKTIF" : "TERJUAL"}
                  </span>
                </div>

                {/* Row 2: Weight */}
                <div className="flex justify-between items-baseline pt-0.5">
                  <div>
                    <span className="font-black text-base text-gray-900 dark:text-gray-100">
                      {Number(asset.weight).toLocaleString("id-ID", { maximumFractionDigits: 3 })}
                    </span>
                    <span className="text-xs font-bold text-gray-400 ml-1">gram</span>
                  </div>
                </div>

                {/* Row 3: Member Tag + Date + Action Buttons */}
                <div className="pt-2 border-t border-[#E4EFEF] dark:border-[#1B3134] flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-400">
                    <span className={memberTagClass}>
                      {asset.memberName || "Haikal"}
                    </span>
                    <span>•</span>
                    <span>
                      {new Date(asset.purchaseDate).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                    {asset.fundingSource === "ACCOUNT" && asset.accountName && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] text-[9.5px] font-extrabold">
                        {asset.accountName}
                      </span>
                    )}
                    {asset.fundingSource === "SAVINGS" && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[9.5px] font-extrabold">
                        {asset.goalName || "Tabungan"}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenDetail(asset);
                      }}
                      className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
                      title="Detail Aset"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Info Modal for "Prinsip Fitur Emas" */}
      {isInfoModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 text-left">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-[12px] animate-in fade-in duration-300" onClick={() => setIsInfoModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white dark:bg-[#101E20] rounded-[28px] p-6 shadow-2xl border border-[#E4EFEF] dark:border-[#1B3134] animate-in zoom-in-95 duration-200 space-y-4">
            <div className="flex justify-between items-center border-b border-[#E4EFEF] dark:border-[#1B3134] pb-3">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                <h3 className="font-black text-base text-[#0F2324] dark:text-[#EAF3F3]">Prinsip Fitur Emas</h3>
              </div>
              <button onClick={() => setIsInfoModalOpen(false)} className="text-[#7A9596] hover:text-[#0F2324] dark:hover:text-[#EAF3F3] p-1 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#5C7677] dark:text-[#98B4B5] leading-relaxed font-medium">
              Modul Emas digunakan untuk mencatat portofolio aset emas fisik. Saat membeli emas, Anda dapat memilih memotong saldo langsung dari <strong>Rekening</strong>, <strong>Tabungan / Target</strong>, atau <strong>Catat Saja</strong> (untuk aset lama/hadiah). Saat menjual emas, hasil jual juga bisa langsung dimasukkan ke Rekening atau Tabungan.
            </p>
            <button
              onClick={() => setIsInfoModalOpen(false)}
              className="w-full py-3 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white font-black rounded-2xl text-xs shadow-md active:scale-95 cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Filter Jenis Emas Bottom Sheet */}
      {isTypeFilterOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-end sm:items-center justify-center sm:p-4 text-left">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-[12px] animate-in fade-in duration-300" onClick={() => setIsTypeFilterOpen(false)} />
          <div className="relative w-full sm:max-w-xs bg-white dark:bg-[#101E20] rounded-t-[32px] sm:rounded-[32px] p-6 shadow-2xl border border-[#E4EFEF] dark:border-[#1B3134] animate-in slide-in-from-bottom sm:zoom-in-95 duration-200 space-y-4">
            {/* Top Drag Indicator */}
            <div className="sm:hidden flex justify-center -mt-2 mb-1">
              <div className="w-12 h-1.5 rounded-full bg-gray-300 dark:bg-gray-600" />
            </div>

            <div className="flex justify-between items-center border-b border-[#E4EFEF] dark:border-[#1B3134] pb-3">
              <div>
                <h3 className="font-black text-xs uppercase tracking-widest text-gray-900 dark:text-gray-100">Filter Jenis Emas</h3>
                <p className="text-[10px] text-gray-400 font-bold mt-0.5">Pilih jenis aset emas</p>
              </div>
              <div className="flex items-center gap-2">
                {tempType !== "all" && (
                  <button
                    onClick={() => setTempType("all")}
                    className="text-[10px] font-bold text-amber-500 hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                )}
                <button onClick={() => setIsTypeFilterOpen(false)} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => setTempType("all")}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${tempType === "all" ? "bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] border border-[#0B6A6D]/30 dark:border-[#55E3A8]/30" : "text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]"}`}
              >
                <span>Semua Jenis Emas</span>
                {tempType === "all" && <CheckCircle2 className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />}
              </button>
              <button
                onClick={() => setTempType("LOGAM_MULIA")}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${tempType === "LOGAM_MULIA" ? "bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] border border-[#0B6A6D]/30 dark:border-[#55E3A8]/30" : "text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]"}`}
              >
                <span className="flex items-center gap-2">
                  <GoldCoinIcon className="w-4 h-4" /> Logam Mulia
                </span>
                {tempType === "LOGAM_MULIA" && <CheckCircle2 className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />}
              </button>
              <button
                onClick={() => setTempType("PERHIASAN")}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${tempType === "PERHIASAN" ? "bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] border border-[#0B6A6D]/30 dark:border-[#55E3A8]/30" : "text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]"}`}
              >
                <span>💍 Perhiasan</span>
                {tempType === "PERHIASAN" && <CheckCircle2 className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />}
              </button>
            </div>

            <button
              onClick={() => {
                setSelectedType(tempType);
                setIsTypeFilterOpen(false);
              }}
              className="w-full py-3 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-black rounded-2xl text-xs shadow-md active:scale-95 transition-all cursor-pointer"
            >
              Terapkan
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Modals */}
      <GoldModal
        isOpen={isGoldModalOpen}
        onClose={() => setIsGoldModalOpen(false)}
        members={members}
        fundingContext={fundingContext}
        initialData={modalInitialData}
        onSuccess={handleSuccess}
      />

      <SellGoldModal
        isOpen={isSellModalOpen}
        onClose={() => setIsSellModalOpen(false)}
        asset={targetSellAsset}
        members={members}
        fundingContext={fundingContext}
        onSuccess={handleSuccess}
      />

      <GoldDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        asset={detailAsset}
        onEdit={handleOpenEdit}
        onSell={handleOpenSell}
        onDelete={(id) => setDeleteTargetId(id)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={handleDelete}
        title="Hapus Aset Emas"
        message={
          assets.find((a) => a.id === deleteTargetId)?.purchaseTransactionId ||
          assets.find((a) => a.id === deleteTargetId)?.saleTransactionId
            ? "Apakah Anda yakin ingin menghapus data emas ini? Transaksi pemotongan/penambahan saldo rekening atau tabungan yang terkait juga akan ikut dihapus dan saldo akan dikembalikan."
            : "Apakah Anda yakin ingin menghapus data emas ini? Data yang dihapus tidak dapat dikembalikan."
        }
        confirmLabel="Ya, Hapus"
      />
    </div>
  );
}
