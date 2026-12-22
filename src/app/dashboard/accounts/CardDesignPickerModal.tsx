"use client";

import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { X, Search, Check, Sparkles, Palette } from "lucide-react";
import { toast } from "sonner";
import BankCardVisual from "@/components/accounts/BankCardVisual";
import {
  CARD_DESIGNS,
  getMatchingCardDesigns,
  resolveCardDesign,
  type CardDesignPreset,
} from "@/lib/card-designs";
import { updateAccountCardDesign } from "@/app/actions/accounts";
import { useAnimatedMount } from "@/components/motion/useMotion";

export interface CardDesignPickerAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
  accountNumber?: string | null;
  cardDesign?: string | null;
}

interface CardDesignPickerModalProps {
  account: CardDesignPickerAccount | null;
  memberName?: string | null;
  onClose: () => void;
  onSaved: (designId: string) => void;
}

export default function CardDesignPickerModal({
  account,
  memberName,
  onClose,
  onSaved,
}: CardDesignPickerModalProps) {
  const { mounted, isExiting } = useAnimatedMount(Boolean(account), 200);
  const [cachedAccount, setCachedAccount] = useState<CardDesignPickerAccount | null>(account);
  const [cachedMemberName, setCachedMemberName] = useState<string | null | undefined>(memberName);

  const initialDesign = account
    ? resolveCardDesign(account.name, account.type, account.cardDesign)
    : CARD_DESIGNS[0];

  const [selectedId, setSelectedId] = useState<string>(initialDesign.id);
  const [search, setSearch] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  if (
    account &&
    (account.id !== cachedAccount?.id || account.cardDesign !== cachedAccount?.cardDesign)
  ) {
    setCachedAccount(account);
    setCachedMemberName(memberName);
    setSelectedId(resolveCardDesign(account.name, account.type, account.cardDesign).id);
    setSearch("");
  }

  const activeAccount = account ?? cachedAccount;
  const activeMemberName = account ? memberName : cachedMemberName;
  const activeInitialDesign = activeAccount
    ? resolveCardDesign(activeAccount.name, activeAccount.type, activeAccount.cardDesign)
    : CARD_DESIGNS[0];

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

  const matchingDesigns = useMemo(() => {
    if (!activeAccount) return [];
    return getMatchingCardDesigns(activeAccount.name, activeAccount.type);
  }, [activeAccount]);

  const matchingIds = useMemo(
    () => new Set(matchingDesigns.map((d) => d.id)),
    [matchingDesigns]
  );

  const filteredDesigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return CARD_DESIGNS;
    return CARD_DESIGNS.filter(
      (d) =>
        d.label.toLowerCase().includes(q) ||
        d.brandGroup.toLowerCase().includes(q) ||
        d.subtitle.toLowerCase().includes(q) ||
        d.keywords.some((kw) => kw.includes(q))
    );
  }, [search]);

  const otherDesigns = useMemo(() => {
    if (search.trim()) return filteredDesigns;
    return filteredDesigns.filter((d) => !matchingIds.has(d.id));
  }, [filteredDesigns, matchingIds, search]);

  const selectedPreset = useMemo(
    () => CARD_DESIGNS.find((d) => d.id === selectedId) || activeInitialDesign,
    [selectedId, activeInitialDesign]
  );

  if (!mounted || !activeAccount || typeof document === "undefined") return null;

  const handleSave = async () => {
    if (!account) return;
    setIsSaving(true);
    try {
      const res = await updateAccountCardDesign(activeAccount.id, selectedId);
      if (res.success) {
        toast.success(`Desain kartu ${activeAccount.name} diperbarui`);
        onSaved(selectedId);
        onClose();
      } else {
        toast.error(res.error || "Gagal menyimpan desain kartu");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan desain");
    } finally {
      setIsSaving(false);
    }
  };

  const renderDesignTile = (design: CardDesignPreset) => {
    const isActive = selectedId === design.id;
    return (
      <button
        key={design.id}
        type="button"
        onClick={() => setSelectedId(design.id)}
        className={`ft-press group text-left rounded-2xl p-1.5 cursor-pointer border-2 ${
          isActive
            ? "border-[#0B6A6D] dark:border-[#55E3A8] bg-[#EBF6F6]/70 dark:bg-[#143033]"
            : "border-transparent hover:border-[#D5E6E6] dark:hover:border-[#213A3D] bg-transparent"
        }`}
      >
        <div className="relative">
          <BankCardVisual
            name={activeAccount.name}
            type={activeAccount.type}
            balance={activeAccount.balance}
            presetOverride={design}
            mode="preview"
          />
          {isActive && (
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#0B6A6D] dark:bg-[#55E3A8] text-white dark:text-[#082426] flex items-center justify-center shadow-md ring-2 ring-white dark:ring-[#101E20]">
              <Check className="w-3 h-3 stroke-[3]" />
            </span>
          )}
        </div>
        <p className="mt-1.5 px-0.5 text-[11px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] truncate leading-tight">
          {design.label}
        </p>
        <p className="px-0.5 text-[9.5px] font-semibold text-[#7A9596] dark:text-[#86A4A5] truncate">
          {design.brandGroup}
        </p>
      </button>
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center sm:p-4">
      <div
        className={`fixed inset-0 bg-[#051819]/75 backdrop-blur-md ${
          isExiting ? "ft-backdrop-exit pointer-events-none" : "ft-backdrop-enter"
        }`}
        onClick={onClose}
      />

      <div
        className={`w-full sm:max-w-2xl relative z-10 overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl flex flex-col max-h-[92dvh] origin-bottom sm:origin-center ${
          isExiting ? "ft-sheet-exit sm:ft-modal-exit pointer-events-none" : "ft-sheet-enter sm:ft-modal-enter"
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E4EFEF] dark:border-[#1B3134] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EBF6F6] dark:bg-[#142F32] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
              <Palette className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-[#0F2324] dark:text-[#EAF3F3] leading-tight truncate">
                Pilih Desain Kartu
              </h2>
              <p className="text-[11px] font-medium text-[#6B8586] dark:text-[#86A4A5] truncate">
                {activeAccount.name} · {selectedPreset.label}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup katalog desain kartu"
            className="w-8 h-8 rounded-full bg-[#F2F7F7] dark:bg-[#152A2C] hover:bg-[#E4EFEF] dark:hover:bg-[#1C3639] flex items-center justify-center text-[#5C7677] dark:text-[#98B4B5] ft-press-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Preview + Search */}
        <div className="px-5 pt-4 pb-3 bg-white dark:bg-[#0C181A] fintrack-geo-pattern-light border-b border-[#E4EFEF] dark:border-[#1B3134] space-y-3 shrink-0">
          <div className="max-w-[300px] sm:max-w-[320px] mx-auto">
            <BankCardVisual
              name={activeAccount.name}
              type={activeAccount.type}
              balance={activeAccount.balance}
              accountNumber={activeAccount.accountNumber}
              memberName={activeMemberName}
              presetOverride={selectedPreset}
              mode="hero"
            />
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7A9596] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari desain: BCA, Xpresi, Mandiri, blu, Jago, GoPay, Minimal..."
              className="w-full pl-9 pr-8 py-2.5 bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] rounded-xl text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] placeholder:text-[#8BA3A4] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A9596] hover:text-[#0F2324] dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Design Catalog */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-5">
          {!search.trim() && matchingDesigns.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 px-1">
                <Sparkles className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                <h3 className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3]">
                  Cocok untuk &quot;{activeAccount.name}&quot;
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {matchingDesigns.map(renderDesignTile)}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-black text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-1">
              {search.trim()
                ? `Hasil Pencarian (${otherDesigns.length})`
                : "Desain Kartu Lainnya"}
            </h3>
            {otherDesigns.length === 0 ? (
              <p className="text-xs font-semibold text-[#7A9596] text-center py-8">
                Tidak ada desain yang cocok dengan &quot;{search}&quot;
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {otherDesigns.map(renderDesignTile)}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white dark:bg-[#101E20] border-t border-[#E4EFEF] dark:border-[#1B3134] flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#142527] text-[#5C7677] dark:text-[#8DA9AA] font-extrabold text-xs uppercase tracking-wider hover:bg-[#F3F8F8] dark:hover:bg-[#1A2F31] transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="flex-[1.7] py-3 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-teal-900/25 hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? "Menyimpan..." : "Terapkan Desain"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
