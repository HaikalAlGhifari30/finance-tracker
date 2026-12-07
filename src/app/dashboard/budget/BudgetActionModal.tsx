"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, Save, Plus, Trash2, AlertCircle, Lock, Unlock } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { upsertBudgetItems } from "@/app/actions/budget";
import { toast } from "sonner";
import { formatRupiah, unformatRupiah } from "@/lib/format";
import ConfirmationModal from "@/components/ui/ConfirmationModal";

interface BudgetActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodId: string;
  allCategories: any[];
  existingItems: any[];
  onSuccess: () => void;
  totalBudget: number;
  totalSpent: number;
  availableBalance: number;
}

export default function BudgetActionModal({ 
  isOpen, 
  onClose, 
  periodId, 
  allCategories, 
  existingItems,
  onSuccess,
  totalBudget,
  totalSpent,
  availableBalance
}: BudgetActionModalProps) {
  const [isPending, startTransition] = useTransition();
  const [localTotalBudget, setLocalTotalBudget] = useState("");
  const [items, setItems] = useState<{ categoryId: string; amount: string; locked: boolean }[]>([]);
  // Ref always holds the latest items — avoids stale closure in blur/submit handlers
  const itemsRef = useRef<{ categoryId: string; amount: string; locked: boolean }[]>([]);
  const [mounted, setMounted] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [itemToDeleteIndex, setItemToDeleteIndex] = useState<number | null>(null);

  // Keep ref in sync with state
  useEffect(() => { itemsRef.current = items; }, [items]);

  useEffect(() => {
    setMounted(true);
    setLocalTotalBudget(formatRupiah(totalBudget.toString()));
    if (existingItems.length > 0) {
      setItems(existingItems.map(item => ({
        categoryId: item.categoryId,
        amount: formatRupiah(Number(item.amount)),
        locked: false  // All start unlocked; user locking happens on blur
      })));
    } else {
      setItems([]);
    }
  }, [existingItems, totalBudget]);

  if (!isOpen || !mounted) return null;

  const handleAddItem = () => {
    // Find first category not already in items
    const availableCategory = allCategories.find(c => !items.find(i => i.categoryId === c.id));
    if (!availableCategory) {
      toast.error("Semua kategori sudah ditambahkan");
      return;
    }
    setItems([...items, { categoryId: availableCategory.id, amount: "", locked: false }]);
  };

  const handleRemoveItem = (index: number) => {
    setItemToDeleteIndex(index);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmRemove = () => {
    if (itemToDeleteIndex !== null) {
      setItems(items.filter((_, i) => i !== itemToDeleteIndex));
      setItemToDeleteIndex(null);
      setIsDeleteConfirmOpen(false);
    }
  };

  const handleUpdateItem = (index: number, field: string, value: string) => {
    // Use functional update to always work on latest state (avoids stale closure)
    setItems(prev => {
      const newItems = prev.map(item => ({ ...item }));
      if (field === "amount") {
        newItems[index].amount = formatRupiah(value);
      } else {
        newItems[index].categoryId = value;
      }
      return newItems;
    });
  };

  const roundToK = (val: number) => Math.round(val / 1000) * 1000;

  // Distribute `budget` across `indices` proportionally (or equally if sumCurrent=0).
  // Returns new amounts as integers (rounded to 1000). Last index absorbs remainder.
  const distributeRemaining = (
    budget: number,
    indices: number[],
    currentItems: typeof items
  ): Record<number, number> => {
    const result: Record<number, number> = {};
    if (indices.length === 0) return result;

    const sumCurrent = indices.reduce(
      (s, i) => s + (Math.round(parseFloat(unformatRupiah(currentItems[i].amount)) || 0)), 0
    );

    let distributed = 0;
    indices.forEach((i, idx) => {
      let newVal: number;
      const isLast = idx === indices.length - 1;
      if (isLast) {
        newVal = Math.max(0, budget - distributed);
      } else if (sumCurrent > 0) {
        const currentVal = Math.round(parseFloat(unformatRupiah(currentItems[i].amount)) || 0);
        newVal = roundToK(Math.round((currentVal / sumCurrent) * budget));
        if (newVal < 0) newVal = 0;
        distributed += newVal;
      } else {
        newVal = roundToK(Math.floor(budget / indices.length));
        distributed += newVal;
      }
      result[i] = newVal;
    });
    return result;
  };

  /**
   * onBlur handler for a budget amount field.
   * Uses setItems(prev=>) so it always reads the LATEST state (no stale closure).
   * - Locks the current field.
   * - Distributes remaining budget to all UNLOCKED fields proportionally.
   */
  const handleBlurAmount = (index: number) => {
    const targetBudgetVal = Math.round(parseFloat(unformatRupiah(localTotalBudget)) || 0);

    setItems(prevItems => {
      const thisVal = Math.round(parseFloat(unformatRupiah(prevItems[index].amount)) || 0);
      const newItems = prevItems.map(item => ({ ...item }));
      newItems[index].amount = formatRupiah(thisVal.toString());
      newItems[index].locked = true;

      const lockedSum = newItems.reduce(
        (s, item) => item.locked ? s + (Math.round(parseFloat(unformatRupiah(item.amount)) || 0)) : s, 0
      );
      const remaining = targetBudgetVal - lockedSum;
      const unlockedIndices = newItems.map((_, i) => i).filter(i => !newItems[i].locked);

      if (unlockedIndices.length > 0 && remaining >= 0) {
        const distributed = distributeRemaining(remaining, unlockedIndices, newItems);
        unlockedIndices.forEach(i => {
          newItems[i].amount = formatRupiah((distributed[i] ?? 0).toString());
        });
      }

      return newItems;
    });
  };

  // Unlock a single locked item (allow it to be freely distributed again)
  const handleUnlockItem = (index: number) => {
    setItems(prev => prev.map((item, i) => ({
      ...item,
      locked: i === index ? false : item.locked
    })));
    toast.info("Kunci dilepas. Nominal akan disesuaikan otomatis.");
  };

  // Bagi Rata: unlock all and distribute equally
  const handleAutoDistribute = () => {
    const targetBudgetVal = Math.round(parseFloat(unformatRupiah(localTotalBudget)) || 0);
    if (items.length === 0) return;
    const share = roundToK(Math.floor(targetBudgetVal / items.length));
    const newItems = items.map((item, idx) => ({
      ...item,
      locked: false,
      amount: formatRupiah((
        idx === items.length - 1
          ? Math.max(0, targetBudgetVal - share * (items.length - 1))
          : share
      ).toString())
    }));
    setItems(newItems);
    toast.success("Budget dibagi rata — semua kunci dilepas");
  };

  // Sesuaikan Proporsional: unlock all and scale proportionally
  const handleScaleProportionally = () => {
    const targetBudgetVal = Math.round(parseFloat(unformatRupiah(localTotalBudget)) || 0);
    const currentSum = items.reduce(
      (s, item) => s + (Math.round(parseFloat(unformatRupiah(item.amount)) || 0)), 0
    );
    if (currentSum === 0) { handleAutoDistribute(); return; }

    let distributedSoFar = 0;
    const newItems = items.map((item, idx) => {
      const currentVal = Math.round(parseFloat(unformatRupiah(item.amount)) || 0);
      let newVal: number;
      if (idx === items.length - 1) {
        newVal = Math.max(0, targetBudgetVal - distributedSoFar);
      } else {
        newVal = roundToK(Math.round((currentVal / currentSum) * targetBudgetVal));
        if (newVal < 0) newVal = 0;
        distributedSoFar += newVal;
      }
      return { ...item, locked: false, amount: formatRupiah(newVal.toString()) };
    });
    setItems(newItems);
    toast.success("Disesuaikan proporsional — semua kunci dilepas");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const targetBudgetVal = parseFloat(unformatRupiah(localTotalBudget)) || 0;
    const maxAllowed = availableBalance + totalSpent;
    if (targetBudgetVal > maxAllowed) {
      toast.error(`Total budget melebihi saldo tersedia (Maksimal: Rp ${maxAllowed.toLocaleString('id-ID')})`);
      return;
    }

    // Read from ref to get the LATEST state (not stale closure from submit event)
    const currentItems = itemsRef.current;
    const validItems = currentItems.filter(i =>
      i.categoryId && i.amount !== "" && parseFloat(unformatRupiah(i.amount)) > 0
    );
    const sumItems = validItems.reduce((sum, i) => sum + parseFloat(unformatRupiah(i.amount)), 0);

    if (Math.round(sumItems) !== Math.round(targetBudgetVal) && currentItems.length > 0) {
      toast.error(`Jumlah nominal kategori (Rp ${Math.round(sumItems).toLocaleString("id-ID")}) harus sama dengan Total Budget (Rp ${Math.round(targetBudgetVal).toLocaleString("id-ID")})`);
      return;
    }

    startTransition(async () => {
      try {
        const { updateBudgetPeriodTotal } = await import("@/app/actions/budget");
        await updateBudgetPeriodTotal(periodId, targetBudgetVal);
        await upsertBudgetItems(periodId, validItems.map(i => ({
          categoryId: i.categoryId,
          amount: parseFloat(unformatRupiah(i.amount))
        })));
        toast.success("Alokasi berhasil disimpan");
        onSuccess();
        onClose();
      } catch (error) {
        toast.error("Gagal menyimpan alokasi");
      }
    });
  };

  const sumCategories = items.reduce((sum, item) => sum + (parseFloat(unformatRupiah(item.amount)) || 0), 0);
  const targetBudgetNumber = parseFloat(unformatRupiah(localTotalBudget)) || 0;
  const isBudgetUnbalanced = sumCategories !== targetBudgetNumber && items.length > 0;

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-[#051819]/65 backdrop-blur-sm animate-in fade-in duration-300" onClick={onClose} />
      
      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#101E20] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 rounded-[28px] border border-[#E4EFEF] dark:border-[#1B3134] flex flex-col max-h-[88dvh]">
        <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] px-5 py-4 text-white flex justify-between items-center gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base md:text-lg font-black text-white tracking-tight truncate">Edit Alokasi Dana</h3>
            <p className="text-[11px] font-medium text-white/80 truncate">Atur batas pengeluaran per kategori</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="w-8 h-8 rounded-full bg-white/15 border border-white/25 hover:bg-white/25 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1 flex flex-col space-y-4 sm:space-y-5">
          {/* Total Budget Input */}
          <div className="p-4 bg-[#F4F9F8] dark:bg-[#0D1E20] rounded-2xl border border-[#DCEAEA] dark:border-[#1B3538] space-y-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5">
              <div className="space-y-0.5">
                <label className="text-[11px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] uppercase tracking-wider block">
                  Total Budget Bulanan (Rp)
                </label>
                <p className="text-[11px] text-[#5C7677] dark:text-[#86A4A5] font-semibold">
                  Saldo Tersedia: Rp {availableBalance.toLocaleString("id-ID")}
                </p>
              </div>
              <input
                type="text"
                required
                value={localTotalBudget}
                onChange={(e) => setLocalTotalBudget(formatRupiah(e.target.value))}
                placeholder="Contoh: 4.000.000"
                className="w-full sm:w-48 bg-white dark:bg-[#101E20] rounded-2xl px-4 py-2.5 text-base font-black text-[#0B6A6D] dark:text-[#55E3A8] border border-[#DCEAEA] dark:border-[#1E3639] focus:outline-none focus:border-[#0B6A6D] transition-all text-right tabular-nums"
              />
            </div>
            
            {/* Warning banner when unbalanced */}
            {isBudgetUnbalanced && (
              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 animate-in fade-in duration-200">
                <div className="text-[10px] font-bold text-amber-800 dark:text-amber-400">
                  ⚠️ Total kategori (Rp {sumCategories.toLocaleString("id-ID")}) belum sesuai dengan Budget (Rp {targetBudgetNumber.toLocaleString("id-ID")})
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={handleScaleProportionally}
                    className="flex-1 sm:flex-none px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
                  >
                    Sesuaikan
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoDistribute}
                    className="flex-1 sm:flex-none px-3 py-1.5 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
                  >
                    Bagi Rata
                  </button>
                </div>
              </div>
            )}

            {/* Always-visible distribution buttons */}
            {items.length > 0 && !isBudgetUnbalanced && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleScaleProportionally}
                  className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-800/60 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all hover:bg-gray-200 dark:hover:bg-gray-700"
                >
                  ↕ Sesuaikan Proporsional
                </button>
                <button
                  type="button"
                  onClick={handleAutoDistribute}
                  className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-800/60 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all hover:bg-gray-200 dark:hover:bg-gray-700"
                >
                  ÷ Bagi Rata
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3 flex-1">
            {items.map((item, index) => (
              <div
                key={index}
                className={`flex flex-col sm:flex-row sm:items-end gap-3 p-4 rounded-2xl border group transition-all ${
                  item.locked
                    ? "bg-amber-50/40 dark:bg-amber-950/10 border-amber-400/50 dark:border-amber-500/30"
                    : "bg-[#F7FAFA] dark:bg-[#0D1A1C] border-[#E4EFEF] dark:border-[#1B3134] hover:border-[#0B6A6D]/30"
                }`}
              >
                <div className="flex-1 space-y-1.5 w-full">
                  <label className="text-[10.5px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider ml-0.5">
                    Pilih Kategori
                  </label>
                  <select
                    value={item.categoryId}
                    onChange={(e) => handleUpdateItem(index, "categoryId", e.target.value)}
                    className="w-full bg-white dark:bg-[#101E20] rounded-xl px-3.5 py-2.5 text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] border border-[#DCEAEA] dark:border-[#1E3639] focus:outline-none focus:border-[#0B6A6D] transition-all cursor-pointer"
                  >
                    {allCategories.map((cat) => (
                      <option
                        key={cat.id}
                        value={cat.id}
                        disabled={items.some((i, idx) => i.categoryId === cat.id && idx !== index)}
                      >
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="flex-1 space-y-1.5 w-full">
                  <label className="text-[10.5px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider ml-0.5">
                    Nominal Budget (Rp)
                  </label>
                  <input
                    type="text"
                    value={item.amount}
                    onChange={(e) => handleUpdateItem(index, "amount", e.target.value)}
                    onBlur={() => handleBlurAmount(index)}
                    placeholder="Contoh: 1.000.000"
                    className={`w-full bg-white dark:bg-[#101E20] rounded-xl px-3.5 py-2.5 text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] border focus:outline-none transition-all ${
                      item.locked
                        ? "border-amber-400/70 focus:border-amber-500"
                        : "border-[#DCEAEA] dark:border-[#1E3639] focus:border-[#0B6A6D]"
                    }`}
                  />
                </div>

                {/* Lock & Delete buttons aligned horizontally */}
                <div className="flex items-center justify-end gap-1.5 w-full sm:w-auto shrink-0 pt-1 sm:pt-0">
                  <button
                    type="button"
                    onClick={() => item.locked ? handleUnlockItem(index) : handleBlurAmount(index)}
                    title={item.locked ? "Klik untuk buka kunci (nilai bisa berubah)" : "Klik untuk kunci nilai ini"}
                    className={`p-2.5 rounded-xl transition-all cursor-pointer ${
                      item.locked
                        ? "text-amber-600 bg-amber-100/80 dark:bg-amber-500/15 hover:bg-amber-200/80"
                        : "text-[#8CA3A4] dark:text-gray-500 hover:text-[#0B6A6D] hover:bg-[#EBF6F6] dark:hover:bg-[#162C2E]"
                    }`}
                  >
                    {item.locked
                      ? <Lock className="w-4 h-4" />
                      : <Unlock className="w-4 h-4" />
                    }
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(index)}
                    title="Hapus kategori"
                    className="p-2.5 text-[#8CA3A4] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-all cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {items.length === 0 && (
              <div className="py-10 text-center border-2 border-dashed border-[#DAE8E8] dark:border-[#1F373A] rounded-2xl">
                <AlertCircle className="w-9 h-9 text-[#9BB4B5] mx-auto mb-2" />
                <p className="text-xs font-bold text-[#6B8586]">Belum ada kategori ditambahkan</p>
              </div>
            )}

            <button
              type="button"
              onClick={handleAddItem}
              className="w-full py-3.5 border-2 border-dashed border-[#DAE8E8] dark:border-[#1F373A] rounded-2xl text-[#5C7677] hover:text-[#0B6A6D] hover:border-[#0B6A6D]/40 transition-all flex items-center justify-center gap-2 font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tambah Kategori
            </button>
          </div>

          <div className="pt-4 border-t border-[#E4EFEF] dark:border-[#1B3134] flex gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 bg-[#F4F8F8] dark:bg-[#142527] text-[#5C7677] dark:text-[#98B4B5] font-extrabold text-xs uppercase tracking-wider rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] hover:bg-[#EAF3F3] transition-all active:scale-95 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-[1.5] px-4 py-3 bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white font-black text-xs uppercase tracking-wider rounded-2xl hover:brightness-110 transition-all shadow-md flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {isPending ? "Menyimpan..." : <><Save className="w-4 h-4" /> Simpan Alokasi</>}
            </button>
          </div>
        </form>
      </div>

      <ConfirmationModal
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        onConfirm={handleConfirmRemove}
        title="Hapus Kategori?"
        message="Apakah Anda yakin ingin menghapus kategori ini dari alokasi dana? Anggaran untuk kategori ini akan dihilangkan."
        confirmText="Ya, Hapus"
        variant="danger"
      />
    </div>
  );

  return createPortal(modalContent, document.body);
}
