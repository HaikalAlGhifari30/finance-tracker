"use client";

import { useState, useTransition } from "react";
import { X, Loader2, ListPlus, Trash2 } from "lucide-react";
import { addCategory, deleteCategory } from "@/app/actions/categories";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  categories: any[];
}

export default function CategoryModal({ isOpen, onClose, categories }: Props) {
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    startTransition(async () => {
      // Send 'INCOME' type to the server action
      const res = await addCategory(name.trim(), "INCOME");
      if (res.error) {
        toast.error(res.error);
      } else {
        setName("");
        toast.success("Kategori pemasukan berhasil ditambahkan");
      }
    });
  };

  const handleDelete = (id: string) => {
    setCategoryToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!categoryToDelete) return;
    const res = await deleteCategory(categoryToDelete);
    if (res?.error) {
      toast.error(res.error);
    } else {
      toast.success("Kategori berhasil dihapus");
    }
    setIsDeleteDialogOpen(false);
    setCategoryToDelete(null);
  };

  const content = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[6px] animate-in fade-in duration-300" onClick={onClose} />

      <div className="relative w-full max-w-xl bg-white dark:bg-[#101E20] rounded-[32px] shadow-[0_20px_50px_rgba(0,0,0,0.3)] overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] animate-in zoom-in-95 duration-300 flex flex-col max-h-[85vh]">
        <div className="px-6 md:px-10 py-6 md:py-8 border-b border-[#E4EFEF] dark:border-[#1B3134] flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/30">
          <div className="flex items-center gap-4 text-left">
            <div className="p-3 bg-[#E9F7F5] dark:bg-[#143032] rounded-2xl">
              <ListPlus className="w-6 h-6 text-[#0B6A6D] dark:text-[#55E3A8]" />
            </div>
            <div>
              <h3 className="font-black text-2xl text-gray-900 dark:text-gray-100 tracking-tight">Kategori Pemasukan</h3>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-0.5">Atur sumber pemasukan Anda</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 md:p-10 space-y-8 md:space-y-10 overflow-y-auto no-scrollbar text-left">
          <div className="space-y-4">
            <h4 className="text-[11px] font-black text-gray-400 uppercase tracking-widest px-1">Buat Kategori Baru</h4>
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 md:gap-4">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="cth: Gaji, Bonus, Dividen..."
                className="flex-1 px-4 md:px-6 py-3 md:py-4 rounded-2xl border-2 border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-bold"
              />
              <button
                type="submit"
                disabled={isPending}
                className="bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-black px-6 md:px-8 py-3 md:py-4 rounded-2xl shadow-lg shadow-teal-900/20 disabled:opacity-70 transition-all active:scale-95 whitespace-nowrap cursor-pointer"
              >
                {isPending ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : "Tambah"}
              </button>
            </form>
          </div>

          <div className="space-y-4">
            <h4 className="text-[11px] font-black text-gray-400 uppercase tracking-widest px-1">Daftar Kategori</h4>
            {categories.length === 0 ? (
              <div className="p-12 text-center border-2 border-dashed border-[#E4EFEF] dark:border-[#1B3134] rounded-[32px]">
                <p className="text-gray-400 font-bold italic">Belum ada kategori yang terdaftar.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between p-5 rounded-[24px] border-2 bg-white dark:bg-gray-900/50 border-gray-50 dark:border-gray-800 hover:border-[#0B6A6D]/40 dark:hover:border-[#55E3A8]/40 transition-all group"
                  >
                    <span className="font-black text-sm text-gray-800 dark:text-gray-200">
                      {cat.name}
                    </span>
                    <button
                      onClick={() => handleDelete(cat.id)}
                      className="text-gray-400 hover:text-rose-500 p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all opacity-80 hover:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <ConfirmDialog 
        isOpen={isDeleteDialogOpen}
        title="Hapus Kategori"
        message="Hapus kategori ini? Data pemasukan dengan kategori ini akan kehilangan label kategorinya."
        confirmLabel="Hapus Sekarang"
        onConfirm={handleConfirmDelete}
        onCancel={() => setIsDeleteDialogOpen(false)}
      />
    </div>
  );

  return createPortal(content, document.body);
}
