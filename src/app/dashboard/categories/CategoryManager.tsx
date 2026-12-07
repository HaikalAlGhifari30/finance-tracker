"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { addCategory, updateCategory, deleteCategory } from "@/app/actions/categories";
import { Loader2, Plus, Trash2, Edit2, Check, X, Tag, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/ui/GlassCard";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface CategoryItem {
  id: string;
  name: string;
  type: string;
}

export function CategoryManager({
  initialCategories,
  usageMap = {},
}: {
  initialCategories: CategoryItem[];
  usageMap?: Record<string, number>;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"EXPENSE" | "INCOME">("INCOME");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [categoryToDelete, setCategoryToDelete] = useState<CategoryItem | null>(null);

  const expenseCategories = useMemo(
    () => initialCategories.filter((c) => c.type === "EXPENSE"),
    [initialCategories]
  );
  const incomeCategories = useMemo(
    () => initialCategories.filter((c) => c.type === "INCOME"),
    [initialCategories]
  );
  const displayedCategories = activeTab === "EXPENSE" ? expenseCategories : incomeCategories;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Nama kategori wajib diisi");
      return;
    }

    setLoading(true);
    const res = await addCategory(name.trim(), activeTab);
    setLoading(false);

    if (res.error) {
      toast.error(res.error);
    } else {
      setName("");
      toast.success("Kategori ditambahkan");
      router.refresh();
    }
  };

  const startEdit = (cat: CategoryItem) => {
    setEditingId(cat.id);
    setEditingName(cat.name);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editingName.trim()) {
      toast.error("Nama kategori wajib diisi");
      return;
    }
    setSavingEdit(true);
    const res = await updateCategory(id, editingName.trim());
    setSavingEdit(false);

    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success("Nama kategori diperbarui");
      setEditingId(null);
      router.refresh();
    }
  };

  const handleConfirmDelete = async () => {
    if (!categoryToDelete) return;
    const res = await deleteCategory(categoryToDelete.id);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Kategori dihapus");
      router.refresh();
    }
    setCategoryToDelete(null);
  };

  const deleteUsageCount = categoryToDelete ? usageMap[categoryToDelete.id] || 0 : 0;

  return (
    <div className="space-y-5 md:space-y-7 animate-fade-in text-left pb-10">
      {/* Summary Hero Card */}
      <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] rounded-[24px] p-5 md:p-6 text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/75">
              Pusat Pengaturan Kategori
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight mt-1 leading-none">
              {initialCategories.length} Kategori
            </h2>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5 text-[#CCF669]" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">Pemasukan</p>
            <p className="text-sm md:text-base font-black text-[#CCF669] mt-0.5 tabular-nums">
              {incomeCategories.length} kategori
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">Pengeluaran</p>
            <p className="text-sm md:text-base font-black text-white mt-0.5 tabular-nums">
              {expenseCategories.length} kategori
            </p>
          </div>
        </div>
      </div>

      {/* Type Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xs max-w-md">
        <button
          type="button"
          onClick={() => {
            setActiveTab("INCOME");
            setEditingId(null);
          }}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
            activeTab === "INCOME"
              ? "bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white shadow-xs"
              : "text-[#5C7677] dark:text-[#86A4A5] hover:bg-[#F3F8F8] dark:hover:bg-[#162C2E]"
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          Pemasukan ({incomeCategories.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("EXPENSE");
            setEditingId(null);
          }}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
            activeTab === "EXPENSE"
              ? "bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white shadow-xs"
              : "text-[#5C7677] dark:text-[#86A4A5] hover:bg-[#F3F8F8] dark:hover:bg-[#162C2E]"
          }`}
        >
          <TrendingDown className="w-3.5 h-3.5" />
          Pengeluaran ({expenseCategories.length})
        </button>
      </div>

      {/* Add Form */}
      <GlassCard className="p-4 md:p-5">
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              activeTab === "EXPENSE"
                ? "Tambah kategori pengeluaran (mis. Makan, Kosan, Hiburan)..."
                : "Tambah kategori pemasukan (mis. Gaji, Bonus, Freelance)..."
            }
            className="flex-1 px-4 py-3 rounded-2xl bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D]"
          />
          <button
            disabled={loading}
            type="submit"
            className="bg-gradient-to-r from-[#0B6A6D] to-[#128684] hover:brightness-110 text-white px-5 py-3 rounded-2xl font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Tambah Kategori
          </button>
        </form>
      </GlassCard>

      {/* Categories List */}
      <GlassCard className="overflow-hidden">
        {displayedCategories.length === 0 ? (
          <div className="p-10 text-center text-xs font-bold text-[#6B8586] dark:text-[#86A4A5]">
            Belum ada kategori {activeTab === "EXPENSE" ? "pengeluaran" : "pemasukan"}.
          </div>
        ) : (
          <div className="divide-y divide-[#EDF4F4] dark:divide-[#1B3134]">
            {displayedCategories.map((cat) => {
              const isEditing = editingId === cat.id;
              const usedCount = usageMap[cat.id] || 0;
              return (
                <div
                  key={cat.id}
                  className="px-4 py-3.5 md:px-6 flex items-center justify-between gap-3 hover:bg-[#F7FAFA] dark:hover:bg-[#132426] transition-colors"
                >
                  {isEditing ? (
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleSaveEdit(cat.id);
                          } else if (e.key === "Escape") {
                            setEditingId(null);
                          }
                        }}
                        className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#0B1718] border border-[#0B6A6D] text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSaveEdit(cat.id)}
                        className="p-2 rounded-xl bg-[#0B6A6D] text-white hover:brightness-110 cursor-pointer"
                        title="Simpan"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-2 rounded-xl bg-[#F4F8F8] dark:bg-[#142527] text-[#5C7677] hover:text-rose-500 cursor-pointer"
                        title="Batal"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="font-extrabold text-sm text-[#0F2324] dark:text-[#EAF3F3] truncate">
                          {cat.name}
                        </p>
                        {usedCount > 0 && (
                          <p className="text-[10.5px] font-semibold text-[#6B8586] dark:text-[#86A4A5]">
                            Dipakai di {usedCount} transaksi/tagihan
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          className="p-2 rounded-xl text-[#5C7677] hover:text-[#0B6A6D] hover:bg-[#EBF6F6] dark:hover:bg-[#162C2E] transition-colors cursor-pointer"
                          title="Ubah nama kategori"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCategoryToDelete(cat)}
                          className="p-2 rounded-xl text-[#5C7677] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors cursor-pointer"
                          title="Hapus kategori"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      <ConfirmDialog
        isOpen={Boolean(categoryToDelete)}
        title="Hapus Kategori?"
        message={
          deleteUsageCount > 0
            ? `Kategori "${categoryToDelete?.name}" sedang dipakai di ${deleteUsageCount} transaksi/tagihan. Jika dihapus, transaksi lama menjadi tanpa kategori dan item alokasi terkait ikut terhapus.`
            : `Kategori "${categoryToDelete?.name}" akan dihapus permanen.`
        }
        confirmLabel="Ya, Hapus"
        onConfirm={handleConfirmDelete}
        onCancel={() => setCategoryToDelete(null)}
      />
    </div>
  );
}
