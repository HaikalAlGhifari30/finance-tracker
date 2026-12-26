"use client";

import { useMemo, useState } from "react";
import { TrendingUp, TrendingDown, Sparkles, Wallet, Trophy, HandCoins } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GoldBarIcon } from "@/components/icons/GoldBarIcon";
import SlidingSegment from "@/components/motion/SlidingSegment";
import RollingNumber from "@/components/motion/RollingNumber";
import ScrollReveal from "@/components/motion/ScrollReveal";
import type { NetWorthTrendPoint } from "@/app/actions/reports";

interface NetWorthTrendCardProps {
  points: NetWorthTrendPoint[];
  showBalances?: boolean;
}

function formatCompactIdr(val: number): string {
  const sign = val < 0 ? "-" : "";
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) {
    const n = abs / 1_000_000_000;
    return `${sign}${n >= 10 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (abs >= 1_000_000) {
    const n = abs / 1_000_000;
    return `${sign}${n >= 10 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, "")}Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}Rb`;
  }
  return `${sign}${Math.round(abs)}`;
}

/**
 * Generates a smooth SVG path through points using Catmull-Rom -> cubic Bezier segments.
 */
function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export default function NetWorthTrendCard({
  points,
  showBalances = true,
}: NetWorthTrendCardProps) {
  const [range, setRange] = useState<"6m" | "12m">("6m");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const visiblePoints = useMemo(() => {
    if (!points || points.length === 0) return [];
    return range === "6m" ? points.slice(-6) : points;
  }, [points, range]);

  const activeIndex = useMemo(() => {
    if (visiblePoints.length === 0) return -1;
    if (selectedKey) {
      const idx = visiblePoints.findIndex((p) => p.key === selectedKey);
      if (idx >= 0) return idx;
    }
    return visiblePoints.length - 1;
  }, [visiblePoints, selectedKey]);

  const activePoint = activeIndex >= 0 ? visiblePoints[activeIndex] : null;
  const prevMonthPoint = activeIndex > 0 ? visiblePoints[activeIndex - 1] : null;
  const firstPoint = visiblePoints[0] ?? null;
  const latestPoint = visiblePoints[visiblePoints.length - 1] ?? null;

  const periodDelta =
    latestPoint && firstPoint ? latestPoint.netWorth - firstPoint.netWorth : 0;
  const periodDeltaPct =
    latestPoint && firstPoint && firstPoint.netWorth !== 0
      ? Math.round(((latestPoint.netWorth - firstPoint.netWorth) / Math.abs(firstPoint.netWorth)) * 1000) / 10
      : null;

  const momDelta =
    activePoint && prevMonthPoint ? activePoint.netWorth - prevMonthPoint.netWorth : null;

  // SVG layout math
  const svgW = 640;
  const svgH = 200;
  const padLeft = 50;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;

  const chart = useMemo(() => {
    if (visiblePoints.length === 0) {
      return {
        coords: [] as Array<{ x: number; y: number; point: NetWorthTrendPoint }>,
        linePath: "",
        areaPath: "",
        ticks: [] as Array<{ y: number; value: number }>,
        baselineY: padTop + plotH,
      };
    }

    const vals = visiblePoints.map((p) => p.netWorth);
    let minVal = Math.min(...vals);
    let maxVal = Math.max(...vals);

    if (minVal === maxVal) {
      const pad = Math.max(Math.abs(maxVal) * 0.15, 500_000);
      minVal = Math.max(0, minVal - pad);
      maxVal = maxVal + pad;
    } else {
      const span = maxVal - minVal;
      minVal = minVal - span * 0.14;
      maxVal = maxVal + span * 0.12;
      if (Math.min(...vals) >= 0 && minVal < 0) {
        minVal = 0;
      }
    }

    const valueSpan = Math.max(1, maxVal - minVal);
    const stepX =
      visiblePoints.length > 1 ? plotW / (visiblePoints.length - 1) : 0;

    const coords = visiblePoints.map((point, idx) => {
      const x =
        visiblePoints.length > 1
          ? padLeft + idx * stepX
          : padLeft + plotW / 2;
      const y = padTop + plotH - ((point.netWorth - minVal) / valueSpan) * plotH;
      return { x, y, point };
    });

    const linePath = buildSmoothPath(coords);
    const baselineY = padTop + plotH;
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baselineY} L ${coords[0].x.toFixed(2)} ${baselineY} Z`
        : "";

    const midVal = (maxVal + minVal) / 2;
    const ticks = [
      { y: padTop, value: maxVal },
      { y: padTop + plotH / 2, value: midVal },
      { y: baselineY, value: minVal },
    ];

    return { coords, linePath, areaPath, ticks, baselineY };
  }, [visiblePoints, plotW, plotH]);

  if (!points || points.length === 0 || !activePoint) return null;

  const isOverallPositive = periodDelta >= 0;

  return (
    <ScrollReveal>
      <GlassCard className="p-5 md:p-6 space-y-4">
        {/* Header + 6B / 12B Morph Switcher */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm md:text-base font-black text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
                Tren Kekayaan Bersih
              </h3>
              <p className="text-[11px] font-semibold text-[#6B8586] dark:text-[#86A4A5] mt-0.5">
                Pertumbuhan Rekening + Tabungan + Emas − Hutang ({range === "6m" ? "6" : "12"} bulan terakhir)
              </p>
            </div>
          </div>

          <SlidingSegment<"6m" | "12m">
            options={[
              { key: "6m", label: "6 Bulan" },
              { key: "12m", label: "12 Bulan" },
            ]}
            value={range}
            onChange={(next) => {
              setRange(next);
              setSelectedKey(null);
            }}
            className="min-w-[164px]"
          />
        </div>

        {/* Selected Month Headline + Growth Delta Pill */}
        <div className="flex flex-wrap items-end justify-between gap-2.5">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5]">
              Kekayaan Bersih • {activePoint.fullLabel}
            </p>
            <p
              className={`text-xl md:text-2xl font-black tracking-tight tabular-nums leading-tight mt-0.5 ${
                activePoint.netWorth < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-[#0F2324] dark:text-[#EAF3F3]"
              }`}
            >
              <RollingNumber
                value={Math.abs(activePoint.netWorth)}
                prefix={showBalances ? (activePoint.netWorth < 0 ? "-Rp " : "Rp ") : "Rp "}
                masked={!showBalances}
                maskText="•••••••"
              />
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {momDelta !== null && prevMonthPoint && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border tabular-nums ${
                  momDelta >= 0
                    ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400"
                }`}
              >
                {momDelta >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                <span>
                  {showBalances
                    ? `${momDelta >= 0 ? "+" : "-"}Rp ${Math.abs(momDelta).toLocaleString("id-ID")} vs ${prevMonthPoint.label}`
                    : `Rp •••••• vs ${prevMonthPoint.label}`}
                </span>
              </span>
            )}

            {firstPoint && visiblePoints.length > 1 && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold tabular-nums ${
                  isOverallPositive
                    ? "bg-[#E9F7F5] dark:bg-[#143032] text-[#0B6A6D] dark:text-[#55E3A8]"
                    : "bg-rose-50 dark:bg-rose-950/35 text-rose-600 dark:text-rose-400"
                }`}
              >
                <span>
                  {range === "6m" ? "6B" : "12B"}:{" "}
                  {showBalances ? (
                    <>
                      {isOverallPositive ? "+" : "-"}
                      {formatCompactIdr(Math.abs(periodDelta))}
                      {periodDeltaPct !== null ? ` (${periodDeltaPct >= 0 ? "+" : ""}${periodDeltaPct}%)` : ""}
                    </>
                  ) : (
                    periodDeltaPct !== null ? `${periodDeltaPct >= 0 ? "+" : ""}${periodDeltaPct}%` : "•••"
                  )}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Crisp Interactive SVG Area/Line Chart */}
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-[185px] sm:h-[210px] select-none"
            role="img"
            aria-label="Grafik tren kekayaan bersih"
          >
            <defs>
              <linearGradient id="ftNetWorthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0B6A6D" stopOpacity="0.26" />
                <stop offset="65%" stopColor="#2BB59D" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#2BB59D" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="ftNetWorthLineGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0B6A6D" />
                <stop offset="60%" stopColor="#169C98" />
                <stop offset="100%" stopColor="#3FE0A3" />
              </linearGradient>
            </defs>

            {/* Horizontal dashed grid lines + Y axis labels */}
            {chart.ticks.map((tick, i) => (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={svgW - padRight}
                  y2={tick.y}
                  stroke="currentColor"
                  strokeOpacity={0.1}
                  strokeDasharray="4 4"
                  className="text-[#5C7677] dark:text-[#86A4A5]"
                />
                <text
                  x={padLeft - 8}
                  y={tick.y + 3.5}
                  textAnchor="end"
                  className="fill-[#7A9596] dark:fill-[#7D9B9C] text-[10px] font-bold"
                >
                  {showBalances ? formatCompactIdr(tick.value) : "•••"}
                </text>
              </g>
            ))}

            {/* Area fill under smooth curve */}
            {chart.areaPath && (
              <path d={chart.areaPath} fill="url(#ftNetWorthAreaGrad)" />
            )}

            {/* Smooth Net Worth Line */}
            {chart.linePath && (
              <path
                d={chart.linePath}
                fill="none"
                stroke="url(#ftNetWorthLineGrad)"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Active vertical guide line */}
            {activeIndex >= 0 && chart.coords[activeIndex] && (
              <line
                x1={chart.coords[activeIndex].x}
                y1={padTop}
                x2={chart.coords[activeIndex].x}
                y2={chart.baselineY}
                stroke="#0B6A6D"
                strokeOpacity={0.28}
                strokeDasharray="3 3"
                strokeWidth={1.5}
              />
            )}

            {/* Interactive month points & hit zones */}
            {chart.coords.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <g
                  key={item.point.key}
                  onClick={() => setSelectedKey(item.point.key)}
                  className="cursor-pointer"
                >
                  {/* Generous invisible hit area for effortless finger tapping */}
                  <rect
                    x={item.x - 22}
                    y={padTop - 8}
                    width={44}
                    height={plotH + 34}
                    fill="transparent"
                  />

                  {isActive && (
                    <circle
                      cx={item.x}
                      cy={item.y}
                      r={10}
                      fill="#2BB59D"
                      fillOpacity={0.22}
                    />
                  )}
                  <circle
                    cx={item.x}
                    cy={item.y}
                    r={isActive ? 5.5 : 3.5}
                    className={
                      isActive
                        ? "fill-[#0B6A6D] dark:fill-[#55E3A8] stroke-white dark:stroke-[#101E20]"
                        : "fill-white dark:fill-[#101E20] stroke-[#0B6A6D] dark:stroke-[#55E3A8]"
                    }
                    strokeWidth={isActive ? 2.5 : 2}
                  />

                  {/* Month label along X axis */}
                  <text
                    x={item.x}
                    y={svgH - 8}
                    textAnchor="middle"
                    className={`text-[10.5px] ${
                      isActive
                        ? "fill-[#0B6A6D] dark:fill-[#55E3A8] font-black"
                        : "fill-[#6B8586] dark:fill-[#7E9B9C] font-bold"
                    }`}
                  >
                    {item.point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Month Composition Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="px-3 py-2 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5] flex items-center gap-1">
              <Wallet className="w-3 h-3 text-[#0B6A6D] dark:text-[#CCF669]" />
              Rekening
            </p>
            <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums truncate mt-0.5">
              <RollingNumber
                value={Math.abs(activePoint.liquidAssets)}
                prefix={activePoint.liquidAssets < 0 && showBalances ? "-Rp " : "Rp "}
                masked={!showBalances}
              />
            </p>
          </div>

          <div className="px-3 py-2 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5] flex items-center gap-1">
              <Trophy className="w-3 h-3 text-sky-500" />
              Tabungan
            </p>
            <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums truncate mt-0.5">
              <RollingNumber
                value={Math.abs(activePoint.savingsPool)}
                prefix={activePoint.savingsPool < 0 && showBalances ? "-Rp " : "Rp "}
                masked={!showBalances}
              />
            </p>
          </div>

          <div className="px-3 py-2 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5] flex items-center gap-1">
              <GoldBarIcon className="w-3 h-3 text-amber-500" />
              Emas
            </p>
            <p className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3] tabular-nums truncate mt-0.5">
              <RollingNumber value={activePoint.goldValue} masked={!showBalances} />
            </p>
          </div>

          <div className="px-3 py-2 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#6B8586] dark:text-[#86A4A5] flex items-center gap-1">
              <HandCoins className="w-3 h-3 text-orange-500" />
              Hutang
            </p>
            <p className="text-xs font-black text-orange-600 dark:text-orange-400 tabular-nums truncate mt-0.5">
              <RollingNumber
                value={activePoint.payableDebt}
                prefix={activePoint.payableDebt > 0 && showBalances ? "-Rp " : "Rp "}
                masked={!showBalances}
              />
            </p>
          </div>
        </div>
      </GlassCard>
    </ScrollReveal>
  );
}
