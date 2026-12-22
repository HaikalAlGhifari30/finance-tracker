/**
 * Formats a number or string into a Rupiah formatted string with dots as thousand separators.
 * Example: 50000 -> 50.000
 */
export const formatRupiah = (value: string | number): string => {
  if (!value && value !== 0) return "";
  const stringValue = value.toString().replace(/\D/g, "");
  if (!stringValue) return "";
  return parseInt(stringValue, 10).toLocaleString("id-ID");
};

/**
 * Removes all non-digit characters from a string.
 * Example: 50.000 -> 50000
 */
export const unformatRupiah = (value: string): string => {
  return value.replace(/\D/g, "");
};

export interface GoldKaratOption {
  value: string; // e.g. "17 Karat"
  karat: number; // e.g. 17
  shortLabel: string; // e.g. "17K"
  percentage: string; // e.g. "70%"
  label: string; // e.g. "17 Karat (70%)"
}

export const GOLD_KARAT_OPTIONS: GoldKaratOption[] = [
  { value: "6K", karat: 6, shortLabel: "6K", percentage: "25%", label: "6K (25%)" },
  { value: "8K", karat: 8, shortLabel: "8K", percentage: "33.3%", label: "8K (33.3%)" },
  { value: "9K", karat: 9, shortLabel: "9K", percentage: "37.5%", label: "9K (37.5%)" },
  { value: "10K", karat: 10, shortLabel: "10K", percentage: "42%", label: "10K (42%)" },
  { value: "12K", karat: 12, shortLabel: "12K", percentage: "50%", label: "12K (50%)" },
  { value: "14K", karat: 14, shortLabel: "14K", percentage: "58.5%", label: "14K (58.5%)" },
  { value: "15K", karat: 15, shortLabel: "15K", percentage: "62.5%", label: "15K (62.5%)" },
  { value: "16K", karat: 16, shortLabel: "16K", percentage: "66.7%", label: "16K (66.7%)" },
  { value: "17K", karat: 17, shortLabel: "17K", percentage: "70%", label: "17K (70%)" },
  { value: "18K", karat: 18, shortLabel: "18K", percentage: "75%", label: "18K (75%)" },
  { value: "19K", karat: 19, shortLabel: "19K", percentage: "80%", label: "19K (80%)" },
  { value: "20K", karat: 20, shortLabel: "20K", percentage: "83.3%", label: "20K (83.3%)" },
  { value: "21K", karat: 21, shortLabel: "21K", percentage: "87.5%", label: "21K (87.5%)" },
  { value: "22K", karat: 22, shortLabel: "22K", percentage: "91.6%", label: "22K (91.6%)" },
  { value: "23K", karat: 23, shortLabel: "23K", percentage: "95.8%", label: "23K (95.8%)" },
  { value: "24K", karat: 24, shortLabel: "24K", percentage: "99.9%", label: "24K (99.9%)" },
];

/**
 * Resolves any stored purity string ("25%", "62.5%", "70%", "17K", "16 Karat", "12")
 * into a clean Karat number (1..24), or null if unparseable.
 */
export const parsePurityToKarat = (purity: string | null | undefined): number | null => {
  if (!purity) return null;
  const p = purity.trim().toLowerCase();

  // Direct percentage conversion (supports legacy records stored as "25%", "62.5%", "70%", etc.)
  if (p.includes("%")) {
    const pctMatch = p.match(/(\d+(?:[.,]\d+)?)\s*%/);
    if (!pctMatch) return null;
    const pct = parseFloat(pctMatch[1].replace(",", "."));
    if (!Number.isFinite(pct) || pct <= 0) return null;

    // Exact standard Indonesian jewelry mappings first
    if (Math.abs(pct - 25) <= 0.6) return 6;
    if (Math.abs(pct - 33.3) <= 0.6) return 8;
    if (Math.abs(pct - 37.5) <= 0.6) return 9;
    if (Math.abs(pct - 42) <= 0.8) return 10;
    if (Math.abs(pct - 50) <= 0.8) return 12;
    if (Math.abs(pct - 58.5) <= 0.8) return 14;
    if (Math.abs(pct - 62.5) <= 0.8) return 15;
    if (Math.abs(pct - 66.7) <= 0.8) return 16;
    if (Math.abs(pct - 70) <= 1.0) return 17;
    if (Math.abs(pct - 75) <= 0.8) return 18;
    if (Math.abs(pct - 80) <= 0.8) return 19;
    if (Math.abs(pct - 83.3) <= 0.8) return 20;
    if (Math.abs(pct - 87.5) <= 0.8) return 21;
    if (Math.abs(pct - 91.6) <= 0.8) return 22;
    if (Math.abs(pct - 95.8) <= 0.8) return 23;
    if (pct >= 99) return 24;

    return Math.max(1, Math.min(24, Math.round((pct / 100) * 24)));
  }

  // Karat or plain number ("17 Karat", "17K", "12k", "16")
  const numMatch = p.match(/(\d+(?:[.,]\d+)?)/);
  if (!numMatch) return null;
  const num = parseFloat(numMatch[1].replace(",", "."));
  if (!Number.isFinite(num) || num <= 0) return null;

  if (num <= 24) {
    return Math.round(num);
  }
  // If user typed "700" (permille) or "75" without %
  if (num <= 100) {
    return parsePurityToKarat(`${num}%`);
  }
  if (num <= 1000) {
    return parsePurityToKarat(`${num / 10}%`);
  }
  return null;
};

