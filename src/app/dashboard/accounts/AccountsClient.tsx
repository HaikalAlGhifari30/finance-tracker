"use client";

import { useState, useEffect, useRef } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { Plus, Wallet, ArrowRightLeft, CreditCard, Landmark, Smartphone, Banknote, MoreVertical, Pencil, Trash2, X, ChevronRight, Search, ChevronLeft, Calendar, ChevronDown, Scale, Palette, Eye, EyeOff } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ACCOUNT_ICONS, ACCOUNT_TYPES, PRESET_ACCOUNTS, getAccountBrand } from "@/lib/constants";
import { addAccount, updateAccount, deleteAccount, getTransferHistory } from "@/app/actions/accounts";
import { addTransaction } from "@/app/actions/transactions";
import { toast } from "sonner";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import { id } from "date-fns/locale";
import { formatRupiah, unformatRupiah } from "@/lib/format";
import { getMemberTagClass } from "@/lib/memberColors";
import { createPortal } from "react-dom";
import { MemberFilter } from "@/components/MemberFilter";
import { useRouter, useSearchParams } from "next/navigation";
import AccountDetailModal, { type SharedOriginRect } from "./AccountDetailModal";
import AdjustBalanceModal from "./AdjustBalanceModal";
import CardDesignPickerModal from "./CardDesignPickerModal";
import RollingNumber from "@/components/motion/RollingNumber";
import ScrollReveal from "@/components/motion/ScrollReveal";

interface Account {
  id: string;
  name: string;
  type: string;
  accountNumber: string | null;
  cardDesign?: string | null;
  balance: number;
  createdAt: Date;
  memberId?: string | null;
}

