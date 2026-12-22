"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  Trophy,
  HandCoins,
  List,
  Eye,
  EyeOff,
} from "lucide-react";
import CategoryBreakdownCard from "./CategoryBreakdownCard";
import CashflowTrendCard from "./CashflowTrendCard";
import RollingNumber from "@/components/motion/RollingNumber";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { GlassCard } from "@/components/ui/GlassCard";
import { MemberFilter } from "@/components/MemberFilter";
import { GoldBarIcon } from "@/components/icons/GoldBarIcon";
import NetWorthTrendCard from "./NetWorthTrendCard";
import { formatRupiah } from "@/lib/format";
import { downloadStyledExcel, type StyledSheetSpec, type StyledTableBlock } from "@/lib/excel-export";
import {
  renderCashflowCurveChartDataUrl,
  renderCategoryDonutChartDataUrl,
  renderNetWorthTrendChartDataUrl,
} from "@/lib/report-charts";
import {
  getReportOverview,
  type ReportOverviewData,
} from "@/app/actions/reports";

interface ReportMemberItem {
  id: string;
  name: string;
  isOwner: boolean;
  isActive: boolean;
}

interface ReportsClientPageProps {
  initialReport: ReportOverviewData;
  initialMonth: number;
  initialYear: number;
  initialMember: string;
  members: ReportMemberItem[];
}

