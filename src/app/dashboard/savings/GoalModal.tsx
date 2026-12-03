"use client";

import { useState, useTransition } from "react";
import { X, Loader2, Target, Trophy } from "lucide-react";
import { addGoal, updateGoal } from "@/app/actions/goals";
import { formatRupiah } from "@/lib/format";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { useEffect } from "react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialData?: any;
}

export default function GoalModal({ isOpen, onClose, initialData }: Props) {
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      setName(initialData.name);
      setTargetAmount(Number(initialData.targetAmount).toLocaleString("id-ID"));
    } else {
      setName("");
      setTargetAmount("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialData]);

  if (!isOpen) return null;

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

    startTransition(async () => {
      const res = initialData 
        ? await updateGoal(initialData.id, name, cleanAmount)
        : await addGoal(name, cleanAmount);
        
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