/**
 * Formats gold purity into Karat display:
 * - style "long"  -> "17 Karat"
 * - style "short" -> "17K"
 */
export const formatPurityKarat = (
  purity: string | null | undefined,
  style: "long" | "short" = "short",
  fallbackKarat = 18
): string => {
  const k = parsePurityToKarat(purity);
  if (k !== null) {
    return style === "short" ? `${k}K` : `${k} Karat`;
  }
  if (purity && purity.trim()) return purity.trim();
  return style === "short" ? `${fallbackKarat}K` : `${fallbackKarat} Karat`;
};

/**
 * Formats gold purity for detail views, e.g. "17K (70%)" or "24K (99.9%)".
 */
export const formatPurityKaratDetail = (
  purity: string | null | undefined,
  fallbackKarat = 18
): string => {
  const k = parsePurityToKarat(purity) ?? fallbackKarat;
  const preset = GOLD_KARAT_OPTIONS.find((opt) => opt.karat === k);
  if (preset) return preset.label;
  const approxPct = parseFloat(((k / 24) * 100).toFixed(1));
  return `${k}K (${approxPct}%)`;
};

/**
 * Normalizes purity inputs like "10 Karat", "15 Karat", "18K", "85%" into a clean, uniform percentage string (e.g. "42%", "62.5%", "75%").
 */
export const formatPurityPercentage = (purity: string | null | undefined): string => {
  if (!purity) return "75%";
  const p = purity.trim();
  
  if (p.includes("%")) {
    const match = p.match(/(\d+(?:\.\d+)?)\s*%/);
    if (match) return `${match[1]}%`;
    return p;
  }

  const karatMatch = p.match(/(\d+(?:\.\d+)?)/);
  if (karatMatch) {
    const k = parseFloat(karatMatch[1]);
    if (k > 0 && k <= 24) {
      if (k === 6) return "25%";
      if (k === 8) return "33.3%";
      if (k === 9) return "37.5%";
      if (k === 10) return "42%";
      if (k === 12) return "50%";
      if (k === 14) return "58.5%";
      if (k === 15) return "62.5%";
      if (k === 16) return "66.7%";
      if (k === 17) return "70%";
      if (k === 18) return "75%";
      if (k === 19) return "80%";
      if (k === 20) return "83.3%";
      if (k === 21) return "87.5%";
      if (k === 22) return "91.6%";
      if (k === 23) return "95.8%";
      if (k === 24) return "99.9%";
      
      const pct = (k / 24) * 100;
      return `${parseFloat(pct.toFixed(1))}%`;
    }
  }

  return p;
};

export const MEMBER_COLOR_PALETTES = [
  {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-200 dark:border-emerald-800/50",
    badge: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50",
    dot: "bg-emerald-500",
  },
  {
    bg: "bg-violet-50 dark:bg-violet-950/40",
    text: "text-violet-600 dark:text-violet-400",
    border: "border-violet-200 dark:border-violet-800/50",
    badge: "bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-400 border border-violet-200 dark:border-violet-800/50",
    dot: "bg-violet-500",
  },
  {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-600 dark:text-amber-400",
    border: "border-amber-200 dark:border-amber-800/50",
    badge: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800/50",
    dot: "bg-amber-500",
  },
  {
    bg: "bg-blue-50 dark:bg-blue-950/40",
    text: "text-blue-600 dark:text-blue-400",
    border: "border-blue-200 dark:border-blue-800/50",
    badge: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50",
    dot: "bg-blue-500",
  },
  {
    bg: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-600 dark:text-rose-400",
    border: "border-rose-200 dark:border-rose-800/50",
    badge: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50",
    dot: "bg-rose-500",
  },
  {
    bg: "bg-sky-50 dark:bg-sky-950/40",
    text: "text-sky-600 dark:text-sky-400",
    border: "border-sky-200 dark:border-sky-800/50",
    badge: "bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400 border border-sky-200 dark:border-sky-800/50",
    dot: "bg-sky-500",
  },
];

export function getMemberColor(memberIdOrName: string, membersList?: any[]) {
  if (!memberIdOrName) return MEMBER_COLOR_PALETTES[0];

  let index = 0;
  if (membersList && Array.isArray(membersList) && membersList.length > 0) {
    const idx = membersList.findIndex(m => m.id === memberIdOrName || m.name === memberIdOrName);
    if (idx >= 0) {
      index = idx;
    } else {
      let hash = 0;
      for (let i = 0; i < memberIdOrName.length; i++) {
        hash = memberIdOrName.charCodeAt(i) + ((hash << 5) - hash);
      }
      index = Math.abs(hash);
    }
  } else {
    let hash = 0;
    for (let i = 0; i < memberIdOrName.length; i++) {
      hash = memberIdOrName.charCodeAt(i) + ((hash << 5) - hash);
    }
    index = Math.abs(hash);
  }

  return MEMBER_COLOR_PALETTES[index % MEMBER_COLOR_PALETTES.length];
}
