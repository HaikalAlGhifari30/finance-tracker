"use client";

import { useMemo, useState } from "react";
import { BarChart3, TrendingUp, TrendingDown, Activity } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import RollingNumber from "@/components/motion/RollingNumber";
import { usePrefersReducedMotion } from "@/components/motion/useMotion";

export interface CashflowTrendPoint {
  key: string;
  label: string;
  shortLabel: string;
  title: string;
  income: number;
  expense: number;
}

interface CashflowTrendCardProps {
  title: string;
  subtitle: string;
  points: CashflowTrendPoint[];
  defaultSelectedKey?: string;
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
 * Generates a smooth monotone-clamped cubic Bezier path so curves never dip below zero baseline.
 */
function buildClampedSmoothPath(
  coords: Array<{ x: number; y: number }>,
  minY: number,
  maxY: number
): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

  const clampY = (y: number) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;

  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export default function CashflowTrendCard({
  title,
  subtitle,
  points,
  defaultSelectedKey,
  showBalances = true,
}: CashflowTrendCardProps) {
  const [isBarFlipped, setIsBarFlipped] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  const activeIndex = useMemo(() => {
    if (points.length === 0) return -1;
    if (selectedKey) {
      const idx = points.findIndex((p) => p.key === selectedKey);
      if (idx >= 0) return idx;
    }
    if (defaultSelectedKey) {
      const idx = points.findIndex((p) => p.key === defaultSelectedKey);
      if (idx >= 0) return idx;
    }
    let bestIdx = 0;
    let bestTotal = -1;
    points.forEach((p, idx) => {
      if (p.income + p.expense > bestTotal) {
        bestTotal = p.income + p.expense;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [points, selectedKey, defaultSelectedKey]);

  const activePoint = activeIndex >= 0 ? points[activeIndex] : null;

  // SVG dimensions
  const svgW = 640;
  const svgH = 222;
  const padLeft = 50;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 34;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const baselineY = padTop + plotH;

  const chart = useMemo(() => {
    if (points.length === 0) {
      return {
        maxVal: 1,
        ticks: [] as Array<{ y: number; value: number }>,
        areaIncomeCoords: [] as Array<{ x: number; y: number; point: CashflowTrendPoint }>,
        areaExpenseCoords: [] as Array<{ x: number; y: number; point: CashflowTrendPoint }>,
        barIncomeCoords: [] as Array<{ x: number; y: number; point: CashflowTrendPoint }>,
        barExpenseCoords: [] as Array<{ x: number; y: number; point: CashflowTrendPoint }>,
        incomeLine: "",
        incomeArea: "",
        expenseLine: "",
        expenseArea: "",
      };
    }

    let rawMax = 0;
    for (const p of points) {
      if (p.income > rawMax) rawMax = p.income;
      if (p.expense > rawMax) rawMax = p.expense;
    }
    const maxVal = rawMax > 0 ? rawMax * 1.12 : 1_000_000;

    const count = points.length;
    const slotWidth = plotW / count;
    const getAreaX = (idx: number) => {
      if (count === 1) return padLeft + plotW / 2;
      const innerPad = count <= 5 ? 24 : 10;
      const usableW = Math.max(1, plotW - innerPad * 2);
      return padLeft + innerPad + (idx / (count - 1)) * usableW;
    };
    const getBarX = (idx: number) => padLeft + idx * slotWidth + slotWidth / 2;
    const getY = (val: number) => baselineY - (Math.max(0, val) / maxVal) * plotH;

    const areaIncomeCoords = points.map((point, idx) => ({
      x: getAreaX(idx),
      y: getY(point.income),
      point,
    }));
    const areaExpenseCoords = points.map((point, idx) => ({
      x: getAreaX(idx),
      y: getY(point.expense),
      point,
    }));
    const barIncomeCoords = points.map((point, idx) => ({
      x: getBarX(idx),
      y: getY(point.income),
      point,
    }));
    const barExpenseCoords = points.map((point, idx) => ({
      x: getBarX(idx),
      y: getY(point.expense),
      point,
    }));

    const incomeLine = buildClampedSmoothPath(areaIncomeCoords, padTop, baselineY);
    const expenseLine = buildClampedSmoothPath(areaExpenseCoords, padTop, baselineY);

    const incomeArea =
      areaIncomeCoords.length > 0
        ? `${incomeLine} L ${areaIncomeCoords[areaIncomeCoords.length - 1].x.toFixed(2)} ${baselineY} L ${areaIncomeCoords[0].x.toFixed(2)} ${baselineY} Z`
        : "";
    const expenseArea =
      areaExpenseCoords.length > 0
        ? `${expenseLine} L ${areaExpenseCoords[areaExpenseCoords.length - 1].x.toFixed(2)} ${baselineY} L ${areaExpenseCoords[0].x.toFixed(2)} ${baselineY} Z`
        : "";

    const ticks = [
      { y: padTop, value: maxVal },
      { y: padTop + plotH / 2, value: maxVal / 2 },
      { y: baselineY, value: 0 },
    ];

    return {
      maxVal,
      ticks,
      areaIncomeCoords,
      areaExpenseCoords,
      barIncomeCoords,
      barExpenseCoords,
      incomeLine,
      incomeArea,
      expenseLine,
      expenseArea,
    };
  }, [points, plotW, plotH, baselineY]);

  if (points.length === 0 || !activePoint) return null;

  const activeNet = activePoint.income - activePoint.expense;
  const isDense = points.length > 6;

  return (
    <GlassCard className="p-5 md:p-6 space-y-4">
      {/* Header + Compact Flip Button (Kurva <-> Batang) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] shrink-0">
            {isBarFlipped ? <BarChart3 className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm md:text-base font-black text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
              {title}
            </h3>
            <p className="text-[11px] font-semibold text-[#6B8586] dark:text-[#86A4A5] mt-0.5">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-3 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#0B6A6D] dark:text-[#55E3A8]">
              <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-[#0B6A6D] to-[#3FE0A3]" />
              Masuk
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-500">
              <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-rose-600 to-rose-400" />
              Keluar
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsBarFlipped((v) => !v)}
            aria-label={isBarFlipped ? "Balik ke grafik Kurva" : "Balik ke grafik Batang"}
            title={isBarFlipped ? "Ubah ke Kurva" : "Ubah ke Batang"}
            className={`p-1.5 rounded-xl border transition-all ft-press-sm cursor-pointer ${
              isBarFlipped
                ? "bg-[#0B6A6D] border-[#0B6A6D] text-white shadow-xs"
                : "bg-[#F4F8F8] dark:bg-[#132426] border-[#E4EFEF] dark:border-[#1B3134] text-[#0B6A6D] dark:text-[#55E3A8] hover:bg-[#EBF6F6] dark:hover:bg-[#193033]"
            }`}
          >
            {isBarFlipped ? (
              <Activity className="w-3.5 h-3.5" />
            ) : (
              <BarChart3 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* 3D Flip Chart Stage (Front: Dual Smooth Curve | Back: Capsule-Rail Bar Chart) */}
      <div className="w-full" style={{ perspective: "1200px" }}>
        <div
          className="relative w-full h-[196px] sm:h-[218px]"
          style={{
            transformStyle: "preserve-3d",
            transform: isBarFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
            transition: reducedMotion
              ? "none"
              : "transform 340ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* FRONT FACE: Dual Smooth Area/Line Chart */}
          <div
            className={`absolute inset-0 ${isBarFlipped ? "pointer-events-none" : ""}`}
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
            }}
          >
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-full select-none"
              role="img"
              aria-label={`${title} - Grafik Kurva`}
            >
              <defs>
                <linearGradient id="ftCfIncArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#129E96" stopOpacity="0.24" />
                  <stop offset="70%" stopColor="#3FE0A3" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#3FE0A3" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="ftCfExpArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.2" />
                  <stop offset="70%" stopColor="#FB7185" stopOpacity="0.05" />
                  <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="ftCfIncLine" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0B6A6D" />
                  <stop offset="100%" stopColor="#3FE0A3" />
                </linearGradient>
                <linearGradient id="ftCfExpLine" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#E11D48" />
                  <stop offset="100%" stopColor="#FB7185" />
                </linearGradient>
              </defs>

              {/* Horizontal dashed grid lines + Y axis ticks */}
              {chart.ticks.map((tick, i) => (
                <g key={i}>
                  <line
                    x1={padLeft}
                    y1={tick.y}
                    x2={svgW - padRight}
                    y2={tick.y}
                    stroke="currentColor"
                    strokeOpacity={i === chart.ticks.length - 1 ? 0.16 : 0.1}
                    strokeDasharray={i === chart.ticks.length - 1 ? undefined : "4 4"}
                    className="text-[#5C7677] dark:text-[#86A4A5]"
                  />
                  <text
                    x={padLeft - 8}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    className="fill-[#7A9596] dark:fill-[#7D9B9C] text-[10px] font-bold"
                  >
                    {showBalances ? (tick.value === 0 ? "0" : formatCompactIdr(tick.value)) : "•••"}
                  </text>
                </g>
              ))}

              {/* Soft translucent dual area fills */}
              {chart.incomeArea && <path d={chart.incomeArea} fill="url(#ftCfIncArea)" />}
              {chart.expenseArea && <path d={chart.expenseArea} fill="url(#ftCfExpArea)" />}

              {/* Smooth curves */}
              {chart.incomeLine && (
                <path
                  d={chart.incomeLine}
                  fill="none"
                  stroke="url(#ftCfIncLine)"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {chart.expenseLine && (
                <path
                  d={chart.expenseLine}
                  fill="none"
                  stroke="url(#ftCfExpLine)"
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Active vertical guide line */}
              {activeIndex >= 0 && chart.areaIncomeCoords[activeIndex] && (
                <line
                  x1={chart.areaIncomeCoords[activeIndex].x}
                  y1={padTop}
                  x2={chart.areaIncomeCoords[activeIndex].x}
                  y2={baselineY}
                  stroke="#0B6A6D"
                  strokeOpacity={0.26}
                  strokeDasharray="3 3"
                  strokeWidth={1.5}
                />
              )}

              {/* Interactive nodes & hit zones */}
              {chart.areaIncomeCoords.map((inc, idx) => {
                const exp = chart.areaExpenseCoords[idx];
                const isActive = idx === activeIndex;
                return (
                  <g
                    key={inc.point.key}
                    onClick={() => setSelectedKey(inc.point.key)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={inc.x - (isDense ? 20 : 38)}
                      y={padTop - 8}
                      width={isDense ? 40 : 76}
                      height={plotH + 36}
                      fill="transparent"
                    />

                    {/* Expense dot */}
                    {isActive && (
                      <circle cx={exp.x} cy={exp.y} r={9.5} fill="#F43F5E" fillOpacity={0.2} />
                    )}
                    <circle
                      cx={exp.x}
                      cy={exp.y}
                      r={isActive ? 5 : 3.2}
                      className={
                        isActive
                          ? "fill-rose-500 stroke-white dark:stroke-[#101E20]"
                          : "fill-white dark:fill-[#101E20] stroke-rose-500"
                      }
                      strokeWidth={isActive ? 2.4 : 2}
                    />

                    {/* Income dot */}
                    {isActive && (
                      <circle cx={inc.x} cy={inc.y} r={9.5} fill="#129E96" fillOpacity={0.22} />
                    )}
                    <circle
                      cx={inc.x}
                      cy={inc.y}
                      r={isActive ? 5.2 : 3.4}
                      className={
                        isActive
                          ? "fill-[#0B6A6D] dark:fill-[#55E3A8] stroke-white dark:stroke-[#101E20]"
                          : "fill-white dark:fill-[#101E20] stroke-[#0B6A6D] dark:stroke-[#55E3A8]"
                      }
                      strokeWidth={isActive ? 2.4 : 2}
                    />

                    {/* X axis label */}
                    <text
                      x={inc.x}
                      y={svgH - 8}
                      textAnchor="middle"
                      className={`text-[10.5px] ${
                        isActive
                          ? "fill-[#0B6A6D] dark:fill-[#55E3A8] font-black"
                          : "fill-[#6B8586] dark:fill-[#7E9B9C] font-bold"
                      }`}
                    >
                      {isDense ? inc.point.shortLabel : inc.point.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* BACK FACE: Segmented Equalizer Pill-Block Bar Chart */}
          <div
            className={`absolute inset-0 ${!isBarFlipped ? "pointer-events-none" : ""}`}
            style={{
              transform: "rotateY(180deg)",
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
            }}
          >
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-full select-none"
              role="img"
              aria-label={`${title} - Grafik Batang Beruas`}
            >
              {/* Horizontal dashed grid lines + Y axis ticks */}
              {chart.ticks.map((tick, i) => (
                <g key={i}>
                  <line
                    x1={padLeft}
                    y1={tick.y}
                    x2={svgW - padRight}
                    y2={tick.y}
                    stroke="currentColor"
                    strokeOpacity={i === chart.ticks.length - 1 ? 0.16 : 0.09}
                    strokeDasharray={i === chart.ticks.length - 1 ? undefined : "4 4"}
                    className="text-[#5C7677] dark:text-[#86A4A5]"
                  />
                  <text
                    x={padLeft - 8}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    className="fill-[#7A9596] dark:fill-[#7D9B9C] text-[10px] font-bold"
                  >
                    {showBalances ? (tick.value === 0 ? "0" : formatCompactIdr(tick.value)) : "•••"}
                  </text>
                </g>
              ))}

              {/* Segmented Equalizer Pill Stacks */}
              {(() => {
                const TOTAL_SEGMENTS = 12;
                const segGap = 4;
                const segH = (plotH - segGap * (TOTAL_SEGMENTS - 1)) / TOTAL_SEGMENTS;
                const incomePalette = [
                  "#095A5D",
                  "#0B6A6D",
                  "#0D787B",
                  "#108688",
                  "#139494",
                  "#16A39D",
                  "#1BB2A4",
                  "#23C1A9",
                  "#2ECFA9",
                  "#3CDCA6",
                  "#50E6A7",
                  "#7BF0B2",
                ];
                const expensePalette = [
                  "#9F1239",
                  "#B91C42",
                  "#CE1F4A",
                  "#E11D48",
                  "#EC2B56",
                  "#F43F5E",
                  "#F7526D",
                  "#FA647C",
                  "#FB7185",
                  "#FC8798",
                  "#FDA4AF",
                  "#FECDD3",
                ];

                return chart.barIncomeCoords.map((inc, idx) => {
                  const exp = chart.barExpenseCoords[idx];
                  const isActive = idx === activeIndex;
                  const segW = isDense ? 11.5 : 22;
                  const segRx = isDense ? 3.2 : 4.2;
                  const colGap = isDense ? 3 : 7;
                  const incX = inc.x - colGap / 2 - segW;
                  const expX = inc.x + colGap / 2;
                  const hitW = segW * 2 + colGap + (isDense ? 10 : 28);
                  const labelPillW = isDense ? 28 : 58;

                  const incLit =
                    inc.point.income > 0
                      ? Math.max(
                          1,
                          Math.min(
                            TOTAL_SEGMENTS,
                            Math.round((inc.point.income / chart.maxVal) * TOTAL_SEGMENTS)
                          )
                        )
                      : 0;
                  const expLit =
                    exp.point.expense > 0
                      ? Math.max(
                          1,
                          Math.min(
                            TOTAL_SEGMENTS,
                            Math.round((exp.point.expense / chart.maxVal) * TOTAL_SEGMENTS)
                          )
                        )
                      : 0;

                  const incTopY =
                    incLit > 0
                      ? baselineY - incLit * segH - (incLit - 1) * segGap
                      : baselineY;
                  const expTopY =
                    expLit > 0
                      ? baselineY - expLit * segH - (expLit - 1) * segGap
                      : baselineY;

                  return (
                    <g
                      key={inc.point.key}
                      onClick={() => setSelectedKey(inc.point.key)}
                      className="cursor-pointer"
                    >
                      {/* Generous invisible hit area */}
                      <rect
                        x={inc.x - hitW / 2}
                        y={padTop - 16}
                        width={hitW}
                        height={plotH + 46}
                        fill="transparent"
                      />

                      {/* Income segmented blocks (bottom -> top) */}
                      {incLit === 0 ? (
                        <rect
                          x={incX}
                          y={baselineY - 3.5}
                          width={segW}
                          height={3.5}
                          rx={1.75}
                          className="fill-[#0B6A6D]/18 dark:fill-white/15"
                        />
                      ) : (
                        Array.from({ length: incLit }).map((_, s) => {
                          const y = baselineY - (s + 1) * segH - s * segGap;
                          return (
                            <rect
                              key={`inc-${s}`}
                              x={incX}
                              y={y}
                              width={segW}
                              height={segH}
                              rx={segRx}
                              fill={incomePalette[Math.min(s, incomePalette.length - 1)]}
                              fillOpacity={isActive ? 1 : 0.42}
                              className="transition-opacity duration-200"
                            />
                          );
                        })
                      )}

                      {/* Expense segmented blocks (bottom -> top) */}
                      {expLit === 0 ? (
                        <rect
                          x={expX}
                          y={baselineY - 3.5}
                          width={segW}
                          height={3.5}
                          rx={1.75}
                          className="fill-rose-500/18 dark:fill-white/15"
                        />
                      ) : (
                        Array.from({ length: expLit }).map((_, s) => {
                          const y = baselineY - (s + 1) * segH - s * segGap;
                          return (
                            <rect
                              key={`exp-${s}`}
                              x={expX}
                              y={y}
                              width={segW}
                              height={segH}
                              rx={segRx}
                              fill={expensePalette[Math.min(s, expensePalette.length - 1)]}
                              fillOpacity={isActive ? 1 : 0.42}
                              className="transition-opacity duration-200"
                            />
                          );
                        })
                      )}

                      {/* Compact value labels floating above active stack */}
                      {showBalances && isActive && inc.point.income > 0 && (
                        <text
                          x={incX + segW / 2}
                          y={Math.max(12, incTopY - 6)}
                          textAnchor="middle"
                          className="fill-[#0B6A6D] dark:fill-[#55E3A8] text-[9px] font-black"
                        >
                          {formatCompactIdr(inc.point.income)}
                        </text>
                      )}
                      {showBalances && isActive && exp.point.expense > 0 && (
                        <text
                          x={expX + segW / 2}
                          y={Math.max(12, expTopY - 6)}
                          textAnchor="middle"
                          className="fill-rose-600 dark:fill-rose-400 text-[9px] font-black"
                        >
                          {formatCompactIdr(exp.point.expense)}
                        </text>
                      )}

                      {/* Active pill badge behind X-axis label */}
                      {isActive && (
                        <rect
                          x={inc.x - labelPillW / 2}
                          y={svgH - 22}
                          width={labelPillW}
                          height={18}
                          rx={9}
                          className="fill-[#0B6A6D] dark:fill-[#55E3A8]"
                        />
                      )}

                      {/* X axis label */}
                      <text
                        x={inc.x}
                        y={svgH - 9.5}
                        textAnchor="middle"
                        className={`text-[10px] ${
                          isActive
                            ? "fill-white dark:fill-[#072628] font-black"
                            : "fill-[#6B8586] dark:fill-[#7E9B9C] font-bold"
                        }`}
                      >
                        {isDense ? inc.point.shortLabel : inc.point.label}
                      </text>
                    </g>
                  );
                });
              })()}
            </svg>
          </div>
        </div>
      </div>

      {/* Selected Period Detail Strip (Masuk | Keluar | Selisih) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-black text-[#0F2324] dark:text-[#EAF3F3]">
            {activePoint.title}
          </span>
          <span className="text-[10px] font-semibold text-[#7A9495]">
            Tap titik/kolom grafik untuk ganti periode
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="px-3 py-2 rounded-2xl bg-[#F4FAFA] dark:bg-[#122628] border border-[#DCEAEA] dark:border-[#1E3B3E]">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#5C7677] dark:text-[#86A4A5] flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-[#0B6A6D] dark:text-[#55E3A8]" />
              Masuk
            </p>
            <p className="text-xs sm:text-sm font-black text-[#0B6A6D] dark:text-[#55E3A8] tabular-nums truncate mt-0.5">
              <RollingNumber value={activePoint.income} masked={!showBalances} maskText="•••••••" />
            </p>
          </div>

          <div className="px-3 py-2 rounded-2xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/40">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-rose-700/80 dark:text-rose-300/80 flex items-center gap-1">
              <TrendingDown className="w-3 h-3 text-rose-500" />
              Keluar
            </p>
            <p className="text-xs sm:text-sm font-black text-rose-600 dark:text-rose-400 tabular-nums truncate mt-0.5">
              <RollingNumber value={activePoint.expense} masked={!showBalances} maskText="•••••••" />
            </p>
          </div>

          <div className="px-3 py-2 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C] border border-[#E4EFEF] dark:border-[#1B3134]">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#5C7677] dark:text-[#86A4A5]">
              Selisih
            </p>
            <p
              className={`text-xs sm:text-sm font-black tabular-nums truncate mt-0.5 ${
                activeNet >= 0
                  ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              <RollingNumber
                value={Math.abs(activeNet)}
                prefix={showBalances ? (activeNet >= 0 ? "+Rp " : "-Rp ") : "Rp "}
                masked={!showBalances}
                maskText="•••••••"
              />
            </p>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
