"use client";

import { useState, useMemo } from "react";
import { getMemberTagClass } from "@/lib/memberColors";
import { GlassCard } from "@/components/ui/GlassCard";
import { format, parseISO, isSameMonth, isSameYear } from "date-fns";
import { id } from "date-fns/locale";
import { Plus, Search, Edit2, CreditCard, Download, ListPlus, ChevronLeft, ChevronRight, Calendar, FileText, ChevronDown, Filter, Wallet, TrendingDown, MoreVertical, Trash2, CalendarDays, List } from "lucide-react";
import ExpenseModal from "./ExpenseModal";
import CategoryModal from "./CategoryModal";
import ExpenseCalendarView from "@/components/MonthlyTransactionCalendar";
import DeleteExpenseButton from "./DeleteExpenseButton";
import { toast } from "sonner";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useEffect, useTransition } from "react";
import { Pagination } from "@/components/ui/Pagination";
import { getCategoryColorBadge } from "@/lib/constants";
import { deleteTransaction } from "@/app/actions/transactions";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MemberFilter } from "@/components/MemberFilter";
import { useSearchParams } from "next/navigation";
import { downloadStyledExcel } from "@/lib/excel-export";

export default function ExpensesClientPage({ initialExpenses, categories, goals, accounts, totalSavings, members }: { initialExpenses: any[], categories: any[], goals: any[], accounts: any[], totalSavings: number, members: any[] }) {
  const searchParams = useSearchParams();
  const currentMember = searchParams.get("member") || "all";
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [selectedExpense, setSelectedExpense] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<"monthly" | "yearly">("monthly");
  const [displayMode, setDisplayMode] = useState<"list" | "calendar">("calendar");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);
  
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, currentDate, viewMode, selectedCategory]);

  const filteredExpenses = useMemo(() => {
    return initialExpenses.filter(item => {
      const itemDate = typeof item.date === 'string' ? parseISO(item.date) : new Date(item.date);
      const matchesSearch = (item.description || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.categoryName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.accountName || "").toLowerCase().includes(searchTerm.toLowerCase());

      const matchesPeriod = viewMode === "monthly"
        ? isSameMonth(itemDate, currentDate) && isSameYear(itemDate, currentDate)
        : isSameYear(itemDate, currentDate);

      const matchesCategory = selectedCategory === "all" || item.categoryId === selectedCategory;
      const matchesMember = currentMember === "all" || item.memberId === currentMember;
      return matchesSearch && matchesPeriod && matchesCategory && matchesMember;
    }).sort((a, b) => {
      const dateA = typeof a.date === 'string' ? parseISO(a.date) : new Date(a.date);
      const dateB = typeof b.date === 'string' ? parseISO(b.date) : new Date(b.date);
      const dateDiff = dateB.getTime() - dateA.getTime();
      if (dateDiff !== 0) return dateDiff;
      
      const createdA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const createdB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return createdB - createdA;
    });
  }, [initialExpenses, searchTerm, currentDate, viewMode, selectedCategory, currentMember]);

  const totalFilteredAmount = filteredExpenses.reduce((sum, item) => sum + Number(item.amount), 0);

  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredExpenses.slice(start, start + pageSize);
  }, [filteredExpenses, currentPage, pageSize]);

  const groupedExpenses = useMemo(() => {
    const groups: { date: string; items: any[] }[] = [];
    const today = new Date();
    
    paginatedExpenses.forEach(t => {
      const tDate = typeof t.date === 'string' ? parseISO(t.date) : new Date(t.date);
      let dateStr = "";
      
      if (tDate.getDate() === today.getDate() && tDate.getMonth() === today.getMonth() && tDate.getFullYear() === today.getFullYear()) {
        dateStr = "Hari Ini";
      } else {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        if (tDate.getDate() === yesterday.getDate() && tDate.getMonth() === yesterday.getMonth() && tDate.getFullYear() === yesterday.getFullYear()) {
          dateStr = "Kemarin";
        } else {
           dateStr = format(tDate, "dd MMMM yyyy", { locale: id });
        }
      }
      
      let group = groups.find(g => g.date === dateStr);
      if (!group) {
        group = { date: dateStr, items: [] };
        groups.push(group);
      }
      group.items.push(t);
    });
    
    return groups;
  }, [paginatedExpenses]);

  const confirmDelete = () => {
    if (expenseToDelete) {
      startDeleteTransition(async () => {
        await deleteTransaction(expenseToDelete);
        setExpenseToDelete(null);
      });
    }
  };

  const handleExportExcel = async () => {
    if (filteredExpenses.length === 0) {
      toast.error("Tidak ada data yang dapat diexport");
      return;
    }
    const periodText = viewMode === "monthly" ? format(currentDate, "MMMM yyyy", { locale: id }) : format(currentDate, "yyyy");
    const fileName = `Pengeluaran_${viewMode === 'monthly' ? format(currentDate, 'MMM_yyyy') : format(currentDate, 'yyyy')}.xlsx`;
    await downloadStyledExcel(
      [
        {
          sheetName: "Pengeluaran",
          title: `DATA PENGELUARAN FINTRACK - ${periodText.toUpperCase()}`,
          subtitle: `Total ${filteredExpenses.length} transaksi`,
          headers: ["Tanggal", "Kategori", "Rekening", "Anggota", "Deskripsi", "Nominal"],
          rows: filteredExpenses.map((item) => [
            format(new Date(item.date), "dd/MM/yyyy"),
            item.categoryName || "-",
            item.accountName || "-",
            item.memberName || "-",
            item.description || "-",
            Number(item.amount),
          ]),
          currencyCols: [5],
          footerRow: ["TOTAL PENGELUARAN", "", "", "", "", totalFilteredAmount],
        },
      ],
      fileName
    );
    toast.success("Excel Berhasil Diexport");
  };

  const handleExportPDF = () => {
    if (filteredExpenses.length === 0) {
      toast.error("Tidak ada data yang dapat diexport");
      return;
    }
    const doc = new jsPDF();
    const periodText = viewMode === 'monthly'
      ? format(currentDate, 'MMMM yyyy', { locale: id })
      : format(currentDate, 'yyyy');

    doc.setFontSize(18);
    doc.text("Laporan Pengeluaran", 14, 20);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Periode: ${periodText}`, 14, 28);

    const tableData = filteredExpenses.map(item => [
      format(new Date(item.date), "dd/MM/yyyy"),
      item.categoryName || "-",
      item.accountName || "-",
      item.description || "-",
      `Rp ${Number(item.amount).toLocaleString("id-ID")}`
    ]);

    autoTable(doc, {
      startY: 35,
      head: [['Tanggal', 'Kategori', 'Rekening', 'Deskripsi', 'Nominal']],
      body: tableData,
      foot: [['', '', '', 'TOTAL PENGELUARAN', `Rp ${totalFilteredAmount.toLocaleString("id-ID")}`]],
      theme: 'grid',
      headStyles: { fillColor: [220, 38, 38], halign: 'center' },
      footStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold' },
      columnStyles: { 4: { halign: 'right' } }
    });

    doc.save(`Pengeluaran_${periodText}.pdf`);
    toast.success("PDF Berhasil Diexport");
  };

  const changePeriod = (offset: number) => {
    const nextDate = new Date(currentDate);
    if (viewMode === "monthly") {
      nextDate.setMonth(nextDate.getMonth() + offset);
    } else {
      nextDate.setFullYear(nextDate.getFullYear() + offset);
    }
    setCurrentDate(nextDate);
  };

  const handleEdit = (item: any) => {
    setSelectedExpense(item);
    setModalMode("edit");
    setIsExpenseModalOpen(true);
  };

  return (
    <div className="space-y-5 md:space-y-7 animate-fade-in text-left pb-10">
      {/* 1. Summary Card FIRST — Clean Smooth Deep Teal with Integrated Actions */}
      <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] rounded-[24px] p-5 md:p-6 text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/75">
              Total Pengeluaran • {format(currentDate, "MMM yyyy", { locale: id })}
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight mt-1 tabular-nums leading-none">
              Rp {totalFilteredAmount.toLocaleString("id-ID")}
            </h2>
          </div>
          <span className="inline-flex items-center rounded-full bg-rose-400/20 border border-rose-300/35 px-3 py-1 text-[10.5px] font-extrabold text-rose-100 shrink-0">
            {filteredExpenses.length} transaksi
          </span>
        </div>

        {/* Integrated Quick Actions Inside Card */}
        <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/20 text-xs font-extrabold text-white transition-all active:scale-95 whitespace-nowrap cursor-pointer sm:min-w-[130px]"
          >
            <ListPlus className="w-3.5 h-3.5 text-[#CCF669]" />
            <span>Kategori</span>
          </button>

          <button
            onClick={() => {
              setModalMode("create");
              setSelectedExpense(null);
              setIsExpenseModalOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-[#F2FAFA] text-[#0B6A6D] text-xs font-black shadow-sm transition-all active:scale-95 whitespace-nowrap cursor-pointer sm:min-w-[165px]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Tambah Keluar</span>
          </button>

          <div className="hidden lg:block relative ml-auto">
            <button
              onClick={() => setIsExportDropdownOpen(!isExportDropdownOpen)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs font-extrabold text-white transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75" />
            </button>
            {isExportDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsExportDropdownOpen(false)}></div>
                <div className="absolute top-full right-0 mt-2 w-48 bg-white dark:bg-[#101E20] rounded-2xl shadow-2xl border border-[#E4EFEF] dark:border-[#1B3134] py-2 z-50 animate-in fade-in zoom-in-95 duration-200">
                  <button
                    onClick={() => { handleExportExcel(); setIsExportDropdownOpen(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] hover:bg-[#EBF6F6] dark:hover:bg-[#163032] transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    Excel Spreadsheet
                  </button>
                  <button
                    onClick={() => { handleExportPDF(); setIsExportDropdownOpen(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] hover:bg-rose-50 dark:hover:bg-rose-900/10 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-rose-500" />
                    Dokumen PDF
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2. Single-Row Compact Filter Bar BELOW Card */}
      <div className="flex items-center gap-2 w-full">
        <div className="flex-1 min-w-0 sm:max-w-[200px]">
          <MemberFilter members={members} className="w-full" />
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 bg-white dark:bg-[#101E20] p-1 rounded-[18px] border border-[#E4EFEF] dark:border-[#1B3134] shadow-xs shrink-0 sm:ml-auto">
          <button onClick={() => changePeriod(-1)} className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer"><ChevronLeft className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" /></button>
          <span className="px-1.5 sm:px-3 font-extrabold text-[11px] sm:text-xs text-[#0F2324] dark:text-[#EAF3F3] tracking-tight uppercase whitespace-nowrap">
            <span className="sm:hidden">{format(currentDate, "MMM yyyy", { locale: id })}</span>
            <span className="hidden sm:inline">{format(currentDate, "MMMM yyyy", { locale: id })}</span>
          </span>
          <button onClick={() => changePeriod(1)} className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-all active:scale-90 cursor-pointer"><ChevronRight className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" /></button>
        </div>

        <button
          type="button"
          onClick={() => setDisplayMode((m) => (m === "list" ? "calendar" : "list"))}
          aria-label={displayMode === "list" ? "Tampilan Kalender" : "Tampilan Daftar"}
          title={displayMode === "list" ? "Ubah ke Tampilan Kalender" : "Ubah ke Tampilan Daftar"}
          className={`p-3 rounded-[18px] border transition-all shadow-xs flex items-center justify-center shrink-0 cursor-pointer active:scale-95 ${
            displayMode === "calendar"
              ? "bg-[#0B6A6D] border-[#0B6A6D] text-white"
              : "bg-white dark:bg-[#101E20] border-[#E4EFEF] dark:border-[#1B3134] text-[#0B6A6D] dark:text-[#55E3A8] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]"
          }`}
        >
          {displayMode === "list" ? (
            <CalendarDays className="w-4 h-4" />
          ) : (
            <List className="w-4 h-4" />
          )}
        </button>

        <div className="relative shrink-0">
          <button
            onClick={() => setIsFilterDropdownOpen(!isFilterDropdownOpen)}
            aria-label="Filter kategori"
            className={`p-3 bg-white dark:bg-[#101E20] border ${isFilterDropdownOpen || selectedCategory !== 'all' ? 'border-rose-500 shadow-sm' : 'border-[#E4EFEF] dark:border-[#1B3134]'} rounded-[18px] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B] transition-all shadow-xs flex items-center justify-center relative cursor-pointer`}
          >
            <Filter className={`w-4 h-4 ${selectedCategory !== 'all' ? 'text-rose-500' : 'text-[#7A9596]'}`} />
            {selectedCategory !== 'all' && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white dark:border-[#101E20]"></span>
            )}
          </button>

          {isFilterDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsFilterDropdownOpen(false)}
              ></div>
              <div className="absolute top-full right-0 mt-2 w-56 bg-white dark:bg-[#101E20] rounded-2xl shadow-2xl border border-[#E4EFEF] dark:border-[#1B3134] py-2 z-50 animate-in fade-in zoom-in-95 duration-200">
                <div className="px-5 py-2 mb-1 border-b border-[#EDF5F5] dark:border-[#1B3134]">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#7A9596]">Pilih Kategori</span>
                </div>
                <button
                  onClick={() => { setSelectedCategory("all"); setIsFilterDropdownOpen(false); }}
                  className={`w-full text-left px-5 py-3 text-xs font-bold transition-colors ${selectedCategory === 'all' ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400' : 'text-[#4F6B6C] dark:text-[#8DA9AA] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]'}`}
                >
                  Semua Kategori
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => { setSelectedCategory(cat.id); setIsFilterDropdownOpen(false); }}
                    className={`w-full text-left px-5 py-3 text-xs font-bold transition-colors ${selectedCategory === cat.id ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400' : 'text-[#4F6B6C] dark:text-[#8DA9AA] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]'}`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <GlassCard className="p-0 overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] shadow-sm">
        {displayMode === "calendar" ? (
          <ExpenseCalendarView
            variant="EXPENSE"
            currentDate={currentDate}
            items={filteredExpenses}
            onEdit={(item) => handleEdit(item)}
            onDelete={(id) => setExpenseToDelete(id)}
          />
        ) : filteredExpenses.length === 0 ? (
          <div className="p-10 md:p-20 text-center">
            <div className="w-16 md:w-20 h-16 md:h-20 bg-gray-50 dark:bg-gray-800/50 rounded-full flex items-center justify-center mx-auto mb-6">
              <CreditCard className="w-8 md:w-10 h-8 md:h-10 text-gray-300" />
            </div>
            <p className="text-gray-500 dark:text-gray-400 font-black text-base md:text-lg">Data Kosong</p>
            <p className="text-xs md:text-sm text-gray-400 mt-1 italic">Belum ada catatan pengeluaran pada periode ini.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto no-scrollbar">
              <table className="w-full text-left border-collapse min-w-full">
                <thead>
                  <tr className="bg-[#F6FAFA] dark:bg-[#0D1A1C]">
                    <th className="px-6 py-4 text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134]">Tanggal</th>
                    <th className="px-6 py-4 text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134]">Kategori</th>
                    <th className="px-6 py-4 text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134]">Sumber</th>
                    <th className="px-6 py-4 text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134]">Deskripsi</th>
                    <th className="px-6 py-4 text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134] text-center">Nominal</th>
                    <th className="px-6 py-4 text-[11px] font-extrabold text-[#6B8586] dark:text-[#86A4A5] uppercase tracking-wider border-b border-[#E4EFEF] dark:border-[#1B3134] text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF5F5] dark:divide-[#1B3134]">
                  {paginatedExpenses.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F6FAFA] dark:hover:bg-[#142527] transition-colors group">
                      <td className="px-6 py-4 text-sm text-[#4F6B6C] dark:text-[#98B4B5] whitespace-nowrap font-bold">
                        {(() => {
                          if (typeof item.date === 'string') {
                            const parts = item.date.split('T')[0].split('-');
                            if (parts.length === 3) {
                              const localD = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                              return format(localD, "dd/MM/yyyy", { locale: id });
                            }
                          }
                          return format(new Date(item.date), "dd/MM/yyyy", { locale: id });
                        })()}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border ${getCategoryColorBadge(item.categoryName)}`}>
                          {item.categoryName || "Umum"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                           <Wallet className="w-3.5 h-3.5 text-[#7A9596]" />
                           <span className="text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3]">
                             {item.accountName || "Utama"}
                             {currentMember === "all" && item.memberName && (
                               <span className={`ml-2 ${getMemberTagClass(item.memberName, "sm")}`}>
                                 {item.memberName}
                               </span>
                             )}
                           </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-[#5C7677] dark:text-[#86A4A5] max-w-[300px] truncate font-medium">
                        {item.description || "-"}
                      </td>
                      <td className="px-6 py-4 text-sm font-black text-rose-600 dark:text-rose-400 text-center whitespace-nowrap tabular-nums">
                        - Rp {Number(item.amount).toLocaleString("id-ID")}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleEdit(item)}
                            className="p-2 text-[#0B6A6D] dark:text-[#55E3A8] hover:bg-[#E9F7F5] dark:hover:bg-[#163032] rounded-xl transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <DeleteExpenseButton id={item.id} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile List (Grouped, flat inside GlassCard) */}
            <div className="md:hidden flex flex-col p-4">
              {groupedExpenses.map((group, groupIdx) => (
                <div key={group.date} className={groupIdx > 0 ? "mt-5" : ""}>
                  <h4 className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#7A9596] mb-2.5 px-1">{group.date}</h4>
                  <div className="flex flex-col">
                    {group.items.map((item, itemIdx) => (
                      <div key={item.id} className={`flex items-start justify-between gap-3 py-3 px-1 relative group ${itemIdx !== group.items.length - 1 ? 'border-b border-[#EEF5F5] dark:border-[#1B3134]' : ''}`}>
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-2xl flex items-center justify-center min-w-[40px] bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 mt-0.5">
                            <TrendingDown className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1 mt-0.5">
                            <p className="text-xs font-extrabold text-[#0F2324] dark:text-[#EAF3F3] leading-tight mb-0.5 truncate">{item.description || item.categoryName || "Pengeluaran"}</p>
                            <p className="text-[10.5px] text-[#7A9596] font-medium tracking-wide truncate">
                               {item.categoryName || "Umum"} • {item.accountName || "Utama"}
                            </p>
                            {currentMember === "all" && item.memberName && (
                              <div className="mt-1">
                                <span className={getMemberTagClass(item.memberName)}>
                                  {item.memberName}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black whitespace-nowrap text-rose-600 dark:text-rose-400 tabular-nums">
                              -Rp {Number(item.amount).toLocaleString("id-ID")}
                            </span>
                            <div className="relative">
                              <button onClick={() => setOpenActionMenuId(openActionMenuId === item.id ? null : item.id)} className="p-1 text-[#8DA7A8] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8] rounded-lg transition-colors cursor-pointer">
                                <MoreVertical className="w-4 h-4" />
                              </button>
                              {openActionMenuId === item.id && (
                                <>
                                  <div className="fixed inset-0 z-40" onClick={() => setOpenActionMenuId(null)} />
                                  <div className="absolute right-0 top-full mt-1 w-32 bg-white dark:bg-[#142527] rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.3)] border border-[#E4EFEF] dark:border-[#1B3134] py-1 z-50 animate-in fade-in zoom-in duration-200">
                                    <button onClick={() => { setOpenActionMenuId(null); handleEdit(item); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] hover:bg-[#F3F8F8] dark:hover:bg-[#1A2F31] transition-colors">
                                      <Edit2 className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" /> Edit
                                    </button>
                                    <button onClick={() => { setOpenActionMenuId(null); setExpenseToDelete(item.id); }} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors">
                                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              currentPage={currentPage}
              totalPages={Math.ceil(filteredExpenses.length / pageSize)}
              totalItems={filteredExpenses.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </GlassCard>

      {/* Mobile Export Button (Clean, no duplicate period picker or bottom hero card) */}
      <div className="lg:hidden">
        <div className="relative w-full">
          <button
            onClick={() => setIsExportDropdownOpen(!isExportDropdownOpen)}
            className="w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#101E20] text-xs font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] hover:bg-[#ECF6F6] dark:hover:bg-[#162C2E] transition-all shadow-xs active:scale-95 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Data Pengeluaran</span>
            <ChevronDown className="w-4 h-4 opacity-60 transition-transform" />
          </button>
          {isExportDropdownOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsExportDropdownOpen(false)}></div>
              <div className="absolute bottom-full left-0 mb-2 w-full bg-white dark:bg-[#101E20] rounded-2xl shadow-2xl border border-[#E4EFEF] dark:border-[#1B3134] py-2 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
                <button
                  onClick={() => { handleExportExcel(); setIsExportDropdownOpen(false); }}
                  className="w-full flex items-center gap-3 px-5 py-3.5 text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] hover:bg-[#EBF6F6] dark:hover:bg-[#163032] transition-colors"
                >
                  <Download className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
                  Excel Spreadsheet
                </button>
                <button
                  onClick={() => { handleExportPDF(); setIsExportDropdownOpen(false); }}
                  className="w-full flex items-center gap-3 px-5 py-3.5 text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] hover:bg-rose-50 dark:hover:bg-rose-900/10 transition-colors"
                >
                  <FileText className="w-4 h-4 text-rose-500" />
                  Dokumen PDF
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Confirmation Dialog for Mobile Action Menu */}
      <ConfirmDialog 
        isOpen={expenseToDelete !== null}
        onCancel={() => setExpenseToDelete(null)}
        onConfirm={confirmDelete}
        title="Hapus Pengeluaran"
        message="Apakah Anda yakin ingin menghapus catatan pengeluaran ini? Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Ya, Hapus"
      />

      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        mode={modalMode}
        initialData={selectedExpense}
        categories={categories}
        goals={goals}
        accounts={accounts}
        totalSavings={totalSavings}
        members={members}
        currentMember={currentMember}
      />

      <CategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categories}
      />
    </div>
  );
}