export default function ReportsClientPage({
  initialReport,
  initialMonth,
  initialYear,
  initialMember,
  members,
}: ReportsClientPageProps) {
  const searchParams = useSearchParams();
  const currentMember = searchParams.get("member") || "all";

  const [viewMode, setViewMode] = useState<"monthly" | "yearly">("monthly");
  const [currentDate, setCurrentDate] = useState(
    () => new Date(initialYear, initialMonth - 1, 1)
  );
  const [report, setReport] = useState<ReportOverviewData>(initialReport);
  const [loading, setLoading] = useState(false);
  const [showBalances, setShowBalances] = useState(true);

  const requestIdRef = useRef(0);
  const skippedInitialRef = useRef(false);

  const month = currentDate.getMonth() + 1;
  const year = currentDate.getFullYear();

  const fetchReport = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await getReportOverview(month, year, viewMode, currentMember);
      if (reqId !== requestIdRef.current) return;
      setReport(data);
    } catch {
      if (reqId !== requestIdRef.current) return;
      toast.error("Gagal memuat data laporan");
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [month, year, viewMode, currentMember]);

  useEffect(() => {
    if (
      !skippedInitialRef.current &&
      month === initialMonth &&
      year === initialYear &&
      viewMode === "monthly" &&
      currentMember === initialMember
    ) {
      skippedInitialRef.current = true;
      return;
    }
    skippedInitialRef.current = true;
    fetchReport();
  }, [month, year, viewMode, currentMember, initialMonth, initialYear, initialMember, fetchReport]);

  const changePeriod = (delta: number) => {
    const next = new Date(currentDate);
    if (viewMode === "monthly") {
      next.setMonth(next.getMonth() + delta);
    } else {
      next.setFullYear(next.getFullYear() + delta);
    }
    setCurrentDate(next);
  };

  const periodLabel =
    viewMode === "monthly"
      ? format(currentDate, "MMMM yyyy", { locale: idLocale })
      : String(year);

  const weeklyTrend = useMemo(() => {
    const daysInMonth = new Date(year, month, 0).getDate();
    const buckets = [
      { key: 1, label: "Tgl 1–7", shortLabel: "Mgg 1", income: 0, expense: 0 },
      { key: 2, label: "Tgl 8–14", shortLabel: "Mgg 2", income: 0, expense: 0 },
      { key: 3, label: "Tgl 15–21", shortLabel: "Mgg 3", income: 0, expense: 0 },
      { key: 4, label: "Tgl 22–28", shortLabel: "Mgg 4", income: 0, expense: 0 },
    ];
    if (daysInMonth > 28) {
      buckets.push({
        key: 5,
        label: `Tgl 29–${daysInMonth}`,
        shortLabel: "Mgg 5",
        income: 0,
        expense: 0,
      });
    }

    for (const tx of report.transactions) {
      const wibDate = new Date(new Date(tx.date).getTime() + 7 * 60 * 60 * 1000);
      const day = wibDate.getUTCDate();
      const idx = Math.min(buckets.length - 1, Math.floor((day - 1) / 7));
      if (tx.type === "INCOME") buckets[idx].income += tx.amount;
      if (tx.type === "EXPENSE") buckets[idx].expense += tx.amount;
    }
    return buckets;
  }, [report.transactions, month, year]);

  const cashflowTrendPoints = useMemo(() => {
    if (viewMode === "monthly") {
      return weeklyTrend.map((w) => ({
        key: `w-${w.key}`,
        label: w.label,
        shortLabel: w.shortLabel,
        title: `${w.label} (${periodLabel})`,
        income: w.income,
        expense: w.expense,
      }));
    }
    return report.monthlyTrend.map((m) => ({
      key: `m-${m.month}`,
      label: m.label,
      shortLabel: m.label,
      title: `${m.label} ${year}`,
      income: m.income,
      expense: m.expense,
    }));
  }, [viewMode, weeklyTrend, periodLabel, report.monthlyTrend, year]);

  const activeMemberLabel = useMemo(() => {
    if (currentMember === "all") return "Semua Anggota";
    return members.find((m) => m.id === currentMember)?.name || "Anggota";
  }, [currentMember, members]);

  const currentNetWorth =
    report.snapshot.liquidAssets +
    report.snapshot.savingsPool +
    report.snapshot.totalGoldValue -
    report.snapshot.totalPayable;

  const hasExportableData =
    report.transactions.length > 0 ||
    report.summary.totalIncome > 0 ||
    report.summary.totalExpense > 0 ||
    report.netWorthTrend.some((p) => p.netWorth !== 0);

  const buildReportCharts = () => {
    const cashflowUrl = renderCashflowCurveChartDataUrl(
      cashflowTrendPoints.map((p) => ({
        label: p.shortLabel,
        income: p.income,
        expense: p.expense,
      }))
    );
    const netWorthUrl = renderNetWorthTrendChartDataUrl(report.netWorthTrend);
    const incomeDonutUrl = renderCategoryDonutChartDataUrl(
      "INCOME",
      report.incomeCategories,
      report.summary.totalIncome
    );
    const expenseDonutUrl = renderCategoryDonutChartDataUrl(
      "EXPENSE",
      report.topCategories,
      report.summary.totalExpense
    );
    return { cashflowUrl, netWorthUrl, incomeDonutUrl, expenseDonutUrl };
  };

  const handleExportExcel = async () => {
    if (!hasExportableData) {
      toast.error("Tidak ada data untuk diexport pada periode ini");
      return;
    }

    const modeLabel = viewMode === "monthly" ? "Bulanan" : "Tahunan";
    const subInfo = `Mode: ${modeLabel} • Periode: ${periodLabel} • Anggota: ${activeMemberLabel} • Saving Rate: ${report.summary.savingRate}%`;
    const { cashflowUrl, netWorthUrl, incomeDonutUrl, expenseDonutUrl } =
      buildReportCharts();

    const summaryRows: Array<Array<string | number>> = [
      ["Total Kekayaan Bersih", currentNetWorth],
      ["Total Pemasukan", report.summary.totalIncome],
      ["Total Pengeluaran", report.summary.totalExpense],
      ["Surplus / Defisit Bersih", report.summary.netCashflow],
      ["Saving Rate (%)", `${report.summary.savingRate}%`],
      ["Saldo Rekening Saat Ini", report.snapshot.liquidAssets],
      ["Total Tabungan", report.snapshot.savingsPool],
      [
        `Portofolio Aset Emas (${report.snapshot.totalGoldWeight.toFixed(2)} gr)`,
        report.snapshot.totalGoldValue,
      ],
      ["Sisa Hutang", report.snapshot.totalPayable],
      ["Sisa Piutang", report.snapshot.totalReceivable],
      ["Tagihan Bulan Ini (Total)", report.snapshot.billsTotal],
      ["Tagihan Bulan Ini (Terbayar)", report.snapshot.billsPaid],
    ];

    if (viewMode === "monthly" && report.budgetSummary.totalItems > 0) {
      summaryRows.push([
        "Status Alokasi Dana",
        `${report.budgetSummary.safeCount} aman${
          report.budgetSummary.overCount > 0
            ? ` • ${report.budgetSummary.overCount} melebihi`
            : ""
        } (${report.budgetSummary.totalItems} pos)`,
      ]);
    }

    const summarySection: StyledTableBlock = {
      sectionTitle: "A. RINGKASAN KEUANGAN & POSISI ASET",
      headers: ["Keterangan", "Nilai"],
      rows: summaryRows,
      currencyCols: [1],
      skipCurrencyRowIndices:
        viewMode === "monthly" && report.budgetSummary.totalItems > 0
          ? [4, summaryRows.length - 1]
          : [4],
    };

    const trendSection: StyledTableBlock =
      viewMode === "monthly"
        ? {
            sectionTitle: `B. TREN ARUS KAS MINGGUAN (${periodLabel.toUpperCase()})`,
            headers: ["Periode", "Pemasukan", "Pengeluaran", "Selisih"],
            rows: weeklyTrend.map((w) => [
              `${w.label} (${periodLabel})`,
              w.income,
              w.expense,
              w.income - w.expense,
            ]),
            currencyCols: [1, 2, 3],
            footerRow: [
              "TOTAL",
              report.summary.totalIncome,
              report.summary.totalExpense,
              report.summary.netCashflow,
            ],
          }
        : {
            sectionTitle: `B. TREN ARUS KAS BULANAN (${year})`,
            headers: ["Bulan", "Pemasukan", "Pengeluaran", "Selisih"],
            rows: report.monthlyTrend.map((m) => [
              `${m.label} ${year}`,
              m.income,
              m.expense,
              m.income - m.expense,
            ]),
            currencyCols: [1, 2, 3],
            footerRow: [
              "TOTAL",
              report.summary.totalIncome,
              report.summary.totalExpense,
              report.summary.netCashflow,
            ],
          };

    const netWorthSection: StyledTableBlock | null =
      report.netWorthTrend.length > 0
        ? {
            sectionTitle: "C. TREN KEKAYAAN BERSIH (12 BULAN TERAKHIR)",
            headers: [
              "Periode",
              "Rekening",
              "Tabungan",
              "Aset Emas",
              "Hutang",
              "Kekayaan Bersih",
            ],
            rows: report.netWorthTrend.map((p) => [
              p.fullLabel,
              p.liquidAssets,
              p.savingsPool,
              p.goldValue,
              p.payableDebt,
              p.netWorth,
            ]),
            currencyCols: [1, 2, 3, 4, 5],
            footerRow: [
              "POSISI TERKINI",
              report.netWorthTrend[report.netWorthTrend.length - 1].liquidAssets,
              report.netWorthTrend[report.netWorthTrend.length - 1].savingsPool,
              report.netWorthTrend[report.netWorthTrend.length - 1].goldValue,
              report.netWorthTrend[report.netWorthTrend.length - 1].payableDebt,
              report.netWorthTrend[report.netWorthTrend.length - 1].netWorth,
            ],
          }
        : null;

    const incomeSection: StyledTableBlock | null =
      report.incomeCategories.length > 0
        ? {
            sectionTitle: `D. RINCIAN PEMASUKAN (${periodLabel.toUpperCase()})`,
            headers: ["Kategori Pemasukan", "Total", "Persentase"],
            rows: report.incomeCategories.map((c) => [c.categoryName, c.amount, c.percentage]),
            currencyCols: [1],
            percentCols: [2],
            footerRow: ["TOTAL PEMASUKAN", report.summary.totalIncome, 100],
          }
        : null;

    const expenseSection: StyledTableBlock | null =
      report.topCategories.length > 0
        ? {
            sectionTitle: `E. RINCIAN PENGELUARAN (${periodLabel.toUpperCase()})`,
            headers: ["Kategori Pengeluaran", "Total", "Persentase"],
            rows: report.topCategories.map((c) => [c.categoryName, c.amount, c.percentage]),
            currencyCols: [1],
            percentCols: [2],
            footerRow: ["TOTAL PENGELUARAN", report.summary.totalExpense, 100],
          }
        : null;

    const txSection: StyledTableBlock | null =
      report.transactions.length > 0
        ? {
            sectionTitle: `F. DAFTAR TRANSAKSI (${periodLabel.toUpperCase()})`,
            headers: ["Tanggal", "Tipe", "Kategori", "Rekening", "Anggota", "Deskripsi", "Nominal"],
            rows: report.transactions.map((t) => [
              format(new Date(t.date), "dd/MM/yyyy"),
              t.type === "INCOME" ? "Pemasukan" : "Pengeluaran",
              t.categoryName,
              t.accountName,
              t.memberName,
              t.description,
              t.amount,
            ]),
            currencyCols: [6],
            typeColIndex: 1,
          }
        : null;

    const allInOneSections: StyledTableBlock[] = [
      summarySection,
      trendSection,
      ...(netWorthSection ? [netWorthSection] : []),
      ...(incomeSection ? [incomeSection] : []),
      ...(expenseSection ? [expenseSection] : []),
      ...(txSection ? [txSection] : []),
    ];

    const summaryCharts = [
      ...(cashflowUrl
        ? [
            {
              title:
                viewMode === "monthly"
                  ? `Grafik Tren Arus Kas Mingguan (${periodLabel})`
                  : `Grafik Tren Arus Kas Bulanan (${year})`,
              dataUrl: cashflowUrl,
              width: 580,
              height: 210,
            },
          ]
        : []),
      ...(netWorthUrl
        ? [
            {
              title: "Grafik Tren Kekayaan Bersih (12 Bulan Terakhir)",
              dataUrl: netWorthUrl,
              width: 580,
              height: 210,
            },
          ]
        : []),
    ];

    const sheets: StyledSheetSpec[] = [
      {
        sheetName: "Laporan Lengkap",
        title: `LAPORAN KEUANGAN LENGKAP FINTRACK - ${periodLabel.toUpperCase()}`,
        subtitle: subInfo,
        sections: allInOneSections,
      },
      {
        sheetName: "Ringkasan",
        title: "LAPORAN KEUANGAN FINTRACK - RINGKASAN & GRAFIK",
        subtitle: subInfo,
        headers: summarySection.headers,
        rows: summarySection.rows,
        currencyCols: summarySection.currencyCols,
        skipCurrencyRowIndices: summarySection.skipCurrencyRowIndices,
        enableAutoFilter: false,
        embeddedCharts: summaryCharts,
      },
      {
        sheetName: viewMode === "monthly" ? "Tren Mingguan" : "Tren Bulanan",
        title: `TREN ARUS KAS - ${periodLabel.toUpperCase()}`,
        subtitle: subInfo,
        headers: trendSection.headers,
        rows: trendSection.rows,
        currencyCols: trendSection.currencyCols,
        footerRow: trendSection.footerRow,
        embeddedCharts: cashflowUrl
          ? [
              {
                title: "Visualisasi Kurva Arus Kas",
                dataUrl: cashflowUrl,
                width: 580,
                height: 210,
              },
            ]
          : undefined,
      },
    ];

    if (netWorthSection) {
      sheets.push({
        sheetName: "Tren Kekayaan",
        title: `TREN KEKAYAAN BERSIH 12 BULAN - ${periodLabel.toUpperCase()}`,
        subtitle: subInfo,
        headers: netWorthSection.headers,
        rows: netWorthSection.rows,
        currencyCols: netWorthSection.currencyCols,
        footerRow: netWorthSection.footerRow,
        embeddedCharts: netWorthUrl
          ? [
              {
                title: "Visualisasi Tren Kekayaan Bersih (12 Bulan)",
                dataUrl: netWorthUrl,
                width: 580,
                height: 210,
              },
            ]
          : undefined,
      });
    }

    if (incomeSection) {
      sheets.push({
        sheetName: "Pemasukan",
        title: `RINCIAN PEMASUKAN - ${periodLabel.toUpperCase()}`,
        subtitle: subInfo,
        headers: incomeSection.headers,
        rows: incomeSection.rows,
        currencyCols: incomeSection.currencyCols,
        percentCols: incomeSection.percentCols,
        footerRow: incomeSection.footerRow,
        embeddedCharts: incomeDonutUrl
          ? [
              {
                title: "Distribusi Pemasukan per Kategori",
                dataUrl: incomeDonutUrl,
                width: 580,
                height: 206,
              },
            ]
          : undefined,
      });
    }

    if (expenseSection) {
      sheets.push({
        sheetName: "Pengeluaran",
        title: `RINCIAN PENGELUARAN - ${periodLabel.toUpperCase()}`,
        subtitle: subInfo,
        headers: expenseSection.headers,
        rows: expenseSection.rows,
        currencyCols: expenseSection.currencyCols,
        percentCols: expenseSection.percentCols,
        footerRow: expenseSection.footerRow,
        embeddedCharts: expenseDonutUrl
          ? [
              {
                title: "Distribusi Pengeluaran per Kategori",
                dataUrl: expenseDonutUrl,
                width: 580,
                height: 206,
              },
            ]
          : undefined,
      });
    }

    if (txSection) {
      sheets.push({
        sheetName: "Transaksi",
        title: `DAFTAR TRANSAKSI - ${periodLabel.toUpperCase()}`,
        subtitle: subInfo,
        headers: txSection.headers,
        rows: txSection.rows,
        currencyCols: txSection.currencyCols,
        typeColIndex: txSection.typeColIndex,
      });
    }

    const fileName = `Laporan_FinTrack_${viewMode === "monthly" ? format(currentDate, "MMM_yyyy") : year}.xlsx`;
    await downloadStyledExcel(sheets, fileName);
    toast.success("Laporan Excel lengkap dengan grafik berhasil diunduh");
  };

  const handleExportPDF = async () => {
    if (!hasExportableData) {
      toast.error("Tidak ada data untuk diexport pada periode ini");
      return;
    }

    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);

    type JsPDFWithAutoTable = InstanceType<typeof jsPDF> & {
      lastAutoTable?: { finalY?: number };
    };

    const doc = new jsPDF() as JsPDFWithAutoTable;
    const modeText = viewMode === "monthly" ? "Bulanan" : "Tahunan";
    const exportedAt = format(new Date(), "dd MMM yyyy, HH:mm", { locale: idLocale });
    const { cashflowUrl, netWorthUrl, incomeDonutUrl, expenseDonutUrl } =
      buildReportCharts();

    const getLastY = (fallback: number) => doc.lastAutoTable?.finalY ?? fallback;
    const ensureSpace = (neededHeight: number, startY: number) => {
      if (startY + neededHeight > 276) {
        doc.addPage();
        return 18;
      }
      return startY;
    };

    // Header Banner (Deep Teal FinTrack Branding)
    doc.setFillColor(11, 106, 109);
    doc.rect(0, 0, 210, 31, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Laporan Keuangan FinTrack", 14, 14);

    doc.setFontSize(9.5);
    doc.setFont("helvetica", "normal");
    doc.text(
      `Mode: ${modeText}  |  Periode: ${periodLabel}  |  Anggota: ${activeMemberLabel}  |  Saving Rate: ${report.summary.savingRate}%`,
      14,
      22
    );
    doc.setFontSize(8);
    doc.setTextColor(210, 238, 236);
    doc.text(`Dicetak: ${exportedAt}`, 196, 14, { align: "right" });

    // 1. Ringkasan Keuangan & Posisi Aset
    const incomeDeltaStr =
      report.comparison.incomeChangePct !== null
        ? ` (${report.comparison.incomeChangePct >= 0 ? "+" : ""}${report.comparison.incomeChangePct}% vs ${report.comparison.prevLabel})`
        : "";
    const expenseDeltaStr =
      report.comparison.expenseChangePct !== null
        ? ` (${report.comparison.expenseChangePct >= 0 ? "+" : ""}${report.comparison.expenseChangePct}% vs ${report.comparison.prevLabel})`
        : "";

    const summaryBody: string[][] = [
      ["Total Kekayaan Bersih", `Rp ${currentNetWorth.toLocaleString("id-ID")}`],
      [
        "Total Pemasukan",
        `Rp ${report.summary.totalIncome.toLocaleString("id-ID")}${incomeDeltaStr}`,
      ],
      [
        "Total Pengeluaran",
        `Rp ${report.summary.totalExpense.toLocaleString("id-ID")}${expenseDeltaStr}`,
      ],
      [
        "Arus Kas Bersih",
        `${report.summary.netCashflow >= 0 ? "+" : "-"}Rp ${Math.abs(
          report.summary.netCashflow
        ).toLocaleString("id-ID")}`,
      ],
      ["Saldo Rekening Saat Ini", `Rp ${report.snapshot.liquidAssets.toLocaleString("id-ID")}`],
      ["Total Tabungan", `Rp ${report.snapshot.savingsPool.toLocaleString("id-ID")}`],
      [
        `Portofolio Aset Emas (${report.snapshot.totalGoldWeight.toFixed(2)} gram)`,
        `Rp ${report.snapshot.totalGoldValue.toLocaleString("id-ID")}`,
      ],
      ["Sisa Hutang", `Rp ${report.snapshot.totalPayable.toLocaleString("id-ID")}`],
      ["Sisa Piutang", `Rp ${report.snapshot.totalReceivable.toLocaleString("id-ID")}`],
      [
        "Tagihan Bulan Ini (Terbayar / Total)",
        `Rp ${report.snapshot.billsPaid.toLocaleString("id-ID")} / Rp ${report.snapshot.billsTotal.toLocaleString("id-ID")}`,
      ],
    ];

    if (viewMode === "monthly" && report.budgetSummary.totalItems > 0) {
      summaryBody.push([
        "Status Alokasi Dana",
        `${report.budgetSummary.safeCount} aman${
          report.budgetSummary.overCount > 0
            ? ` • ${report.budgetSummary.overCount} melebihi`
            : ""
        } (${report.budgetSummary.totalItems} pos)`,
      ]);
    }

    autoTable(doc, {
      startY: 37,
      head: [["Ringkasan Keuangan & Aset", "Nominal / Keterangan"]],
      body: summaryBody,
      theme: "grid",
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [11, 106, 109], textColor: [255, 255, 255] },
      columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
    });

    // 2. Grafik Tren Arus Kas (Dual Smooth Curve)
    if (cashflowUrl) {
      const chartY = ensureSpace(74, getLastY(118) + 8);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 35, 36);
      doc.text(
        viewMode === "monthly"
          ? `Tren Arus Kas Mingguan (${periodLabel})`
          : `Tren Arus Kas Bulanan (${year})`,
        14,
        chartY
      );
      doc.addImage(cashflowUrl, "PNG", 14, chartY + 3, 182, 66);
      doc.lastAutoTable = { finalY: chartY + 71 };
    }

    // 3. Grafik & Tabel Tren Kekayaan Bersih (12 Bulan)
    if (netWorthUrl && report.netWorthTrend.length > 0) {
      const nwChartY = ensureSpace(74, getLastY(180) + 8);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 35, 36);
      doc.text("Tren Kekayaan Bersih (12 Bulan Terakhir)", 14, nwChartY);
      doc.addImage(netWorthUrl, "PNG", 14, nwChartY + 3, 182, 66);
      doc.lastAutoTable = { finalY: nwChartY + 71 };

      const nwTableY = ensureSpace(45, getLastY(240) + 5);
      autoTable(doc, {
        startY: nwTableY,
        head: [["Periode", "Rekening", "Tabungan", "Aset Emas", "Hutang", "Kekayaan Bersih"]],
        body: report.netWorthTrend.map((p) => [
          p.fullLabel,
          `Rp ${p.liquidAssets.toLocaleString("id-ID")}`,
          `Rp ${p.savingsPool.toLocaleString("id-ID")}`,
          `Rp ${p.goldValue.toLocaleString("id-ID")}`,
          `Rp ${p.payableDebt.toLocaleString("id-ID")}`,
          `Rp ${p.netWorth.toLocaleString("id-ID")}`,
        ]),
        theme: "striped",
        styles: { fontSize: 7.5, cellPadding: 2 },
        headStyles: { fillColor: [11, 106, 109], textColor: [255, 255, 255] },
        columnStyles: {
          1: { halign: "right" },
          2: { halign: "right" },
          3: { halign: "right" },
          4: { halign: "right" },
          5: { halign: "right", fontStyle: "bold" },
        },
      });
    }

    // 4. Distribusi Pemasukan per Kategori (Donut + Tabel)
    if (incomeDonutUrl && report.incomeCategories.length > 0) {
      const incChartY = ensureSpace(72, getLastY(100) + 8);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 35, 36);
      doc.text(`Distribusi Pemasukan per Kategori (${periodLabel})`, 14, incChartY);
      doc.addImage(incomeDonutUrl, "PNG", 14, incChartY + 3, 182, 64.5);
      doc.lastAutoTable = { finalY: incChartY + 69 };

      autoTable(doc, {
        startY: ensureSpace(32, getLastY(160) + 5),
        head: [["Kategori Pemasukan", "Nominal", "%"]],
        body: report.incomeCategories.map((c) => [
          c.categoryName,
          `Rp ${c.amount.toLocaleString("id-ID")}`,
          `${c.percentage}%`,
        ]),
        theme: "striped",
        styles: { fontSize: 8.5, cellPadding: 2.2 },
        headStyles: { fillColor: [5, 150, 105], textColor: [255, 255, 255] },
        columnStyles: {
          1: { halign: "right", fontStyle: "bold" },
          2: { halign: "right" },
        },
      });
    }

    // 5. Distribusi Pengeluaran per Kategori (Donut + Tabel)
    if (expenseDonutUrl && report.topCategories.length > 0) {
      const expChartY = ensureSpace(72, getLastY(100) + 8);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 35, 36);
      doc.text(`Distribusi Pengeluaran per Kategori (${periodLabel})`, 14, expChartY);
      doc.addImage(expenseDonutUrl, "PNG", 14, expChartY + 3, 182, 64.5);
      doc.lastAutoTable = { finalY: expChartY + 69 };

      autoTable(doc, {
        startY: ensureSpace(32, getLastY(160) + 5),
        head: [["Kategori Pengeluaran", "Nominal", "%"]],
        body: report.topCategories.map((c) => [
          c.categoryName,
          `Rp ${c.amount.toLocaleString("id-ID")}`,
          `${c.percentage}%`,
        ]),
        theme: "striped",
        styles: { fontSize: 8.5, cellPadding: 2.2 },
        headStyles: { fillColor: [11, 106, 109], textColor: [255, 255, 255] },
        columnStyles: {
          1: { halign: "right", fontStyle: "bold" },
          2: { halign: "right" },
        },
      });
    }

    // 6. Daftar Transaksi
    if (report.transactions.length > 0) {
      const txTitleY = ensureSpace(36, getLastY(130) + 9);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 35, 36);
      doc.text(`Daftar Transaksi (${periodLabel})`, 14, txTitleY);

      autoTable(doc, {
        startY: txTitleY + 3,
        head: [["Tanggal", "Tipe", "Kategori", "Rekening", "Deskripsi", "Nominal"]],
        body: report.transactions.map((t) => [
          format(new Date(t.date), "dd/MM/yyyy"),
          t.type === "INCOME" ? "Masuk" : "Keluar",
          t.categoryName,
          t.accountName,
          t.description,
          `Rp ${t.amount.toLocaleString("id-ID")}`,
        ]),
        theme: "grid",
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [11, 106, 109], textColor: [255, 255, 255] },
        columnStyles: { 5: { halign: "right", fontStyle: "bold" } },
      });
    }

    // Page footers with page numbering
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(120, 140, 141);
      doc.text(`FinTrack • Laporan Keuangan ${periodLabel}`, 14, 290);
      doc.text(`Halaman ${i} / ${totalPages}`, 196, 290, { align: "right" });
    }

    const fileName = `Laporan_FinTrack_${viewMode === "monthly" ? format(currentDate, "MMM_yyyy") : year}.pdf`;
    doc.save(fileName);
    toast.success("Laporan PDF lengkap dengan grafik berhasil diunduh");
  };

  const isSurplus = report.summary.netCashflow >= 0;
  const maskRp = (amount: number, prefix = "Rp ") =>
    showBalances ? `${prefix}${formatRupiah(amount)}` : `${prefix}•••••••`;

  return (
    <div className="space-y-5 md:space-y-7 animate-fade-in text-left pb-10">
      {/* 1. Summary Hero Card with Integrated Export Buttons */}
      <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] rounded-[24px] p-5 md:p-6 text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/75">
                Arus Kas Bersih • {periodLabel}
              </p>
              <button
                type="button"
                onClick={() => setShowBalances((v) => !v)}
                aria-label={showBalances ? "Sembunyikan saldo" : "Tampilkan saldo"}
                title={showBalances ? "Sembunyikan saldo" : "Tampilkan saldo"}
                className="p-1 rounded-full bg-white/14 hover:bg-white/24 border border-white/15 ft-press-sm cursor-pointer flex items-center justify-center"
              >
                {showBalances ? (
                  <Eye className="w-3 h-3 text-white" />
                ) : (
                  <EyeOff className="w-3 h-3 text-white" />
                )}
              </button>
            </div>
            <h2
              className={`text-2xl md:text-3xl font-black tracking-tight mt-1 tabular-nums leading-none ${
                isSurplus || !showBalances ? "text-white" : "text-rose-200"
              }`}
            >
              <RollingNumber
                value={Math.abs(report.summary.netCashflow)}
                prefix={showBalances ? (isSurplus ? "+Rp " : "-Rp ") : "Rp "}
                masked={!showBalances}
                maskText="••••••••"
              />
            </h2>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-[10.5px] font-extrabold border shrink-0 ${
                report.summary.savingRate >= 0
                  ? "bg-white/14 border-white/20 text-[#CCF669]"
                  : "bg-rose-400/25 border-rose-300/40 text-rose-100"
              }`}
            >
              Saving Rate {report.summary.savingRate}%
            </span>
            {report.comparison.savingRateDiff !== null && (
              <span className="text-[10px] font-bold text-white/80">
                {report.comparison.savingRateDiff >= 0 ? "▲" : "▼"}{" "}
                {Math.abs(report.comparison.savingRateDiff)} poin vs {report.comparison.prevLabel}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/70 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-[#CCF669]" /> Pemasukan
            </p>
            <p className="text-sm md:text-base font-black text-white mt-0.5 tabular-nums truncate">
              <RollingNumber
                value={report.summary.totalIncome}
                masked={!showBalances}
                maskText="•••••••"
              />
            </p>
            {report.comparison.incomeChangePct !== null && (
              <p
                className={`text-[10px] font-bold mt-0.5 ${
                  report.comparison.incomeChangePct >= 0 ? "text-[#CCF669]" : "text-rose-200"
                }`}
              >
                {report.comparison.incomeChangePct >= 0 ? "▲" : "▼"}{" "}
                {Math.abs(report.comparison.incomeChangePct)}% vs {report.comparison.prevLabel}
              </p>
            )}
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/70 flex items-center gap-1">
              <TrendingDown className="w-3 h-3 text-rose-200" /> Pengeluaran
            </p>
            <p className="text-sm md:text-base font-black text-white mt-0.5 tabular-nums truncate">
              <RollingNumber
                value={report.summary.totalExpense}
                masked={!showBalances}
                maskText="•••••••"
              />
            </p>
            {report.comparison.expenseChangePct !== null && (
              <p
                className={`text-[10px] font-bold mt-0.5 ${
                  report.comparison.expenseChangePct <= 0 ? "text-[#CCF669]" : "text-rose-200"
                }`}
              >
                {report.comparison.expenseChangePct > 0 ? "▲" : "▼"}{" "}
                {Math.abs(report.comparison.expenseChangePct)}% vs {report.comparison.prevLabel}
              </p>
            )}
          </div>
        </div>

        {/* Export Actions */}
        <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/20 text-xs font-extrabold text-white transition-all active:scale-95 whitespace-nowrap cursor-pointer sm:min-w-[145px]"
          >
            <Download className="w-3.5 h-3.5 text-[#CCF669]" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-[#F2FAFA] text-[#0B6A6D] text-xs font-black shadow-sm transition-all active:scale-95 whitespace-nowrap cursor-pointer sm:min-w-[145px]"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* 2. Compact Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex-1 min-w-[130px] sm:max-w-[200px]">
          <MemberFilter members={members} className="w-full" />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-[18px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode("monthly")}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
              viewMode === "monthly"
                ? "bg-[#0B6A6D] text-white"
                : "text-[#5C7677] dark:text-[#86A4A5]"
            }`}
          >
            Bulanan
          </button>
          <button
            type="button"
            onClick={() => setViewMode("yearly")}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
              viewMode === "yearly"
                ? "bg-[#0B6A6D] text-white"
                : "text-[#5C7677] dark:text-[#86A4A5]"
            }`}
          >
            Tahunan
          </button>
        </div>

        <div className="ml-auto sm:ml-0 flex items-center justify-between gap-1 bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] p-1 rounded-[18px] shadow-2xs">
          <button
            type="button"
            onClick={() => changePeriod(-1)}
            className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-colors cursor-pointer"
            aria-label="Periode sebelumnya"
          >
            <ChevronLeft className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </button>
          <span className="px-2 font-extrabold text-[11px] md:text-xs text-[#0F2324] dark:text-[#EAF3F3] tracking-tight uppercase whitespace-nowrap">
            {viewMode === "monthly"
              ? format(currentDate, "MMM yyyy", { locale: idLocale })
              : year}
          </span>
          <button
            type="button"
            onClick={() => changePeriod(1)}
            className="p-2 hover:bg-[#ECF5F5] dark:hover:bg-[#172C2E] rounded-xl transition-colors cursor-pointer"
            aria-label="Periode berikutnya"
          >
            <ChevronRight className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-52 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E4EFEF] dark:border-[#1B3134]" />
          <div className="h-44 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E4EFEF] dark:border-[#1B3134]" />
        </div>
      ) : (
        <>
          {/* 3. Cashflow Trend Chart (Dual Smooth Curve / Segmented Equalizer Bar Flip) */}
          <CashflowTrendCard
            key={`${viewMode}-${year}-${month}`}
            title={
              viewMode === "monthly"
                ? `Arus Kas ${periodLabel}`
                : `Tren Arus Kas ${year}`
            }
            subtitle={
              viewMode === "monthly"
                ? "Perbandingan pemasukan & pengeluaran mingguan di bulan ini"
                : "Perbandingan pemasukan & pengeluaran bulanan"
            }
            points={cashflowTrendPoints}
            defaultSelectedKey={viewMode === "yearly" ? `m-${month}` : undefined}
            showBalances={showBalances}
          />

          {/* 3B. Net Worth Trend (6–12 Months Area/Line Chart) */}
          <NetWorthTrendCard points={report.netWorthTrend} showBalances={showBalances} />

          {/* 4. Top Categories (Income + Expense) + Snapshot Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-5">
              <CategoryBreakdownCard
                variant="INCOME"
                title="Pemasukan"
                subtitle={`Sumber pemasukan pada ${periodLabel}`}
                totalAmount={report.summary.totalIncome}
                categories={report.incomeCategories}
                emptyMessage="Belum ada pemasukan pada periode ini."
                showBalances={showBalances}
              />

              <CategoryBreakdownCard
                variant="EXPENSE"
                title="Pengeluaran"
                subtitle={`Distribusi pengeluaran pada ${periodLabel}`}
                totalAmount={report.summary.totalExpense}
                categories={report.topCategories}
                emptyMessage="Belum ada pengeluaran pada periode ini."
                showBalances={showBalances}
              />
            </div>

            <GlassCard className="lg:col-span-5 p-5 md:p-6 space-y-3 h-fit">
              <h3 className="text-sm md:text-base font-black text-[#0F2324] dark:text-[#EAF3F3]">
                Ringkasan Aset, Kewajiban &amp; Anggaran
              </h3>

              <div className="p-3.5 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold text-[#6B8586] uppercase">Saldo Rekening</p>
                    <p className="text-xs font-semibold text-[#5C7677] dark:text-[#86A4A5]">Likuid saat ini</p>
                  </div>
                </div>
                <span className="text-sm font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                  {maskRp(report.snapshot.liquidAssets)}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold text-[#6B8586] uppercase">Total Tabungan</p>
                    <p className="text-xs font-semibold text-[#5C7677] dark:text-[#86A4A5]">Dana simpanan</p>
                  </div>
                </div>
                <span className="text-sm font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                  {maskRp(report.snapshot.savingsPool)}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                    <GoldBarIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold text-[#6B8586] uppercase">Aset Emas</p>
                    <p className="text-xs font-semibold text-[#5C7677] dark:text-[#86A4A5]">
                      {report.snapshot.totalGoldWeight.toFixed(2)} gram
                    </p>
                  </div>
                </div>
                <span className="text-sm font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                  {maskRp(report.snapshot.totalGoldValue)}
                </span>
              </div>

              <Link
                href="/dashboard/debts"
                className="p-3.5 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134] hover:border-[#9AD2D2] flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/35 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                    <HandCoins className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold text-[#6B8586] uppercase">Hutang &amp; Piutang</p>
                    <p className="text-xs font-semibold text-[#5C7677] dark:text-[#86A4A5]">
                      Piutang {maskRp(report.snapshot.totalReceivable)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-black text-rose-600 dark:text-rose-400 tabular-nums">
                  {maskRp(report.snapshot.totalPayable)}
                </span>
              </Link>

              <Link
                href="/dashboard/bills"
                className="p-3.5 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134] hover:border-[#9AD2D2] flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-300 flex items-center justify-center">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold text-[#6B8586] uppercase">Tagihan Bulan Ini</p>
                    <p className="text-xs font-semibold text-[#5C7677] dark:text-[#86A4A5]">
                      Terbayar {maskRp(report.snapshot.billsPaid)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                  {maskRp(report.snapshot.billsTotal)}
                </span>
              </Link>

              {viewMode === "monthly" && (
                <Link
                  href="/dashboard/budget"
                  className="p-3.5 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134] hover:border-[#9AD2D2] flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#EBF6F6] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center">
                      <List className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[10.5px] font-bold text-[#6B8586] uppercase">Status Alokasi Dana</p>
                      <p className="text-xs font-semibold text-[#5C7677] dark:text-[#86A4A5]">
                        {report.budgetSummary.totalItems === 0
                          ? "Belum ada alokasi bulan ini"
                          : `${report.budgetSummary.safeCount} aman${
                              report.budgetSummary.overCount > 0
                                ? ` • ${report.budgetSummary.overCount} melebihi`
                                : ""
                            }`}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-black text-[#0B6A6D] dark:text-[#55E3A8] tabular-nums">
                    {report.budgetSummary.totalItems > 0
                      ? `${report.budgetSummary.totalItems} pos →`
                      : "Atur →"}
                  </span>
                </Link>
              )}
            </GlassCard>
          </div>
        </>
      )}
    </div>
  );
}
