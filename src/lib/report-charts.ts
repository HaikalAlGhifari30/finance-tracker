import type { CategoryBreakdownItem, NetWorthTrendPoint } from "@/app/actions/reports";

export interface ExportCashflowPoint {
  label: string;
  income: number;
  expense: number;
}

const EXPENSE_PALETTE = [
  "#0B6A6D",
  "#00A88F",
  "#FF6B00",
  "#F59E0B",
  "#F43F5E",
  "#6366F1",
  "#94A3B8",
];

const INCOME_PALETTE = [
  "#059669",
  "#0D9488",
  "#14B8A6",
  "#22C55E",
  "#0EA5E9",
  "#6366F1",
  "#94A3B8",
];

function formatAxisCompact(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(".", ",")}M`;
  }
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    return `${sign}${jt >= 10 ? Math.round(jt) : jt.toFixed(1).replace(".", ",")}Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}Rb`;
  }
  return `${sign}${Math.round(abs)}`;
}

function formatCompactCenter(val: number): string {
  if (val >= 999_500) {
    const jt = val / 1_000_000;
    const rounded = Math.round(jt * 10) / 10;
    return `Rp ${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace(".", ",")} Jt`;
  }
  if (val >= 1_000) {
    return `Rp ${Math.round(val / 1_000)} Rb`;
  }
  return `Rp ${val.toLocaleString("id-ID")}`;
}

function traceSmoothCurve(
  ctx: CanvasRenderingContext2D,
  coords: Array<{ x: number; y: number }>
) {
  if (coords.length === 0) return;
  ctx.moveTo(coords[0].x, coords[0].y);
  if (coords.length === 1) return;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
  }
}

export function renderCashflowCurveChartDataUrl(
  points: ExportCashflowPoint[]
): string | null {
  if (typeof document === "undefined" || points.length === 0) return null;

  const scale = 2;
  const width = 620;
  const height = 225;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(scale, scale);

  // Soft white card background + subtle border
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#E4EFEF";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, width - 1, height - 1, 10);
  ctx.stroke();

  const padLeft = 56;
  const padRight = 22;
  const padTop = 34;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const baselineY = padTop + chartH;

  let rawMax = 0;
  for (const p of points) {
    if (p.income > rawMax) rawMax = p.income;
    if (p.expense > rawMax) rawMax = p.expense;
  }
  const maxVal = rawMax > 0 ? rawMax * 1.12 : 1;

  // Legend top-right
  ctx.font = "bold 10px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#0B6A6D";
  ctx.beginPath();
  ctx.roundRect(width - 172, 11, 10, 10, 3);
  ctx.fill();
  ctx.fillStyle = "#0F2324";
  ctx.fillText("Pemasukan", width - 158, 19.5);

  ctx.fillStyle = "#F43F5E";
  ctx.beginPath();
  ctx.roundRect(width - 88, 11, 10, 10, 3);
  ctx.fill();
  ctx.fillStyle = "#0F2324";
  ctx.fillText("Pengeluaran", width - 74, 19.5);

  // Horizontal dashed gridlines & Y-axis ticks
  const tickCount = 3;
  ctx.font = "600 9.5px sans-serif";
  ctx.textAlign = "right";
  for (let i = 0; i <= tickCount; i++) {
    const ratio = i / tickCount;
    const y = baselineY - ratio * chartH;
    const val = ratio * maxVal;

    ctx.strokeStyle = i === 0 ? "#D5E4E4" : "#EDF5F5";
    ctx.lineWidth = 1;
    ctx.setLineDash(i === 0 ? [] : [3, 3]);
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(width - padRight, y);
    ctx.stroke();

    ctx.fillStyle = "#6B8586";
    ctx.fillText(i === 0 ? "0" : formatAxisCompact(val), padLeft - 8, y + 3);
  }
  ctx.setLineDash([]);

  const stepX = points.length > 1 ? chartW / (points.length - 1) : 0;
  const incomeCoords = points.map((p, idx) => ({
    x: points.length === 1 ? padLeft + chartW / 2 : padLeft + idx * stepX,
    y: baselineY - (p.income / maxVal) * chartH,
  }));
  const expenseCoords = points.map((p, idx) => ({
    x: points.length === 1 ? padLeft + chartW / 2 : padLeft + idx * stepX,
    y: baselineY - (p.expense / maxVal) * chartH,
  }));

  // Income area fill
  if (incomeCoords.length > 1) {
    const incGrad = ctx.createLinearGradient(0, padTop, 0, baselineY);
    incGrad.addColorStop(0, "rgba(11, 106, 109, 0.22)");
    incGrad.addColorStop(1, "rgba(11, 106, 109, 0.01)");
    ctx.beginPath();
    traceSmoothCurve(ctx, incomeCoords);
    ctx.lineTo(incomeCoords[incomeCoords.length - 1].x, baselineY);
    ctx.lineTo(incomeCoords[0].x, baselineY);
    ctx.closePath();
    ctx.fillStyle = incGrad;
    ctx.fill();

    // Expense area fill
    const expGrad = ctx.createLinearGradient(0, padTop, 0, baselineY);
    expGrad.addColorStop(0, "rgba(244, 63, 94, 0.16)");
    expGrad.addColorStop(1, "rgba(244, 63, 94, 0.01)");
    ctx.beginPath();
    traceSmoothCurve(ctx, expenseCoords);
    ctx.lineTo(expenseCoords[expenseCoords.length - 1].x, baselineY);
    ctx.lineTo(expenseCoords[0].x, baselineY);
    ctx.closePath();
    ctx.fillStyle = expGrad;
    ctx.fill();
  }

  // Income line
  ctx.beginPath();
  traceSmoothCurve(ctx, incomeCoords);
  ctx.strokeStyle = "#0B6A6D";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  // Expense line
  ctx.beginPath();
  traceSmoothCurve(ctx, expenseCoords);
  ctx.strokeStyle = "#F43F5E";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  // Data point dots + X-axis labels
  points.forEach((p, idx) => {
    const ic = incomeCoords[idx];
    const ec = expenseCoords[idx];

    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#0B6A6D";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ic.x, ic.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#F43F5E";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ec.x, ec.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#5C7677";
    ctx.font = "bold 9.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.label, ic.x, baselineY + 18);
  });

  return canvas.toDataURL("image/png");
}

export function renderNetWorthTrendChartDataUrl(
  points: NetWorthTrendPoint[]
): string | null {
  if (typeof document === "undefined" || points.length === 0) return null;

  const scale = 2;
  const width = 620;
  const height = 225;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(scale, scale);

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#E4EFEF";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, width - 1, height - 1, 10);
  ctx.stroke();

  const first = points[0];
  const latest = points[points.length - 1];
  const delta = latest.netWorth - first.netWorth;
  const deltaPct =
    first.netWorth !== 0
      ? Math.round((delta / Math.abs(first.netWorth)) * 1000) / 10
      : null;

  // Top summary line inside chart card
  ctx.textAlign = "left";
  ctx.fillStyle = "#0F2324";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText(
    `Kekayaan Bersih (${latest.fullLabel}): Rp ${latest.netWorth.toLocaleString("id-ID")}`,
    16,
    21
  );

  // Delta pill top-right
  const deltaSign = delta >= 0 ? "+" : "-";
  const deltaText = `${deltaSign}Rp ${Math.abs(delta).toLocaleString("id-ID")}${
    deltaPct !== null ? ` (${delta >= 0 ? "+" : ""}${deltaPct}%)` : ""
  }`;
  ctx.font = "bold 9.5px sans-serif";
  const pillW = ctx.measureText(deltaText).width + 18;
  const pillX = width - pillW - 14;
  ctx.fillStyle = delta >= 0 ? "#E9F7F5" : "#FFF1F2";
  ctx.beginPath();
  ctx.roundRect(pillX, 8, pillW, 18, 9);
  ctx.fill();
  ctx.fillStyle = delta >= 0 ? "#0B6A6D" : "#E11D48";
  ctx.textAlign = "center";
  ctx.fillText(deltaText, pillX + pillW / 2, 20);

  const padLeft = 56;
  const padRight = 22;
  const padTop = 38;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const baselineY = padTop + chartH;

  const vals = points.map((p) => p.netWorth);
  let minVal = Math.min(...vals);
  let maxVal = Math.max(...vals);
  if (minVal === maxVal) {
    minVal = Math.min(0, minVal);
    maxVal = maxVal === 0 ? 1 : maxVal * 1.2;
  } else {
    const pad = (maxVal - minVal) * 0.14;
    minVal = minVal >= 0 ? Math.max(0, minVal - pad) : minVal - pad;
    maxVal = maxVal + pad;
  }
  const range = maxVal - minVal || 1;

  // Gridlines + Y-axis labels
  const tickCount = 3;
  ctx.font = "600 9.5px sans-serif";
  ctx.textAlign = "right";
  for (let i = 0; i <= tickCount; i++) {
    const ratio = i / tickCount;
    const y = baselineY - ratio * chartH;
    const val = minVal + ratio * range;

    ctx.strokeStyle = i === 0 ? "#D5E4E4" : "#EDF5F5";
    ctx.lineWidth = 1;
    ctx.setLineDash(i === 0 ? [] : [3, 3]);
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(width - padRight, y);
    ctx.stroke();

    ctx.fillStyle = "#6B8586";
    ctx.fillText(formatAxisCompact(val), padLeft - 8, y + 3);
  }
  ctx.setLineDash([]);

  const stepX = points.length > 1 ? chartW / (points.length - 1) : 0;
  const coords = points.map((p, idx) => ({
    x: points.length === 1 ? padLeft + chartW / 2 : padLeft + idx * stepX,
    y: baselineY - ((p.netWorth - minVal) / range) * chartH,
  }));

  // Gradient area fill
  if (coords.length > 1) {
    const grad = ctx.createLinearGradient(0, padTop, 0, baselineY);
    grad.addColorStop(0, "rgba(11, 106, 109, 0.28)");
    grad.addColorStop(1, "rgba(43, 181, 157, 0.02)");
    ctx.beginPath();
    traceSmoothCurve(ctx, coords);
    ctx.lineTo(coords[coords.length - 1].x, baselineY);
    ctx.lineTo(coords[0].x, baselineY);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Smooth curve stroke
  ctx.beginPath();
  traceSmoothCurve(ctx, coords);
  ctx.strokeStyle = "#0B6A6D";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  // Dots + X-axis labels
  points.forEach((p, idx) => {
    const c = coords[idx];
    const isLast = idx === points.length - 1;

    ctx.fillStyle = isLast ? "#0B6A6D" : "#FFFFFF";
    ctx.strokeStyle = "#0B6A6D";
    ctx.lineWidth = isLast ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.arc(c.x, c.y, isLast ? 4.2 : 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isLast ? "#0B6A6D" : "#5C7677";
    ctx.font = isLast ? "bold 9.5px sans-serif" : "600 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.label, c.x, baselineY + 18);
  });

  return canvas.toDataURL("image/png");
}

export function renderCategoryDonutChartDataUrl(
  variant: "INCOME" | "EXPENSE",
  categories: CategoryBreakdownItem[],
  totalAmount: number
): string | null {
  if (categories.length === 0 || typeof document === "undefined") {
    return null;
  }

  const isIncome = variant === "INCOME";
  const palette = isIncome ? INCOME_PALETTE : EXPENSE_PALETTE;

  const topSix = categories.slice(0, 6);
  const othersAmount = categories
    .slice(6)
    .reduce((sum, item) => sum + item.amount, 0);
  const totalSafe = totalAmount || 1;
  const slices =
    othersAmount > 0
      ? [
          ...topSix,
          {
            categoryId: "others",
            categoryName: "Lainnya",
            amount: othersAmount,
            percentage: Math.round((othersAmount / totalSafe) * 1000) / 10,
          },
        ]
      : topSix;

  const scale = 2;
  const width = 620;
  const height = 220;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.scale(scale, scale);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#E4EFEF";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, width - 1, height - 1, 10);
  ctx.stroke();

  const cx = 118;
  const cy = 110;
  const outerRadius = 76;
  const innerRadius = 46;
  let startAngle = -Math.PI / 2;

  slices.forEach((slice, idx) => {
    const ratio = slice.amount / totalSafe;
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
  ctx.font = "bold 9px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(isIncome ? "TOTAL MASUK" : "TOTAL KELUAR", cx, cy - 5);

  ctx.fillStyle = "#0F2324";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText(formatCompactCenter(totalAmount), cx, cy + 13);

  // Legend on the right
  ctx.textAlign = "left";
  const legendX = 232;
  const totalRowsHeight = slices.length * 24;
  let legendY = Math.max(38, (height - totalRowsHeight) / 2 + 14);

  slices.forEach((slice, idx) => {
    const color = palette[idx % palette.length];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(legendX, legendY - 9, 10, 10, 3);
    ctx.fill();

    ctx.fillStyle = "#0F2324";
    ctx.font = "bold 11px sans-serif";
    const label =
      slice.categoryName.length > 22
        ? `${slice.categoryName.slice(0, 21)}…`
        : slice.categoryName;
    ctx.fillText(label, legendX + 18, legendY);

    ctx.fillStyle = "#5C7677";
    ctx.font = "600 11px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(
      `${slice.percentage}%  •  Rp ${slice.amount.toLocaleString("id-ID")}`,
      width - 20,
      legendY
    );
    ctx.textAlign = "left";
    legendY += 24;
  });

  return canvas.toDataURL("image/png");
}