export default function AccountsClient({ initialAccounts, initialTransferHistory, initialTransferTotal, user, categories, members }: { initialAccounts: Account[], initialTransferHistory: any[], initialTransferTotal: number, user: any, categories: any[], members: any[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentMember = searchParams.get("member") || "all";
  const accountParam = searchParams.get("account");

  const [accounts, setAccounts] = useState<Account[]>(initialAccounts);
  useEffect(() => {
    setAccounts(initialAccounts);
  }, [initialAccounts]);

  // Filter accounts client-side
  const filteredAccounts = accounts.filter(acc => 
    currentMember === "all" ? true : acc.memberId === currentMember
  );

  // Detail Mutation, Adjust Balance & Card Design Modal States
  const [showBalances, setShowBalances] = useState(true);
  const [selectedDetailAccountId, setSelectedDetailAccountId] = useState<string | null>(null);
  const [detailOriginRect, setDetailOriginRect] = useState<SharedOriginRect | null>(null);
  const [adjustTargetAccountId, setAdjustTargetAccountId] = useState<string | null>(null);
  const [designTargetAccountId, setDesignTargetAccountId] = useState<string | null>(null);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  const [transferRefreshKey, setTransferRefreshKey] = useState(0);
  const handledDeepLinkRef = useRef<string | null>(null);
  const skippedInitialTransferFetchRef = useRef(false);

  useEffect(() => {
    if (accountParam && accountParam !== handledDeepLinkRef.current) {
      if (accounts.some((a) => a.id === accountParam)) {
        handledDeepLinkRef.current = accountParam;
        setSelectedDetailAccountId(accountParam);
      }
    }
  }, [accountParam, accounts]);

  const selectedDetailAccount = accounts.find((a) => a.id === selectedDetailAccountId) || null;
  const adjustTargetAccount = accounts.find((a) => a.id === adjustTargetAccountId) || null;
  const designTargetAccount = accounts.find((a) => a.id === designTargetAccountId) || null;
  
  // Transfer History State
  const [transferHistory, setTransferHistory] = useState(initialTransferHistory);
  const [totalTransfers, setTotalTransfers] = useState(initialTransferTotal);
  const [transferPage, setTransferPage] = useState(1);
  const [transferLimit, setTransferLimit] = useState(10);
  const [transferViewMode, setTransferViewMode] = useState<"monthly" | "yearly">("monthly");
  const [transferDate, setTransferDate] = useState(new Date());
  const [isLoadingTransfers, setIsLoadingTransfers] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState<string | null>(null);
  const [transferToAccount, setTransferToAccount] = useState<string>("");
  const [deleteMode, setDeleteMode] = useState<"TRANSFER" | "DIRECT">("TRANSFER");
  const [isPermanentDeleteConfirmed, setIsPermanentDeleteConfirmed] = useState(false);
  const [showDoubleConfirm, setShowDoubleConfirm] = useState(false);

  // Form States
  const [name, setName] = useState("");
  const [type, setType] = useState("BANK");
  const [accountNumber, setAccountNumber] = useState("");
  const [memberId, setMemberId] = useState("");

  // Transfer States
  const [fromMember, setFromMember] = useState("");
  const [fromAccount, setFromAccount] = useState("");
  const [toMember, setToMember] = useState("");
  const [toAccount, setToAccount] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDesc, setTransferDesc] = useState("");

  const totalBalance = filteredAccounts.reduce((acc, curr) => acc + curr.balance, 0);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Silakan isi nama rekening terlebih dahulu");
      return;
    }
    if (!editingAccount && !memberId) {
      toast.error("Silakan pilih anggota pemilik rekening");
      return;
    }
    setIsSubmitting(true);
    const res = editingAccount 
      ? await updateAccount(editingAccount.id, name, type, accountNumber)
      : await addAccount(name, type, memberId, accountNumber);
    
    if (res.success) {
      toast.success(editingAccount ? "Rekening diperbarui" : "Rekening ditambahkan");
      if (editingAccount) {
        setAccounts((prev) =>
          prev.map((a) =>
            a.id === editingAccount.id
              ? { ...a, name, type, accountNumber: accountNumber || null }
              : a
          )
        );
      }
      setShowAddModal(false);
      setEditingAccount(null);
      setDetailRefreshKey((k) => k + 1);
      router.refresh();
    } else {
      toast.error(res.error || "Gagal menyimpan rekening");
    }
    setIsSubmitting(false);
  };

  const handleDelete = (id: string) => {
    setAccountToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!accountToDelete) return;
    
    const account = accounts.find(a => a.id === accountToDelete);
    if (!account) return;

    if (deleteMode === "TRANSFER" && account.balance > 0 && !transferToAccount) {
      toast.error("Harap pilih rekening tujuan untuk memindahkan saldo");
      return;
    }

    if (deleteMode === "DIRECT" && account.balance > 0 && !isPermanentDeleteConfirmed) {
      toast.error("Harap konfirmasi bahwa Anda memahami saldo akan hilang");
      return;
    }

    setIsSubmitting(true);
    const res = await deleteAccount(
      accountToDelete, 
      deleteMode === "TRANSFER" ? transferToAccount : undefined,
      deleteMode === "DIRECT"
    );

    if (res.success) {
      toast.success("Rekening berhasil dihapus");
      if (selectedDetailAccountId === accountToDelete) {
        setSelectedDetailAccountId(null);
      }
      setAccounts((prev) => prev.filter((a) => a.id !== accountToDelete));
      if (deleteMode === "TRANSFER" && account.balance > 0) {
        setTransferRefreshKey((k) => k + 1);
      }
      router.refresh();
    } else {
      toast.error(res.error || "Gagal menghapus rekening");
    }
    setIsSubmitting(false);
    setIsDeleteDialogOpen(false);
    setAccountToDelete(null);
    setTransferToAccount("");
    setDeleteMode("TRANSFER");
    setIsPermanentDeleteConfirmed(false);
    setShowDoubleConfirm(false);
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTransferAmount(formatRupiah(e.target.value));
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromMember) {
      toast.error("Silakan pilih anggota pengirim terlebih dahulu");
      return;
    }
    if (!fromAccount) {
      toast.error("Silakan pilih rekening asal terlebih dahulu");
      return;
    }
    if (!toMember) {
      toast.error("Silakan pilih anggota penerima terlebih dahulu");
      return;
    }
    if (!toAccount) {
      toast.error("Silakan pilih rekening tujuan terlebih dahulu");
      return;
    }
    if (fromAccount === toAccount) {
      toast.error("Rekening asal dan tujuan tidak boleh sama");
      return;
    }
    
    const cleanAmount = Number(unformatRupiah(transferAmount));
    if (!cleanAmount || isNaN(cleanAmount) || cleanAmount <= 0) {
      toast.error("Silakan isi nominal transfer (Rp) dengan benar");
      return;
    }

    const senderAcc = accounts.find(a => a.id === fromAccount);
    if (senderAcc && cleanAmount > (senderAcc.balance || 0)) {
      toast.error(`Saldo ${senderAcc.name} tidak mencukupi (Tersedia: Rp ${(senderAcc.balance || 0).toLocaleString('id-ID')})`);
      return;
    }

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const localDateStr = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;

    setIsSubmitting(true);
    const res = await addTransaction({
      amount: cleanAmount,
      description: transferDesc || `Transfer dari ${accounts.find(a => a.id === fromAccount)?.name} ke ${accounts.find(a => a.id === toAccount)?.name}`,
      date: localDateStr,
      type: 'TRANSFER',
      accountId: fromAccount,
      destinationAccountId: toAccount
    });

    if (res.success) {
      toast.success("Transfer berhasil");
      setAccounts((prev) =>
        prev.map((a) => {
          if (a.id === fromAccount) return { ...a, balance: a.balance - cleanAmount };
          if (a.id === toAccount) return { ...a, balance: a.balance + cleanAmount };
          return a;
        })
      );
      setShowTransferModal(false);
      setTransferAmount("");
      setTransferDesc("");
      setTransferPage(1);
      setTransferRefreshKey((k) => k + 1);
      setDetailRefreshKey((k) => k + 1);
      router.refresh();
    } else {
      toast.error(res.error || "Gagal melakukan transfer");
    }
    setIsSubmitting(false);
  };

  // Fetch Transfers Effect
  useEffect(() => {
    if (!skippedInitialTransferFetchRef.current) {
      skippedInitialTransferFetchRef.current = true;
      return;
    }

    const loadTransfers = async () => {
      setIsLoadingTransfers(true);
      try {
        const result = await getTransferHistory({
          month: transferDate.getMonth() + 1,
          year: transferDate.getFullYear(),
          viewMode: transferViewMode,
          page: transferPage,
          limit: transferLimit
        });
        setTransferHistory(result.data);
        setTotalTransfers(result.total);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoadingTransfers(false);
      }
    };

    loadTransfers();
  }, [transferDate, transferViewMode, transferPage, transferLimit, transferRefreshKey]);

  const changeTransferPeriod = (delta: number) => {
    const newDate = new Date(transferDate);
    if (transferViewMode === "monthly") {
      newDate.setMonth(newDate.getMonth() + delta);
    } else {
      newDate.setFullYear(newDate.getFullYear() + delta);
    }
    setTransferDate(newDate);
    setTransferPage(1); // Reset page on period change
  };

  const totalPages = Math.ceil(totalTransfers / transferLimit);

  const getIcon = (accName: string, accType: string) => {
    return getAccountBrand(accName, accType);
  };

  return (
    <div className="space-y-6 md:space-y-10 animate-fade-in text-left pb-10">
      {/* Header Breadcrumb (Desktop) */}
      <div className="hidden md:block pb-3 border-b border-[#E4EFEF] dark:border-[#1B3134]">
        <div className="text-left">
          <h1 className="text-2xl md:text-3xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight leading-tight">Rekening & Transfer</h1>
          <p className="text-xs md:text-sm font-medium text-[#6B8586] dark:text-[#86A4A5] mt-1">Atur sumber dana dan pantau saldo Anda secara real-time.</p>
        </div>
      </div>

      {/* 1. Summary Card FIRST — Clean Smooth Deep Teal with Integrated Quick Actions */}
      <div className="p-5 md:p-6 rounded-[24px] bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <p className="text-white/75 font-bold uppercase tracking-[0.15em] text-[10px]">Total Seluruh Saldo</p>
              <button
                type="button"
                onClick={() => setShowBalances((v) => !v)}
                aria-label={showBalances ? "Sembunyikan saldo" : "Tampilkan saldo"}
                className="p-1 rounded-full bg-white/14 hover:bg-white/24 border border-white/15 transition-all cursor-pointer active:scale-95"
              >
                {showBalances ? <Eye className="w-3 h-3 text-white" /> : <EyeOff className="w-3 h-3 text-white" />}
              </button>
            </div>
            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none tabular-nums">
              <RollingNumber
                value={totalBalance}
                masked={!showBalances}
                maskText="••••••••"
              />
            </h2>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/14 backdrop-blur-md rounded-full border border-white/20 shrink-0">
            <Wallet className="w-3.5 h-3.5 text-[#CCF669]" />
            <span className="text-white font-extrabold text-[11px]">{filteredAccounts.length} Akun</span>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <button 
            onClick={() => {
              const defaultSender = currentMember !== "all" ? currentMember : (members[0]?.id || "");
              setFromMember(defaultSender);
              setFromAccount("");
              setToMember("");
              setToAccount("");
              setTransferAmount("");
              setTransferDesc("");
              setShowTransferModal(true);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white/14 hover:bg-white/22 text-white text-xs font-extrabold rounded-2xl border border-white/20 backdrop-blur-md whitespace-nowrap ft-press cursor-pointer sm:min-w-[130px]"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-[#CCF669]" /> <span>Transfer</span>
          </button>
          <button 
            onClick={() => {
              setEditingAccount(null);
              setName("");
              setType("BANK");
              setAccountNumber("");
              setMemberId(currentMember !== "all" ? currentMember : members[0]?.id);
              setShowAddModal(true);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-[#F2FAFA] text-[#0B6A6D] text-xs font-black rounded-2xl shadow-sm whitespace-nowrap ft-press cursor-pointer sm:min-w-[155px]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" /> <span>Tambah Rekening</span>
          </button>
        </div>
      </div>

      {/* 2. Filter Bar BELOW Card (Right above wallet list for easy thumb filtering) */}
      <div className="flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex-1 min-w-[160px] max-w-[240px]">
          <MemberFilter members={members} className="w-full" />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-[11px] font-semibold text-[#7A9596] dark:text-[#86A4A5]">
            Klik rekening untuk lihat kartu &amp; mutasi
          </span>
          <span className="px-3 py-1.5 rounded-full bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] text-[10.5px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] shrink-0">
            {filteredAccounts.length} Dompet
          </span>
        </div>
      </div>

      {/* 3. Accounts List — Original Slim Horizontal Wallet Cards */}
      {filteredAccounts.length === 0 ? (
        <div className="py-14 text-center rounded-[24px] bg-white dark:bg-[#101E20] border border-dashed border-[#D3E4E4] dark:border-[#213B3E]">
          <Wallet className="w-8 h-8 text-[#8DA7A8] mx-auto mb-2.5" />
          <p className="text-sm font-extrabold text-[#4F6B6C] dark:text-[#98B4B5]">
            Belum ada rekening terdaftar
          </p>
          <p className="text-xs text-[#7A9596] mt-1">
            Klik &quot;Tambah Rekening&quot; untuk mulai menambahkan rekening bank, e-wallet, atau tunai.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 md:gap-3.5">
          {filteredAccounts.map((acc, idx) => {
            const config = getIcon(acc.name, acc.type);
            const Icon = config.icon;
            const memberObj = currentMember === "all" ? members.find(m => m.id === acc.memberId) : null;
            
            return (
              <div
                key={acc.id}
                role="button"
                tabIndex={0}
                style={{ "--stagger-i": idx } as React.CSSProperties}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setDetailOriginRect({
                    top: r.top,
                    left: r.left,
                    width: r.width,
                    height: r.height,
                  });
                  setSelectedDetailAccountId(acc.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    const r = e.currentTarget.getBoundingClientRect();
                    setDetailOriginRect({
                      top: r.top,
                      left: r.left,
                      width: r.width,
                      height: r.height,
                    });
                    setSelectedDetailAccountId(acc.id);
                  }
                }}
                className="ft-stagger-item ft-press group relative flex items-center gap-3.5 px-3.5 py-3 md:px-4 md:py-3.5 rounded-[20px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-[0_4px_18px_-10px_rgba(11,106,109,0.1)] hover:border-[#0E787B]/50 dark:hover:border-[#2A5357] hover:shadow-[0_10px_26px_-12px_rgba(11,106,109,0.18)] cursor-pointer"
              >
                {/* Bank / E-Wallet Logo Badge */}
                {config.logo ? (
                  <div className="w-14 h-10 md:w-16 md:h-11 rounded-[13px] bg-white border border-[#E6EFEF] dark:border-[#243E41] px-2 py-1.5 flex items-center justify-center shrink-0 shadow-2xs">
                    <img
                      src={config.logo}
                      alt={acc.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className={`w-14 h-10 md:w-16 md:h-11 rounded-[13px] ${config.bgColor} dark:bg-[#152B2D] border border-[#E6EFEF]/80 dark:border-[#20383B] flex items-center justify-center shrink-0`}>
                    <Icon className="w-5 h-5" style={{ color: config.color }} />
                  </div>
                )}

                {/* Account Identity */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-[13.5px] md:text-sm font-extrabold text-[#0F2324] dark:text-[#EAF3F3] truncate leading-tight">
                      {acc.name}
                    </h3>
                    {memberObj && (
                      <span className={`shrink-0 ${getMemberTagClass(memberObj.name || "", "sm")}`}>
                        {memberObj.name}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-[#7A9596] dark:text-[#86A4A5] font-medium truncate mt-0.5">
                    {acc.type === 'BANK' ? 'Bank' : acc.type === 'EWALLET' ? 'E-Wallet' : 'Tunai'}
                    {acc.accountNumber ? ` • ${acc.accountNumber}` : ''}
                  </p>
                </div>

                {/* Balance & Slim Inline Actions */}
                <div className="flex flex-col items-end shrink-0 gap-1">
                  <p className="text-[13.5px] md:text-[14.5px] font-black text-[#0B6A6D] dark:text-[#55E3A8] tracking-tight tabular-nums leading-none">
                    <RollingNumber
                      value={Math.abs(acc.balance)}
                      prefix={acc.balance < 0 && showBalances ? "-Rp " : "Rp "}
                      masked={!showBalances}
                      maskText="•••••••"
                    />
                  </p>
                  <div className="flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDesignTargetAccountId(acc.id);
                      }}
                      aria-label={`Pilih desain kartu ${acc.name}`}
                      title="Ganti Desain Kartu"
                      className="p-1 text-[#8DA7A8] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8] hover:bg-[#EBF6F6] dark:hover:bg-[#173032] rounded-lg transition-colors cursor-pointer"
                    >
                      <Palette className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAdjustTargetAccountId(acc.id);
                      }}
                      aria-label={`Sesuaikan saldo ${acc.name}`}
                      title="Sesuaikan Saldo"
                      className="p-1 text-[#8DA7A8] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8] hover:bg-[#EBF6F6] dark:hover:bg-[#173032] rounded-lg transition-colors cursor-pointer"
                    >
                      <Scale className="w-3 h-3" />
                    </button>
                    <button 
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingAccount(acc);
                        setName(acc.name);
                        setType(acc.type);
                        setAccountNumber(acc.accountNumber || "");
                        setShowAddModal(true);
                      }}
                      aria-label={`Edit ${acc.name}`}
                      title="Edit Rekening"
                      className="p-1 text-[#8DA7A8] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8] hover:bg-[#EBF6F6] dark:hover:bg-[#173032] rounded-lg transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button 
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(acc.id);
                      }}
                      aria-label={`Hapus ${acc.name}`}
                      title="Hapus Rekening"
                      className="p-1 text-[#8DA7A8] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      
      {/* Riwayat Transfer Section */}
      <ScrollReveal className="space-y-4 md:space-y-5 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#E9F7F5] dark:bg-[#132E30] rounded-xl">
              <ArrowRightLeft className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
            </div>
            <h2 className="text-lg md:text-xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight">Riwayat Transfer</h2>
          </div>

          <div className="flex items-center gap-2 bg-white dark:bg-[#101E20] p-1.5 rounded-[20px] border border-[#E4EFEF] dark:border-[#1B3134] shadow-xs w-full sm:w-auto justify-center">
            <button onClick={() => changeTransferPeriod(-1)} className="p-1.5 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer"><ChevronLeft className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" /></button>
            <div className="px-3 min-w-[120px] text-center flex items-center justify-center gap-2">
              <span className="font-bold text-[11px] md:text-xs text-[#0F2324] dark:text-[#EAF3F3] tracking-tight uppercase whitespace-nowrap">
                {transferViewMode === "monthly" ? format(transferDate, "MMMM yyyy", { locale: id }) : format(transferDate, "yyyy", { locale: id })}
              </span>
              <Calendar className="w-3.5 h-3.5 text-[#0E787B] dark:text-[#55E3A8]" />
            </div>
            <button onClick={() => changeTransferPeriod(1)} className="p-1.5 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer"><ChevronRight className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" /></button>
          </div>
        </div>

        <GlassCard className={`p-0 overflow-hidden border-[#E4EFEF] dark:border-[#1B3134] shadow-sm transition-opacity duration-300 ${isLoadingTransfers ? 'opacity-50' : 'opacity-100'}`}>
          {transferHistory.length === 0 ? (
            <div className="p-10 md:p-14 text-center">
              <div className="w-12 h-12 bg-[#EEF6F6] dark:bg-[#142729] rounded-full flex items-center justify-center mx-auto mb-3">
                <ArrowRightLeft className="w-5 h-5 text-[#7A9596]" />
              </div>
              <p className="text-xs md:text-sm font-bold text-[#7A9596]">Belum ada aktivitas transfer di periode ini</p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-[#EEF5F5] dark:divide-[#1B3134]">
                {transferHistory.map((transfer) => (
                  <div key={transfer.id} className="p-4 md:px-6 md:py-4 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-[#F6FAFA] dark:hover:bg-[#142527] transition-colors group gap-3">
                    <div className="flex flex-wrap items-center gap-3 md:gap-6 flex-1">
                      <div className="flex items-center gap-2.5 min-w-[140px]">
                        <span className="px-2.5 py-1 bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] text-[9.5px] font-black uppercase tracking-wider rounded-lg whitespace-nowrap">
                          Transfer
                        </span>
                        <span className="text-[11px] font-bold text-[#7A9596] whitespace-nowrap">
                          {(() => {
                            if (typeof transfer.date === 'string') {
                              const parts = transfer.date.split('T')[0].split('-');
                              if (parts.length === 3) {
                                const localDateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                                return format(localDateObj, "dd MMM yyyy", { locale: id });
                              }
                            }
                            return format(new Date(transfer.date), "dd MMM yyyy", { locale: id });
                          })()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs md:text-sm font-extrabold text-[#0F2324] dark:text-[#EAF3F3] truncate max-w-[115px] md:max-w-none">{transfer.fromAccountName}</span>
                          {transfer.fromMemberName && (
                            <span className={`shrink-0 ${getMemberTagClass(transfer.fromMemberName, "sm")}`}>
                              {transfer.fromMemberName}
                            </span>
                          )}
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[#8DA7A8] shrink-0" />
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs md:text-sm font-extrabold text-[#0F2324] dark:text-[#EAF3F3] truncate max-w-[115px] md:max-w-none">{transfer.toAccountName}</span>
                          {transfer.toMemberName && (
                            <span className={`shrink-0 ${getMemberTagClass(transfer.toMemberName, "sm")}`}>
                              {transfer.toMemberName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="sm:text-right border-t sm:border-t-0 pt-2.5 sm:pt-0 border-[#EEF5F5] dark:border-[#1B3134] flex sm:flex-col items-center sm:items-end justify-between sm:justify-start">
                      <span className="text-[10px] font-bold text-[#7A9596] uppercase tracking-wider sm:hidden">Nominal</span>
                      <span className="text-sm md:text-base font-black text-[#0B6A6D] dark:text-[#55E3A8] tracking-tight tabular-nums">
                        Rp {Number(transfer.amount).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination UI */}
              <div className="px-4 md:px-6 py-4 bg-[#F7FAFA] dark:bg-[#0D1A1C] border-t border-[#E4EFEF] dark:border-[#1B3134] flex flex-col md:flex-row items-center justify-between gap-4">
                <p className="text-[10px] font-extrabold text-[#7A9596] uppercase tracking-widest text-center md:text-left order-2 md:order-1">
                  Menampilkan {Math.min((transferPage - 1) * transferLimit + 1, totalTransfers)}–{Math.min(transferPage * transferLimit, totalTransfers)} dari {totalTransfers}
                </p>
                
                <div className="flex flex-wrap items-center justify-center gap-3 md:gap-4 order-1 md:order-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold text-[#7A9596] uppercase tracking-widest">Per Halaman:</span>
                    <select 
                      value={transferLimit}
                      onChange={(e) => { setTransferLimit(Number(e.target.value)); setTransferPage(1); }}
                      className="bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] rounded-lg text-[10px] font-bold px-2 py-1 text-[#0F2324] dark:text-[#EAF3F3] outline-none"
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5 md:gap-2">
                    <button 
                      disabled={transferPage <= 1 || isLoadingTransfers}
                      onClick={() => setTransferPage(p => p - 1)}
                      className="p-2 rounded-xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] transition-all disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    </button>
                    
                    <div className="hidden sm:flex items-center gap-1">
                      {[...Array(totalPages)].map((_, i) => (
                        <button
                          key={i + 1}
                          onClick={() => setTransferPage(i + 1)}
                          className={`w-7 h-7 md:w-8 md:h-8 rounded-xl text-[10px] font-black transition-all cursor-pointer ${transferPage === i + 1 ? 'bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white shadow-sm' : 'text-[#6B8586] hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E]'}`}
                        >
                          {i + 1}
                        </button>
                      ))}
                    </div>

                    <div className="sm:hidden px-3 py-1 bg-white dark:bg-[#101E20] rounded-lg border border-[#E4EFEF] dark:border-[#1B3134] text-[10px] font-black text-[#0F2324] dark:text-[#EAF3F3]">
                       {transferPage} / {totalPages}
                    </div>
  
                    <button 
                      disabled={transferPage >= totalPages || isLoadingTransfers}
                      onClick={() => setTransferPage(p => p + 1)}
                      className="p-2 rounded-xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] transition-all disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </GlassCard>
      </ScrollReveal>


      {/* Add/Edit Account Modal — Deep Teal Geometric Concept */}
      {showAddModal && typeof document !== "undefined" && createPortal(
        (() => {
          const previewBrand = getAccountBrand(name, type);
          const PreviewIcon = previewBrand.icon;
          const matchingPresets = PRESET_ACCOUNTS.filter(p => p.type === type);

          return (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
              <div className="fixed inset-0 bg-[#051819]/65 backdrop-blur-md animate-in fade-in duration-300" onClick={() => setShowAddModal(false)} />
              <div className="w-full max-w-md relative z-10 animate-in zoom-in-95 duration-200 overflow-hidden rounded-[28px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl flex flex-col max-h-[88dvh]">
                {/* Calm Smooth Deep Teal Modal Header */}
                <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] px-5 py-4 text-white relative overflow-hidden shrink-0">
                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {previewBrand.logo ? (
                        <div className="w-11 h-8 rounded-xl bg-white px-1.5 py-1 flex items-center justify-center shrink-0 shadow-sm">
                          <img src={previewBrand.logo} alt={name || type} className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
                          <PreviewIcon className="w-4 h-4 text-[#CCF669]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-base font-black text-white leading-tight truncate">
                          {editingAccount ? "Edit Rekening" : "Tambah Rekening"}
                        </h2>
                        <p className="text-[11px] font-medium text-white/75 truncate">
                          {editingAccount ? "Perbarui detail dompet atau rekening" : "Tambahkan bank, e-wallet, atau kas"}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      aria-label="Tutup modal"
                      className="w-8 h-8 rounded-full bg-white/15 border border-white/25 hover:bg-white/25 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                
                <form noValidate onSubmit={handleAddAccount} className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
                  {!editingAccount && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">
                        Anggota Pemilik
                      </label>
                      <div className="relative">
                        <select
                          value={memberId}
                          onChange={(e) => setMemberId(e.target.value)}
                          required
                          className="w-full px-4 py-3 pr-10 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] appearance-none cursor-pointer"
                        >
                          <option value="" disabled className="bg-white dark:bg-[#101E20] text-gray-400">Pilih Anggota Pemilik Rekening</option>
                          {members.map(m => (
                            <option key={m.id} value={m.id} className="bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] font-bold">{m.name}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#7A9596] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  )}
                  
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">
                      Tipe Rekening
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {ACCOUNT_TYPES.map((t) => {
                        const isSelected = type === t.value;
                        return (
                          <button
                            key={t.value}
                            type="button"
                            onClick={() => {
                              setType(t.value);
                              if (!editingAccount) setName("");
                            }}
                            className={`flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-2xl border-2 transition-all cursor-pointer active:scale-95 ${
                              isSelected
                                ? "border-[#0B6A6D] dark:border-[#55E3A8] bg-[#EBF6F6] dark:bg-[#153134] text-[#0B6A6D] dark:text-[#55E3A8] shadow-xs"
                                : "border-[#E4EFEF] dark:border-[#1B3134] bg-[#F7FAFA] dark:bg-[#0D1A1C] text-[#6B8586] dark:text-[#7E9B9C] hover:border-[#C5DFDF] dark:hover:border-[#26464A]"
                            }`}
                          >
                            <t.icon className="w-4 h-4" />
                            <span className="text-[10px] font-black uppercase tracking-wider">{t.label.split(' ')[0]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider">
                        {type === 'BANK' ? 'Nama Rekening' : type === 'EWALLET' ? 'Nama E-Wallet' : 'Nama Kas'}
                      </label>
                      {previewBrand.logo && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F7F5] dark:bg-[#143032] px-2 py-0.5 text-[10px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8]">
                          ✓ Logo terdeteksi
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        list="preset-accounts"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={type === 'BANK' ? "Contoh: BCA, Mandiri, BNI, BSI, Jago, blu, Neobank..." : type === 'EWALLET' ? "Contoh: GoPay, DANA, ShopeePay, OVO..." : "Contoh: Dompet Tunai, Kas..."}
                        required
                        className="w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                      />
                      <datalist id="preset-accounts">
                        {matchingPresets.map(p => <option key={p.name} value={p.name} />)}
                      </datalist>
                    </div>

                    {/* Quick Preset Chips (with real bank logos!) */}
                    {matchingPresets.length > 0 && (
                      <div className={matchingPresets.length >= 6 ? "grid grid-cols-3 gap-1.5 pt-1" : "flex flex-wrap gap-1.5 pt-1"}>
                        {matchingPresets.map((preset) => {
                          const pBrand = getAccountBrand(preset.name, preset.type);
                          const isActive = name.trim().toLowerCase() === preset.name.toLowerCase();
                          return (
                            <button
                              key={preset.name}
                              type="button"
                              onClick={() => setName(preset.name)}
                              className={`inline-flex items-center ${matchingPresets.length >= 6 ? "justify-start" : "justify-center"} gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all active:scale-95 cursor-pointer min-w-0 ${
                                isActive
                                  ? "border-[#0B6A6D] dark:border-[#55E3A8] bg-[#EBF6F6] dark:bg-[#153134] text-[#0B6A6D] dark:text-[#55E3A8]"
                                  : "border-[#E4EFEF] dark:border-[#1B3134] bg-white dark:bg-[#142527] text-[#4F6B6C] dark:text-[#98B4B5] hover:border-[#0E787B]/40"
                              }`}
                            >
                              {pBrand.logo && (
                                <span className="w-6 h-4 flex items-center justify-center shrink-0">
                                  <img src={pBrand.logo} alt={preset.name} className="max-h-3.5 max-w-full w-auto object-contain" />
                                </span>
                              )}
                              <span className="truncate">{preset.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {type !== 'CASH' && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">
                        {type === 'BANK' ? 'Nomor Rekening' : 'Nomor / ID E-Wallet'} <span className="font-semibold opacity-70">(Opsional)</span>
                      </label>
                      <input
                        type="text"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        placeholder={type === 'BANK' ? "Masukkan nomor rekening..." : "Masukkan nomor HP atau ID..."}
                        className="w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="flex-1 py-3.5 rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#142527] text-[#5C7677] dark:text-[#8DA9AA] font-extrabold text-xs uppercase tracking-wider hover:bg-[#F3F8F8] dark:hover:bg-[#1A2F31] transition-colors cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-[1.7] py-3.5 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-teal-900/25 hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmitting ? "Menyimpan..." : (editingAccount ? "Perbarui Rekening" : "Simpan Rekening")}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })(), document.body
      )}

      {/* Transfer Modal — Calm Smooth Deep Teal */}
      {showTransferModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#051819]/65 backdrop-blur-md animate-in fade-in duration-300" onClick={() => setShowTransferModal(false)} />
          <div className="w-full max-w-md relative z-10 animate-in zoom-in-95 duration-200 overflow-hidden rounded-[28px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl flex flex-col max-h-[88dvh]">
            <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] px-5 py-4 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
                  <ArrowRightLeft className="w-4 h-4 text-[#CCF669]" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white leading-tight">Transfer Saldo</h2>
                  <p className="text-[11px] font-medium text-white/75">Pindahkan dana antar rekening</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowTransferModal(false)} className="w-8 h-8 rounded-full bg-white/15 border border-white/25 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <form noValidate onSubmit={handleTransfer} className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
              <div className="space-y-3 p-3.5 rounded-2xl bg-[#F6FAFA] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
                <h3 className="text-[11px] font-black text-[#0B6A6D] dark:text-[#55E3A8] uppercase tracking-widest">Dari Rekening</h3>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">Anggota Pengirim</label>
                  <div className="relative">
                    <select
                      value={fromMember}
                      onChange={(e) => {
                        setFromMember(e.target.value);
                        setFromAccount("");
                      }}
                      required
                      className="w-full px-4 py-3 pr-10 bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] appearance-none cursor-pointer"
                    >
                      <option value="" disabled className="bg-white dark:bg-[#101E20] text-gray-400">Pilih Anggota Pengirim</option>
                      {members.map(m => <option key={m.id} value={m.id} className="bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] font-bold">{m.name}</option>)}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#7A9596] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">Sumber Dana</label>
                  <div className="relative">
                    <select
                      value={fromAccount}
                      onChange={(e) => setFromAccount(e.target.value)}
                      required
                      disabled={!fromMember}
                      className="w-full px-4 py-3 pr-10 bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] appearance-none disabled:opacity-50 cursor-pointer"
                    >
                      <option value="" className="bg-white dark:bg-[#101E20] text-gray-400">Pilih Sumber Dana</option>
                      {accounts.filter(a => a.memberId === fromMember).map(a => (
                        <option key={a.id} value={a.id} className="bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] font-bold">{a.name} - Rp {a.balance.toLocaleString('id-ID')}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#7A9596] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex justify-center -my-3 relative z-10">
                 <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0B6A6D] to-[#158F8C] text-white flex items-center justify-center shadow-md border-4 border-white dark:border-[#101E20]">
                    <ChevronRight className="w-4 h-4 rotate-90" />
                 </div>
              </div>

              <div className="space-y-3 p-3.5 rounded-2xl bg-[#F6FAFA] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
                <h3 className="text-[11px] font-black text-[#0B6A6D] dark:text-[#55E3A8] uppercase tracking-widest">Ke Rekening</h3>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">Anggota Penerima</label>
                  <div className="relative">
                    <select
                      value={toMember}
                      onChange={(e) => {
                        setToMember(e.target.value);
                        setToAccount("");
                      }}
                      required
                      className="w-full px-4 py-3 pr-10 bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] appearance-none cursor-pointer"
                    >
                      <option value="" disabled className="bg-white dark:bg-[#101E20] text-gray-400">Pilih Anggota Penerima</option>
                      {members.map(m => <option key={m.id} value={m.id} className="bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] font-bold">{m.name}</option>)}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#7A9596] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">Rekening Tujuan</label>
                  <div className="relative">
                    <select
                      value={toAccount}
                      onChange={(e) => setToAccount(e.target.value)}
                      required
                      disabled={!toMember}
                      className="w-full px-4 py-3 pr-10 bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] appearance-none disabled:opacity-50 cursor-pointer"
                    >
                      <option value="" className="bg-white dark:bg-[#101E20] text-gray-400">Pilih Rekening Tujuan</option>
                      {accounts.filter(a => a.memberId === toMember).map(a => (
                        <option key={a.id} value={a.id} className="bg-white dark:bg-[#101E20] text-[#0F2324] dark:text-[#EAF3F3] font-bold">{a.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#7A9596] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">Nominal Transfer</label>
                <div className="relative">
                   <div className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-[#0B6A6D] dark:text-[#55E3A8]">Rp</div>
                   <input
                    type="text"
                    value={transferAmount}
                    onChange={handleAmountChange}
                    placeholder="0"
                    required
                    className="w-full pl-11 pr-4 py-3.5 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all font-black text-[#0F2324] dark:text-[#EAF3F3] text-lg tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5">Keterangan <span className="font-semibold opacity-70">(Opsional)</span></label>
                <input
                  type="text"
                  value={transferDesc}
                  onChange={(e) => setTransferDesc(e.target.value)}
                  placeholder="Contoh: Isi saldo, pindah dana..."
                  className="w-full px-4 py-3 bg-[#F4F8F8] dark:bg-[#0B1718] border border-[#DCEAEA] dark:border-[#1E3639] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="flex-1 py-3.5 rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#142527] text-[#5C7677] dark:text-[#8DA9AA] font-extrabold text-xs uppercase tracking-wider hover:bg-[#F3F8F8] dark:hover:bg-[#1A2F31] transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-[1.7] py-3.5 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-teal-900/25 hover:opacity-95 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Memproses..." : "Lakukan Transfer"}
                </button>
              </div>
            </form>
          </div>
        </div>, document.body
      )}
      {/* Delete Confirmation Dialog */}
      {isDeleteDialogOpen && typeof document !== "undefined" && createPortal((() => {
        const acc = accounts.find(a => a.id === accountToDelete);
        const hasBalance = (acc?.balance || 0) > 0;
        
        if (showDoubleConfirm) {
          return (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
              <div className="fixed inset-0 bg-black/70 backdrop-blur-[8px] animate-in fade-in duration-500" onClick={() => setShowDoubleConfirm(false)} />
              <GlassCard className="w-full max-w-sm relative z-10 animate-in zoom-in-95 duration-200 overflow-hidden border-rose-500/30 shadow-2xl p-8 flex flex-col items-center text-center bg-white dark:bg-[#101E20]">
                <div className="w-20 h-20 bg-rose-100 dark:bg-rose-900/30 rounded-full flex items-center justify-center mb-6 animate-pulse">
                  <X className="w-10 h-10 text-rose-600" />
                </div>
                <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-4">Konfirmasi Akhir</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 font-bold leading-relaxed mb-8">
                  Semua saldo dalam rekening ini (<span className="text-rose-600">Rp {acc?.balance.toLocaleString('id-ID')}</span>) akan <span className="text-rose-600 underline">dicatat sebagai pengeluaran penyesuaian</span> dan saldo rekening akan menjadi nol sebelum dihapus permanen.
                  <br /><br />
                  Apakah Anda benar-benar yakin?
                </p>
                <div className="flex w-full gap-4">
                  <button
                    onClick={() => setShowDoubleConfirm(false)}
                    className="flex-1 rounded-2xl bg-gray-100 dark:bg-gray-800 py-4 text-sm font-bold text-gray-600 dark:text-gray-300"
                  >
                    Batal
                  </button>
                  <button
                    onClick={handleConfirmDelete}
                    disabled={isSubmitting}
                    className="flex-[1.5] rounded-2xl bg-rose-600 hover:bg-rose-700 py-4 text-sm font-bold text-white shadow-lg shadow-rose-500/40 active:scale-95"
                  >
                    {isSubmitting ? "Menghapus..." : "Ya, Hapus Semua"}
                  </button>
                </div>
              </GlassCard>
            </div>
          );
        }

        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-[8px] animate-in fade-in duration-500" onClick={() => {
                setIsDeleteDialogOpen(false);
                setAccountToDelete(null);
                setTransferToAccount("");
                setDeleteMode("TRANSFER");
                setIsPermanentDeleteConfirmed(false);
            }} />
            <GlassCard className="w-full max-w-lg relative z-10 animate-in zoom-in-95 duration-200 overflow-hidden border-none shadow-2xl p-8 flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-rose-50 dark:bg-rose-900/20 rounded-full flex items-center justify-center mb-6">
                <Trash2 className="w-8 h-8 text-rose-600" />
              </div>
              
              <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-2">Hapus Rekening</h3>
              <p className="text-gray-500 dark:text-gray-400 font-bold mb-8 uppercase text-[10px] tracking-widest">{acc?.name}</p>
              
              {hasBalance ? (
                <div className="space-y-6 w-full mb-8">
                  <div className="flex p-1 bg-gray-100 dark:bg-gray-900 rounded-2xl gap-1">
                    <button 
                      onClick={() => setDeleteMode("TRANSFER")}
                      className={`flex-1 py-3 px-4 rounded-xl text-xs font-black transition-all ${deleteMode === "TRANSFER" ? 'bg-white dark:bg-gray-800 text-emerald-600 shadow-sm' : 'text-gray-500'}`}
                    >
                      Pindahkan & Hapus
                    </button>
                    <button 
                      onClick={() => setDeleteMode("DIRECT")}
                      className={`flex-1 py-3 px-4 rounded-xl text-xs font-black transition-all ${deleteMode === "DIRECT" ? 'bg-rose-600 text-white shadow-sm' : 'text-gray-500'}`}
                    >
                      Hapus Tanpa Memindahkan
                    </button>
                  </div>

                  {deleteMode === "TRANSFER" ? (
                    <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                      <p className="text-sm text-gray-500 dark:text-gray-400 font-medium leading-relaxed">
                        Pindahkan saldo sebesar <span className="font-bold text-emerald-600 dark:text-emerald-400">Rp {acc?.balance.toLocaleString('id-ID')}</span> ke rekening lain.
                      </p>
                      
                      <div className="text-left space-y-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Pindahkan Saldo Ke:</label>
                        <select
                          value={transferToAccount}
                          onChange={(e) => setTransferToAccount(e.target.value)}
                          required
                          className="w-full px-5 py-4 bg-gray-50 dark:bg-[#091314] border border-[#E4EFEF] dark:border-[#1B3134] rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-bold text-gray-800 dark:text-white appearance-none"
                        >
                          <option value="">Pilih Rekening Tujuan</option>
                          {accounts.filter(a => a.id !== accountToDelete).map(a => {
                            const memberName = members.find(m => m.id === a.memberId)?.name;
                            return (
                              <option key={a.id} value={a.id}>
                                {a.name} {memberName ? `(${memberName})` : ''} - Rp {a.balance.toLocaleString('id-ID')}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6 animate-in slide-in-from-top-2 duration-300">
                      <div className="p-6 bg-rose-50 dark:bg-rose-900/10 border border-rose-100 dark:border-rose-900/30 rounded-[24px] text-left">
                        <p className="text-sm text-rose-700 dark:text-rose-400 font-bold mb-4 flex items-start gap-3">
                          <span className="shrink-0 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px]">!</span>
                          Semua saldo dalam rekening ini akan dihapus permanen dan tidak dapat dikembalikan.
                        </p>
                        
                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input 
                            type="checkbox"
                            checked={isPermanentDeleteConfirmed}
                            onChange={(e) => setIsPermanentDeleteConfirmed(e.target.checked)}
                            className="w-5 h-5 rounded-lg border-rose-300 text-rose-600 focus:ring-rose-500 transition-all"
                          />
                          <span className="text-xs font-black text-gray-600 dark:text-gray-300 group-hover:text-rose-600 transition-colors">
                            Saya memahami bahwa saldo akan hilang permanen
                          </span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-8 font-medium leading-relaxed">
                  Apakah Anda yakin ingin menghapus rekening ini? Semua data transaksi yang berhubungan dengan rekening ini juga akan dihapus secara permanen.
                </p>
              )}
              
              <div className="flex w-full gap-4">
                <button
                  type="button"
                  onClick={() => {
                      setIsDeleteDialogOpen(false);
                      setAccountToDelete(null);
                      setTransferToAccount("");
                      setDeleteMode("TRANSFER");
                      setIsPermanentDeleteConfirmed(false);
                  }}
                  className="flex-1 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 py-4 text-sm font-bold text-gray-600 dark:text-gray-300 transition-all active:scale-95"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (deleteMode === "DIRECT" && hasBalance) {
                      setShowDoubleConfirm(true);
                    } else {
                      handleConfirmDelete();
                    }
                  }}
                  disabled={isSubmitting || (deleteMode === "TRANSFER" && hasBalance && !transferToAccount) || (deleteMode === "DIRECT" && hasBalance && !isPermanentDeleteConfirmed)}
                  className={`flex-[1.5] rounded-2xl py-4 text-sm font-bold text-white transition-all shadow-lg active:scale-95 disabled:opacity-50 ${deleteMode === "DIRECT" ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/30' : 'bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 shadow-emerald-500/30'}`}
                >
                  {isSubmitting ? "Memproses..." : (deleteMode === "DIRECT" && hasBalance ? "Hapus Permanen" : (hasBalance ? "Pindahkan & Hapus" : "Hapus Sekarang"))}
                </button>
              </div>
            </GlassCard>
          </div>
        );
      })(), document.body)}

      {/* Detail Mutasi Rekening Modal (Persistent mount for smooth exit, Shared Element FLIP & Card Deck Swipe) */}
      <AccountDetailModal
        account={selectedDetailAccount}
        accounts={filteredAccounts}
        originRect={detailOriginRect}
        memberName={
          selectedDetailAccount?.memberId
            ? members.find((m) => m.id === selectedDetailAccount.memberId)?.name ?? null
            : null
        }
        refreshKey={detailRefreshKey}
        disableEscape={Boolean(adjustTargetAccountId || designTargetAccountId || showAddModal || showTransferModal)}
        onClose={() => setSelectedDetailAccountId(null)}
        onSelectAccount={(nextAccountId) => {
          setDetailOriginRect(null);
          setSelectedDetailAccountId(nextAccountId);
        }}
        onOpenAdjust={() => {
          if (selectedDetailAccount) {
            setAdjustTargetAccountId(selectedDetailAccount.id);
          }
        }}
        onOpenTransfer={() => {
          if (!selectedDetailAccount) return;
          setFromMember(selectedDetailAccount.memberId || members[0]?.id || "");
          setFromAccount(selectedDetailAccount.id);
          setToMember("");
          setToAccount("");
          setTransferAmount("");
          setTransferDesc("");
          setShowTransferModal(true);
        }}
        onOpenDesign={() => {
          if (selectedDetailAccount) {
            setDesignTargetAccountId(selectedDetailAccount.id);
          }
        }}
        onOpenEdit={() => {
          if (!selectedDetailAccount) return;
          setEditingAccount(selectedDetailAccount);
          setName(selectedDetailAccount.name);
          setType(selectedDetailAccount.type);
          setAccountNumber(selectedDetailAccount.accountNumber || "");
          setShowAddModal(true);
        }}
      />

      {/* Katalog Pilih Desain Kartu Modal */}
      <CardDesignPickerModal
        account={designTargetAccount}
        memberName={
          designTargetAccount?.memberId
            ? members.find((m) => m.id === designTargetAccount.memberId)?.name ?? null
            : null
        }
        onClose={() => setDesignTargetAccountId(null)}
        onSaved={(designId) => {
          if (designTargetAccount) {
            setAccounts((prev) =>
              prev.map((a) =>
                a.id === designTargetAccount.id ? { ...a, cardDesign: designId } : a
              )
            );
          }
          router.refresh();
        }}
      />

      {/* Penyesuaian Saldo (Rekonsiliasi) Modal */}
      <AdjustBalanceModal
        account={adjustTargetAccount}
        onClose={() => setAdjustTargetAccountId(null)}
        onAdjusted={(newBalance) => {
          if (adjustTargetAccount) {
            setAccounts((prev) =>
              prev.map((a) =>
                a.id === adjustTargetAccount.id ? { ...a, balance: newBalance } : a
              )
            );
          }
          setDetailRefreshKey((k) => k + 1);
          router.refresh();
        }}
      />
    </div>
  );
}
