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
  BarChart3,
  Trophy,
  HandCoins,
  List,
} from "lucide-react";
import CategoryBreakdownCard from "./CategoryBreakdownCard";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { GlassCard } from "@/components/ui/GlassCard";
import { MemberFilter } from "@/components/MemberFilter";
import { GoldBarIcon } from "@/components/icons/GoldBarIcon";
import { formatRupiah } from "@/lib/format";
import { downloadStyledExcel, type StyledSheetSpec } from "@/lib/excel-export";
import {
  getReportOverview,
  type ReportOverviewData,
} from "@/app/actions/reports";

interface ReportsClientPageProps {
  initialReport: ReportOverviewData;
  initialMonth: number;
  initialYear: number;
  initialMember: string;
  members: any[];
}

function formatCompactIdr(val: number): string {
  if (val >= 999_500) {
    const jt = val / 1_000_000;
    const rounded = Math.round(jt * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace(".", ",")}jt`;
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)}rb`;
  }
  return String(val);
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
  const [selectedTrendKey, setSelectedTrendKey] = useState<string | null>(null);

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
    setSelectedTrendKey(null);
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

  const activeTrend = viewMode === "monthly" ? weeklyTrend : report.monthlyTrend;

  const maxTrendVal = useMemo(() => {
    let maxVal = 0;
    for (const p of activeTrend) {
      if (p.income > maxVal) maxVal = p.income;
      if (p.expense > maxVal) maxVal = p.expense;
    }
    return maxVal > 0 ? maxVal : 1;
  }, [activeTrend]);

  const renderCategoryDonutChartDataUrl = () => {
    if (report.topCategories.length === 0 || typeof document === "undefined") {
      return null;
    }

    const palette = [
      "#0B6A6D",
      "#2BB59D",
      "#F97316",
      "#F59E0B",
      "#F43F5E",
      "#0EA5E9",
      "#64748B",
    ];

    const topSix = report.topCategories.slice(0, 6);
    const othersAmount = report.topCategories
      .slice(6)
      .reduce((sum, item) => sum + item.amount, 0);
    const totalExp = report.summary.totalExpense || 1;
    const slices =
      othersAmount > 0
        ? [
            ...topSix,
            {
              categoryId: "others",
              categoryName: "Lainnya",
              amount: othersAmount,
              percentage: Math.round((othersAmount / totalExp) * 1000) / 10,
            },
          ]
        : topSix;

    const scale = 2;
    const width = 540;
    const height = 220;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.scale(scale, scale);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    const cx = 115;
    const cy = 112;
    const outerRadius = 78;
    const innerRadius = 46;
    let startAngle = -Math.PI / 2;

    slices.forEach((slice, idx) => {
      const ratio = slice.amount / totalExp;
      const sliceAngle = ratio * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerRadius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = palette[idx % palette.length];
      ctx.fill();
      startAngle += sliceAngle;
    });

    // Inner cutout for donut style
    ctx.beginPath();
    ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    // Center text
    ctx.fillStyle = "#5C7677";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TOTAL KELUAR", cx, cy - 5);

    ctx.fillStyle = "#0F2324";
    ctx.font = "bold 12px sans-serif";
    const compactTotal =
      totalExp >= 1_000_000
        ? `Rp ${(totalExp / 1_000_000).toFixed(1)} Jt`
        : `Rp ${totalExp.toLocaleString("id-ID")}`;
    ctx.fillText(compactTotal, cx, cy + 13);

    // Legend on the right
    ctx.textAlign = "left";
    const legendX = 225;
    let legendY = 42;
    slices.forEach((slice, idx) => {
      const color = palette[idx % palette.length];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(legendX, legendY - 9, 10, 10, 3);
      ctx.fill();

      ctx.fillStyle = "#0F2324";
      ctx.font = "bold 11px sans-serif";
      const label =
        slice.categoryName.length > 20
          ? `${slice.categoryName.slice(0, 19)}…`
          : slice.categoryName;
      ctx.fillText(label, legendX + 18, legendY);

      ctx.fillStyle = "#5C7677";
      ctx.font = "600 11px sans-serif";
      ctx.fillText(
        `${slice.percentage}%  (Rp ${slice.amount.toLocaleString("id-ID")})`,
        legendX + 150,
        legendY
      );
      legendY += 24;
    });

    return canvas.toDataURL("image/png");
  };

  const renderCashflowBarChartDataUrl = () => {
    if (typeof document === "undefined") return null;
    const points =
      viewMode === "monthly"
        ? weeklyTrend.map((w) => ({
            label: w.shortLabel,
            income: w.income,
            expense: w.expense,
          }))
        : report.monthlyTrend.map((m) => ({
            label: m.label,
            income: m.income,
            expense: m.expense,
          }));

    if (points.length === 0) return null;

    const scale = 2;
    const width = 540;
    const height = 190;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.scale(scale, scale);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    const padLeft = 18;
    const padRight = 18;
    const padTop = 26;
    const padBottom = 30;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    let maxVal = 0;
    for (const p of points) {
      if (p.income > maxVal) maxVal = p.income;
      if (p.expense > maxVal) maxVal = p.expense;
    }
    if (maxVal <= 0) maxVal = 1;

    // Legend top-right
    ctx.fillStyle = "#0B6A6D";
    ctx.beginPath();
    ctx.roundRect(width - 140, 8, 9, 9, 2);
    ctx.fill();
    ctx.fillStyle = "#0F2324";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Pemasukan", width - 127, 16);

    ctx.fillStyle = "#F43F5E";
    ctx.beginPath();
    ctx.roundRect(width - 68, 8, 9, 9, 2);
    ctx.fill();
    ctx.fillStyle = "#0F2324";
    ctx.fillText("Keluar", width - 55, 16);

    // Baseline
    ctx.strokeStyle = "#E4EFEF";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop + chartH);
    ctx.lineTo(width - padRight, padTop + chartH);
    ctx.stroke();

    const groupW = chartW / points.length;
    const barW = Math.min(18, Math.max(6, groupW * 0.28));
    const gap = Math.max(2, barW * 0.25);

    points.forEach((p, idx) => {
      const centerX = padLeft + groupW * idx + groupW / 2;
      const incH = p.income > 0 ? Math.max(4, (p.income / maxVal) * chartH) : 2;
      const expH = p.expense > 0 ? Math.max(4, (p.expense / maxVal) * chartH) : 2;

      ctx.fillStyle = "#0B6A6D";
      ctx.beginPath();
      ctx.roundRect(centerX - barW - gap / 2, padTop + chartH - incH, barW, incH, 3);
      ctx.fill();

      ctx.fillStyle = "#F43F5E";
      ctx.beginPath();
      ctx.roundRect(centerX + gap / 2, padTop + chartH - expH, barW, expH, 3);
      ctx.fill();

      ctx.fillStyle = "#5C7677";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.label, centerX, padTop + chartH + 16);
    });

    return canvas.toDataURL("image/png");
  };

  const handleExportExcel = async () => {
    if (report.transactions.length === 0 && report.summary.totalIncome === 0 && report.summary.totalExpense === 0) {
      toast.error("Tidak ada data untuk diexport pada periode ini");
      return;
    }

    const modeLabel = viewMode === "monthly" ? "Bulanan" : "Tahunan";
    const subInfo = `Mode: ${modeLabel} • Periode: ${periodLabel} • Saving Rate: ${report.summary.savingRate}%`;

    const summarySection = {
      sectionTitle: "A. RINGKASAN KEUANGAN",
      headers: ["Keterangan", "Nilai"],
      rows: [
        ["Total Pemasukan", report.summary.totalIncome],
        ["Total Pengeluaran", report.summary.totalExpense],
        ["Surplus / Defisit Bersih", report.summary.netCashflow],
        ["Saving Rate (%)", `${report.summary.savingRate}%`],
        ["Saldo Rekening Saat Ini", report.snapshot.liquidAssets],
        ["Total Tabungan", report.snapshot.savingsPool],
        ["Nilai Portofolio Emas", report.snapshot.totalGoldValue],
        ["Sisa Hutang", report.snapshot.totalPayable],
        ["Sisa Piutang", report.snapshot.totalReceivable],
      ],
      currencyCols: [1],
      skipCurrencyRowIndices: [3],
    };

    const trendSection =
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

    const incomeSection =
      report.incomeCategories.length > 0
        ? {
            sectionTitle: `C. RINCIAN PEMASUKAN (${periodLabel.toUpperCase()})`,
            headers: ["Kategori Pemasukan", "Total", "Persentase"],
            rows: report.incomeCategories.map((c) => [c.categoryName, c.amount, c.percentage]),
            currencyCols: [1],
            percentCols: [2],
            footerRow: ["TOTAL PEMASUKAN", report.summary.totalIncome, 100],
          }
        : null;

    const expenseSection =
      report.topCategories.length > 0
        ? {
            sectionTitle: `D. RINCIAN PENGELUARAN (${periodLabel.toUpperCase()})`,
            headers: ["Kategori Pengeluaran", "Total", "Persentase"],
            rows: report.topCategories.map((c) => [c.categoryName, c.amount, c.percentage]),
            currencyCols: [1],
            percentCols: [2],
            footerRow: ["TOTAL PENGELUARAN", report.summary.totalExpense, 100],
          }
        : null;

    const txSection =
      report.transactions.length > 0
        ? {
            sectionTitle: `E. DAFTAR TRANSAKSI (${periodLabel.toUpperCase()})`,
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

    const allInOneSections = [
      summarySection,
      trendSection,
      ...(incomeSection ? [incomeSection] : []),
      ...(expenseSection ? [expenseSection] : []),
      ...(txSection ? [txSection] : []),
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
        title: "LAPORAN KEUANGAN FINTRACK - RINGKASAN",
        subtitle: subInfo,
        headers: summarySection.headers,
        rows: summarySection.rows,
        currencyCols: summarySection.currencyCols,
        skipCurrencyRowIndices: summarySection.skipCurrencyRowIndices,
        enableAutoFilter: false,
      },
      {
        sheetName: viewMode === "monthly" ? "Tren Mingguan" : "Tren Bulanan",
        title: `TREN ARUS KAS - ${periodLabel.toUpperCase()}`,
        subtitle: subInfo,
        headers: trendSection.headers,
        rows: trendSection.rows,
        currencyCols: trendSection.currencyCols,
        footerRow: trendSection.footerRow,
      },
    ];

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
    toast.success("Laporan Excel berhasil diunduh");
  };

  const handleExportPDF = async () => {
    if (report.transactions.length === 0 && report.summary.totalIncome === 0 && report.summary.totalExpense === 0) {
      toast.error("Tidak ada data untuk diexport pada periode ini");
      return;
    }

    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);
    const doc = new jsPDF();
    doc.setFontSize(17);
    doc.text("Laporan Keuangan FinTrack", 14, 18);
    doc.setFontSize(10);
    doc.setTextColor(95);
    const modeText = viewMode === "monthly" ? "Bulanan" : "Tahunan";
    doc.text(
      `Mode: ${modeText}  |  Periode: ${periodLabel}  |  Saving Rate: ${report.summary.savingRate}%`,
      14,
      25
    );

    autoTable(doc, {
      startY: 31,
      head: [["Ringkasan", "Nominal"]],
      body: [
        ["Total Pemasukan", `Rp ${report.summary.totalIncome.toLocaleString("id-ID")}`],
        ["Total Pengeluaran", `Rp ${report.summary.totalExpense.toLocaleString("id-ID")}`],
        ["Arus Kas Bersih", `Rp ${report.summary.netCashflow.toLocaleString("id-ID")}`],
        ["Saldo Rekening Saat Ini", `Rp ${report.snapshot.liquidAssets.toLocaleString("id-ID")}`],
        ["Total Tabungan", `Rp ${report.snapshot.savingsPool.toLocaleString("id-ID")}`],
        ["Portofolio Aset Emas", `Rp ${report.snapshot.totalGoldValue.toLocaleString("id-ID")}`],
        ["Sisa Hutang", `Rp ${report.snapshot.totalPayable.toLocaleString("id-ID")}`],
        ["Sisa Piutang", `Rp ${report.snapshot.totalReceivable.toLocaleString("id-ID")}`],
      ],
      theme: "grid",
      headStyles: { fillColor: [11, 106, 109] },
    });

    const barDataUrl = renderCashflowBarChartDataUrl();
    if (barDataUrl) {
      let barY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 8 : 88;
      if (barY + 68 > 280) {
        doc.addPage();
        barY = 18;
      }
      doc.setFontSize(11);
      doc.setTextColor(15, 35, 36);
      doc.text(
        viewMode === "monthly"
          ? `Arus Kas Mingguan (${periodLabel})`
          : `Tren Arus Kas Bulanan (${year})`,
        14,
        barY
      );
      doc.addImage(barDataUrl, "PNG", 14, barY + 3, 180, 63);
      (doc as any).lastAutoTable = { finalY: barY + 68 };
    }

    const donutDataUrl = renderCategoryDonutChartDataUrl();
    if (donutDataUrl) {
      let chartY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 8 : 88;
      if (chartY + 78 > 280) {
        doc.addPage();
        chartY = 18;
      }
      doc.setFontSize(11);
      doc.setTextColor(15, 35, 36);
      doc.text(`Distribusi Pengeluaran per Kategori (${periodLabel})`, 14, chartY);
      doc.addImage(donutDataUrl, "PNG", 14, chartY + 3, 180, 73);
      (doc as any).lastAutoTable = { finalY: chartY + 78 };
    }

    if (report.topCategories.length > 0) {
      const nextY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : 80;
      autoTable(doc, {
        startY: nextY,
        head: [["Top Kategori Pengeluaran", "Nominal", "%"]],
        body: report.topCategories.map((c) => [
          c.categoryName,
          `Rp ${c.amount.toLocaleString("id-ID")}`,
          `${c.percentage}%`,
        ]),
        theme: "striped",
        headStyles: { fillColor: [11, 106, 109] },
      });
    }

    if (report.transactions.length > 0) {
      const nextY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 8 : 130;
      autoTable(doc, {
        startY: nextY,
        head: [["Tanggal", "Tipe", "Kategori", "Deskripsi", "Nominal"]],
        body: report.transactions.map((t) => [
          format(new Date(t.date), "dd/MM/yyyy"),
          t.type === "INCOME" ? "Masuk" : "Keluar",
          t.categoryName,
          t.description,
          `Rp ${t.amount.toLocaleString("id-ID")}`,
        ]),
        theme: "grid",
        headStyles: { fillColor: [11, 106, 109] },
      });
    }

    const fileName = `Laporan_FinTrack_${viewMode === "monthly" ? format(currentDate, "MMM_yyyy") : year}.pdf`;
    doc.save(fileName);
    toast.success("Laporan PDF berhasil diunduh");
  };

  const isSurplus = report.summary.netCashflow >= 0;

  return (
    <div className="space-y-5 md:space-y-7 animate-fade-in text-left pb-10">
      {/* 1. Summary Hero Card with Integrated Export Buttons */}
      <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] rounded-[24px] p-5 md:p-6 text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/75">
              Arus Kas Bersih • {periodLabel}
            </p>
            <h2
              className={`text-2xl md:text-3xl font-black tracking-tight mt-1 tabular-nums leading-none ${
                isSurplus ? "text-white" : "text-rose-200"
              }`}
            >
              {isSurplus ? "+" : "-"}Rp {formatRupiah(Math.abs(report.summary.netCashflow))}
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
              Rp {formatRupiah(report.summary.totalIncome)}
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
              Rp {formatRupiah(report.summary.totalExpense)}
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
          {/* 3. Trend Bar Chart (Weekly for Bulanan, 12-Month for Tahunan) */}
          <GlassCard className="p-5 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8]">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm md:text-base font-black text-[#0F2324] dark:text-[#EAF3F3]">
                    {viewMode === "monthly"
                      ? `Arus Kas ${periodLabel}`
                      : `Tren Arus Kas ${year}`}
                  </h3>
                  <p className="text-[11px] font-semibold text-[#6B8586] dark:text-[#86A4A5]">
                    {viewMode === "monthly"
                      ? "Perbandingan pemasukan & pengeluaran mingguan di bulan ini"
                      : "Perbandingan pemasukan & pengeluaran bulanan"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-[#0B6A6D] dark:text-[#55E3A8]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0B6A6D] dark:bg-[#55E3A8]" />
                  Masuk
                </span>
                <span className="inline-flex items-center gap-1.5 text-rose-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  Keluar
                </span>
              </div>
            </div>

            {viewMode === "monthly" ? (
                <div
                  className={`grid ${
                    weeklyTrend.length === 5 ? "grid-cols-5" : "grid-cols-4"
                  } gap-2 sm:gap-4 items-end h-44 pt-5`}
                >
                  {weeklyTrend.map((point) => {
                    const incomeHeight = Math.max(
                      point.income > 0 ? 6 : 2,
                      Math.round((point.income / maxTrendVal) * 100)
                    );
                    const expenseHeight = Math.max(
                      point.expense > 0 ? 6 : 2,
                      Math.round((point.expense / maxTrendVal) * 100)
                    );
                    const weekKey = `w-${point.key}`;
                    const defaultWeekKey = `w-${weeklyTrend.reduce(
                      (best, cur) =>
                        cur.income + cur.expense > best.income + best.expense ? cur : best,
                      weeklyTrend[0]
                    )?.key}`;
                    const isSelected = (selectedTrendKey ?? defaultWeekKey) === weekKey;

                    return (
                      <button
                        type="button"
                        key={point.key}
                        onClick={() => setSelectedTrendKey(weekKey)}
                        title={`${point.label} ${periodLabel}\nMasuk: Rp ${formatRupiah(point.income)}\nKeluar: Rp ${formatRupiah(point.expense)}`}
                        className={`flex flex-col items-center gap-1.5 h-full justify-end rounded-xl py-1.5 px-1 transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[#E9F7F5] dark:bg-[#143032] ring-1 ring-[#0B6A6D]/40"
                            : "bg-[#F7FAFA] dark:bg-[#0D1A1C] hover:bg-[#EFF6F6]"
                        }`}
                      >
                        <div className="w-full flex items-end justify-center gap-1.5 flex-1 min-h-0">
                          <div className="flex flex-col items-center justify-end h-full min-w-0">
                            {point.income > 0 && (
                              <span className="hidden sm:block text-[9.5px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] mb-0.5 tabular-nums leading-none whitespace-nowrap">
                                {formatCompactIdr(point.income)}
                              </span>
                            )}
                            <div
                              className="w-3.5 sm:w-5 rounded-t-md bg-gradient-to-t from-[#0B6A6D] to-[#2BB59D] dark:from-[#169C98] dark:to-[#55E3A8] transition-all duration-500"
                              style={{ height: `${incomeHeight}%` }}
                            />
                          </div>
                          <div className="flex flex-col items-center justify-end h-full min-w-0">
                            {point.expense > 0 && (
                              <span className="hidden sm:block text-[9.5px] font-extrabold text-rose-500 mb-0.5 tabular-nums leading-none whitespace-nowrap">
                                {formatCompactIdr(point.expense)}
                              </span>
                            )}
                            <div
                              className="w-3.5 sm:w-5 rounded-t-md bg-gradient-to-t from-rose-500 to-rose-400 transition-all duration-500"
                              style={{ height: `${expenseHeight}%` }}
                            />
                          </div>
                        </div>
                        <span className="text-[10px] sm:text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] whitespace-nowrap">
                          <span className="sm:hidden">{point.shortLabel}</span>
                          <span className="hidden sm:inline">{point.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
            ) : (
              <div className="grid grid-cols-12 gap-1.5 sm:gap-2.5 items-end h-40 pt-4">
                {report.monthlyTrend.map((point) => {
                  const incomeHeight = Math.max(
                    point.income > 0 ? 6 : 2,
                    Math.round((point.income / maxTrendVal) * 100)
                  );
                  const expenseHeight = Math.max(
                    point.expense > 0 ? 6 : 2,
                    Math.round((point.expense / maxTrendVal) * 100)
                  );
                  const key = `m-${point.month}`;
                  const defaultMonthKey = `m-${month}`;
                  const isSelected = (selectedTrendKey ?? defaultMonthKey) === key;

                  return (
                    <button
                      type="button"
                      key={point.month}
                      onClick={() => setSelectedTrendKey(key)}
                      title={`${point.label} ${year}\nMasuk: Rp ${formatRupiah(point.income)}\nKeluar: Rp ${formatRupiah(point.expense)}`}
                      className={`flex flex-col items-center gap-1.5 h-full justify-end rounded-xl py-1 px-0.5 transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#E9F7F5] dark:bg-[#143032] ring-1 ring-[#0B6A6D]/40"
                          : "hover:bg-[#F4F8F8] dark:hover:bg-[#132426]"
                      }`}
                    >
                      <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 flex-1 min-h-0">
                        <div
                          className="w-2 sm:w-3 rounded-t-md bg-gradient-to-t from-[#0B6A6D] to-[#2BB59D] dark:from-[#169C98] dark:to-[#55E3A8] transition-all duration-500"
                          style={{ height: `${incomeHeight}%` }}
                        />
                        <div
                          className="w-2 sm:w-3 rounded-t-md bg-gradient-to-t from-rose-500 to-rose-400 transition-all duration-500"
                          style={{ height: `${expenseHeight}%` }}
                        />
                      </div>
                      <span className="text-[9.5px] sm:text-[10.5px] font-extrabold text-[#6B8586] dark:text-[#7E9B9C]">
                        {point.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Bar Exact Nominal Detail Strip */}
            {(() => {
              const items =
                viewMode === "monthly"
                  ? weeklyTrend.map((w) => ({
                      key: `w-${w.key}`,
                      title: `${w.label} (${periodLabel})`,
                      income: w.income,
                      expense: w.expense,
                    }))
                  : report.monthlyTrend.map((m) => ({
                      key: `m-${m.month}`,
                      title: `${m.label} ${year}`,
                      income: m.income,
                      expense: m.expense,
                    }));

              const active =
                items.find((i) => i.key === selectedTrendKey) ||
                (viewMode === "yearly"
                  ? items.find((i) => i.key === `m-${month}`) || items[0]
                  : items.reduce(
                      (best, cur) =>
                        cur.income + cur.expense > best.income + best.expense ? cur : best,
                      items[0]
                    ));

              if (!active) return null;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-[#0F2324] dark:text-[#EAF3F3]">
                      {active.title}
                    </span>
                    <span className="text-[10px] font-semibold text-[#7A9495]">
                      (Tap batang grafik untuk ubah)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    <span className="font-extrabold text-[#0B6A6D] dark:text-[#55E3A8]">
                      Masuk: Rp {formatRupiah(active.income)}
                    </span>
                    <span className="font-extrabold text-rose-600 dark:text-rose-400">
                      Keluar: Rp {formatRupiah(active.expense)}
                    </span>
                  </div>
                </div>
              );
            })()}
          </GlassCard>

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
              />

              <CategoryBreakdownCard
                variant="EXPENSE"
                title="Pengeluaran"
                subtitle={`Distribusi pengeluaran pada ${periodLabel}`}
                totalAmount={report.summary.totalExpense}
                categories={report.topCategories}
                emptyMessage="Belum ada pengeluaran pada periode ini."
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
                  Rp {formatRupiah(report.snapshot.liquidAssets)}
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
                  Rp {formatRupiah(report.snapshot.savingsPool)}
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
                  Rp {formatRupiah(report.snapshot.totalGoldValue)}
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
                      Piutang Rp {formatRupiah(report.snapshot.totalReceivable)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-black text-rose-600 dark:text-rose-400 tabular-nums">
                  Rp {formatRupiah(report.snapshot.totalPayable)}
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
                      Terbayar Rp {formatRupiah(report.snapshot.billsPaid)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
                  Rp {formatRupiah(report.snapshot.billsTotal)}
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
