"use client";

import { useMemo, useState } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import RollingNumber from "@/components/motion/RollingNumber";
import { buildSavingsAnalytics, type SavingsHistoryLike } from "@/lib/savings-analytics";
import { BarChart3, TrendingUp, ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  history: SavingsHistoryLike[];
  showBalances: boolean;
}

function formatCompactIdr(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${Math.round(abs)}`;
}

export default function SavingsAnalyticsCard({ history, showBalances }: Props) {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [chartMode, setChartMode] = useState<"FLOW" | "TREND">("TREND");
  const [activeMonthIdx, setActiveMonthIdx] = useState<number>(now.getMonth());

  const analytics = useMemo(
    () => buildSavingsAnalytics(history, selectedYear),
    [history, selectedYear]
  );

  const activePoint = analytics.points[activeMonthIdx] ?? analytics.points[0];

  const chartGeometry = useMemo(() => {
    const W = 680;
    const H = 210;
    const padLeft = 52;
    const padRight = 16;
    const padTop = 18;
    const padBottom = 28;
    const innerW = W - padLeft - padRight;
    const innerH = H - padTop - padBottom;

    // Flow Y-scale (0 .. maxFlow)
    let maxFlow = 0;
    for (const p of analytics.points) {
      if (p.inflow > maxFlow) maxFlow = p.inflow;
      if (p.outflow > maxFlow) maxFlow = p.outflow;
    }
    const flowMax = maxFlow > 0 ? maxFlow * 1.12 : 1_000_000;
    const flowTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(flowMax * ratio),
      y: padTop + innerH - ratio * innerH,
    }));

    const colW = innerW / 12;
    const barW = Math.min(14, Math.max(8, colW * 0.28));

    const flowBars = analytics.points.map((p, idx) => {
      const centerX = padLeft + colW * idx + colW / 2;
      const inH = p.inflow > 0 ? Math.max(4, (p.inflow / flowMax) * innerH) : 0;
      const outH = p.outflow > 0 ? Math.max(4, (p.outflow / flowMax) * innerH) : 0;
      const baselineY = padTop + innerH;
      return {
        point: p,
        centerX,
        colX: padLeft + colW * idx,
        colW,
        inX: centerX - barW - 1.5,
        inY: baselineY - inH,
        inH,
        outX: centerX + 1.5,
        outY: baselineY - outH,
        outH,
        barW,
        baselineY,
      };
    });

    // Trend Y-scale (min .. max endingBalance)
    const values = analytics.points.map((p) => p.endingBalance);
    const minVal = Math.min(0, ...values);
    const rawMax = Math.max(...values, 1_000_000);
    const maxVal = rawMax > minVal ? rawMax * 1.1 : minVal + 1_000_000;
    const range = maxVal - minVal || 1;

    const trendTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(minVal + range * ratio),
      y: padTop + innerH - ratio * innerH,
    }));

    const trendCoords = analytics.points.map((p, idx) => {
      const x = padLeft + colW * idx + colW / 2;
      const y = padTop + innerH - ((p.endingBalance - minVal) / range) * innerH;
      return { x, y, point: p };
    });

    // Smooth cubic bezier path
    let trendLinePath = "";
    if (trendCoords.length > 0) {
      trendLinePath = `M ${trendCoords[0].x.toFixed(1)} ${trendCoords[0].y.toFixed(1)}`;
      for (let i = 0; i < trendCoords.length - 1; i++) {
        const p0 = trendCoords[i];
        const p1 = trendCoords[i + 1];
        const cpX = (p0.x + p1.x) / 2;
        trendLinePath += ` C ${cpX.toFixed(1)} ${p0.y.toFixed(1)}, ${cpX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
    }
    const baselineY = padTop + innerH;
    const trendAreaPath =
      trendCoords.length > 0
        ? `${trendLinePath} L ${trendCoords[trendCoords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${trendCoords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : "";

    return {
      W,
      H,
      padLeft,
      padRight,
      padTop,
      padBottom,
      innerH,
      baselineY,
      flowTicks,
      flowBars,
      trendTicks,
      trendCoords,
      trendLinePath,
      trendAreaPath,
    };
  }, [analytics.points]);

  const isPositiveNet = analytics.netChange >= 0;
  const activeTicks = chartMode === "FLOW" ? chartGeometry.flowTicks : chartGeometry.trendTicks;

  return (
    <GlassCard className="p-5 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8]">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-black text-base md:text-lg text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
              Analitik &amp; Rotasi Tabungan
            </h3>
            <p className="text-[11px] font-medium text-[#6B8586] dark:text-[#86A4A5]">
              Grafik pergerakan dana masuk, penarikan, &amp; pemakaian (termasuk beli emas)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Year Switcher */}
          <div className="flex items-center bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#DCEAEA] dark:border-[#1B3134] rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-[#16292B] text-[#0B6A6D] dark:text-[#55E3A8] transition-colors cursor-pointer"
              aria-label="Tahun sebelumnya"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2.5 text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums">
              {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-[#16292B] text-[#0B6A6D] dark:text-[#55E3A8] transition-colors cursor-pointer"
              aria-label="Tahun berikutnya"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Chart Mode Switcher */}
          <div className="flex items-center bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#DCEAEA] dark:border-[#1B3134] rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setChartMode("TREND")}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold transition-all cursor-pointer flex items-center gap-1 ${
                chartMode === "TREND"
                  ? "bg-[#0B6A6D] text-white"
                  : "text-[#5C7677] dark:text-[#86A4A5]"
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              Tren Saldo
            </button>
            <button
              type="button"
              onClick={() => setChartMode("FLOW")}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold transition-all cursor-pointer flex items-center gap-1 ${
                chartMode === "FLOW"
                  ? "bg-[#0B6A6D] text-white"
                  : "text-[#5C7677] dark:text-[#86A4A5]"
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              Arus
            </button>
          </div>
        </div>
      </div>

      {/* 4 Compact Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-2xl bg-[#F4F9F9] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
          <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5]">
            Total Masuk ({selectedYear})
          </p>
          <p className="text-sm font-black text-[#0B6A6D] dark:text-[#55E3A8] tabular-nums mt-0.5">
            <RollingNumber
              value={analytics.totalInflow}
              prefix={showBalances ? "+Rp " : "Rp "}
              masked={!showBalances}
            />
          </p>
        </div>

        <div className="p-3 rounded-2xl bg-[#F4F9F9] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
          <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5]">
            Tarik ke Rekening
          </p>
          <p className="text-sm font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
            <RollingNumber
              value={analytics.totalWithdrawn}
              prefix={showBalances && analytics.totalWithdrawn > 0 ? "-Rp " : "Rp "}
              masked={!showBalances}
            />
          </p>
        </div>

        <div className="p-3 rounded-2xl bg-[#F4F9F9] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
          <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5]">
            Terpakai (Emas / Belanja)
          </p>
          <p className="text-sm font-black text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
            <RollingNumber
              value={analytics.totalSpentFromSavings}
              prefix={showBalances && analytics.totalSpentFromSavings > 0 ? "-Rp " : "Rp "}
              masked={!showBalances}
            />
          </p>
        </div>

        <div className="p-3 rounded-2xl bg-[#F4F9F9] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
          <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5]">
            Perubahan Bersih
          </p>
          <p
            className={`text-sm font-black tabular-nums mt-0.5 ${
              isPositiveNet
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            <RollingNumber
              value={Math.abs(analytics.netChange)}
              prefix={showBalances ? (isPositiveNet ? "+Rp " : "-Rp ") : "Rp "}
              masked={!showBalances}
            />
          </p>
        </div>
      </div>

      {/* Legend */}
      {chartMode === "FLOW" && (
        <div className="flex items-center justify-end gap-4 text-[10.5px] font-bold text-[#6B8586] dark:text-[#86A4A5]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0B6A6D] dark:bg-[#55E3A8]" />
            Masuk
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            Keluar / Terpakai
          </span>
        </div>
      )}

      {/* Report-Style SVG Chart with Y-Axis & Gridlines */}
      <div className="w-full overflow-x-auto no-scrollbar">
        <svg
          viewBox={`0 0 ${chartGeometry.W} ${chartGeometry.H}`}
          className="w-full min-w-[460px] h-52 select-none"
        >
          <defs>
            <linearGradient id="savingsTrendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0B6A6D" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0B6A6D" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines + Y-axis Ticks */}
          {activeTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={chartGeometry.padLeft}
                y1={tick.y}
                x2={chartGeometry.W - chartGeometry.padRight}
                y2={tick.y}
                stroke="currentColor"
                strokeDasharray={idx === 0 ? undefined : "4 4"}
                className={
                  idx === 0
                    ? "text-[#DCEAEA] dark:text-[#1F373A]"
                    : "text-[#EDF4F4] dark:text-[#172B2D]"
                }
                strokeWidth="1"
              />
              <text
                x={chartGeometry.padLeft - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                className="text-[10px] font-bold fill-[#7A9596] dark:fill-[#6B8A8B] tabular-nums"
              >
                {showBalances ? formatCompactIdr(tick.value) : "•••"}
              </text>
            </g>
          ))}

          {chartMode === "FLOW" ? (
            chartGeometry.flowBars.map((b) => {
              const isSelected = b.point.monthIndex === activeMonthIdx;
              return (
                <g
                  key={b.point.monthIndex}
                  onClick={() => setActiveMonthIdx(b.point.monthIndex)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <rect
                      x={b.colX + 2}
                      y={chartGeometry.padTop - 4}
                      width={b.colW - 4}
                      height={chartGeometry.innerH + 8}
                      rx="10"
                      className="fill-[#E9F7F5]/80 dark:fill-[#132E30]/80"
                    />
                  )}
                  <rect
                    x={b.inX}
                    y={b.inY}
                    width={b.barW}
                    height={b.inH}
                    rx="4"
                    className="fill-[#0B6A6D] dark:fill-[#55E3A8] transition-all duration-300"
                  />
                  <rect
                    x={b.outX}
                    y={b.outY}
                    width={b.barW}
                    height={b.outH}
                    rx="4"
                    className="fill-rose-500 transition-all duration-300"
                  />
                  <text
                    x={b.centerX}
                    y={chartGeometry.H - 6}
                    textAnchor="middle"
                    className={`text-[10.5px] font-extrabold ${
                      isSelected
                        ? "fill-[#0B6A6D] dark:fill-[#55E3A8]"
                        : "fill-[#7A9596] dark:fill-[#6B8A8B]"
                    }`}
                  >
                    {b.point.label}
                  </text>
                </g>
              );
            })
          ) : (
            <>
              <path d={chartGeometry.trendAreaPath} fill="url(#savingsTrendFill)" />
              <path
                d={chartGeometry.trendLinePath}
                fill="none"
                stroke="#0B6A6D"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="dark:stroke-[#55E3A8]"
              />
              {chartGeometry.trendCoords.map((c) => {
                const isSelected = c.point.monthIndex === activeMonthIdx;
                return (
                  <g
                    key={c.point.monthIndex}
                    onClick={() => setActiveMonthIdx(c.point.monthIndex)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isSelected ? 6 : 4}
                      className={
                        isSelected
                          ? "fill-[#CCF669] stroke-[#0B6A6D] stroke-2"
                          : "fill-white dark:fill-[#101E20] stroke-[#0B6A6D] dark:stroke-[#55E3A8] stroke-2"
                      }
                    />
                    <text
                      x={c.x}
                      y={chartGeometry.H - 6}
                      textAnchor="middle"
                      className={`text-[10.5px] font-extrabold ${
                        isSelected
                          ? "fill-[#0B6A6D] dark:fill-[#55E3A8]"
                          : "fill-[#7A9596] dark:fill-[#6B8A8B]"
                      }`}
                    >
                      {c.point.label}
                    </text>
                  </g>
                );
              })}
            </>
          )}
        </svg>
      </div>

      {/* Selected Month Detail Strip */}
      <div className="p-3.5 rounded-2xl bg-[#F6FAFA] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="font-black text-[#0F2324] dark:text-[#EAF3F3]">
          Detail {activePoint.label} {selectedYear}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-bold tabular-nums">
          <span className="text-[#0B6A6D] dark:text-[#55E3A8]">
            Masuk:{" "}
            <RollingNumber
              value={activePoint.inflow}
              prefix={showBalances ? "+Rp " : "Rp "}
              masked={!showBalances}
            />
          </span>
          <span className="text-rose-600 dark:text-rose-400">
            Keluar:{" "}
            <RollingNumber
              value={activePoint.outflow}
              prefix={showBalances && activePoint.outflow > 0 ? "-Rp " : "Rp "}
              masked={!showBalances}
            />
          </span>
          <span
            className={
              activePoint.net >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }
          >
            Net:{" "}
            <RollingNumber
              value={Math.abs(activePoint.net)}
              prefix={showBalances ? (activePoint.net >= 0 ? "+Rp " : "-Rp ") : "Rp "}
              masked={!showBalances}
            />
          </span>
          <span className="text-[#5C7677] dark:text-[#86A4A5]">
            Saldo Akhir:{" "}
            <RollingNumber
              value={Math.abs(activePoint.endingBalance)}
              prefix={showBalances && activePoint.endingBalance < 0 ? "-Rp " : "Rp "}
              masked={!showBalances}
            />
          </span>
        </div>
      </div>
    </GlassCard>
  );
}
