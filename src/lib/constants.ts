import { CreditCard, Wallet, Smartphone, Banknote, Landmark } from "lucide-react";

export const ACCOUNT_TYPES = [
  { value: "BANK", label: "Bank", icon: Landmark },
  { value: "EWALLET", label: "E-Wallet", icon: Smartphone },
  { value: "CASH", label: "Cash", icon: Banknote },
];

export interface AccountBrandConfig {
  icon: any;
  color: string;
  bgColor: string;
  logo?: string;
  cardGradient: string;
  cardAccent: string;
}

export const ACCOUNT_ICONS: Record<string, AccountBrandConfig> = {
  // Banks & Digital Banks
  "BCA": { icon: Landmark, color: "#0066AE", bgColor: "bg-blue-50", logo: "/banks/bca.png", cardGradient: "from-[#003F88] via-[#0066AE] to-[#1286D8]", cardAccent: "#7DD3FC" },
  "BLU": { icon: Landmark, color: "#00C3C8", bgColor: "bg-cyan-50", logo: "/banks/blu.png", cardGradient: "from-[#006C7A] via-[#00A5B0] to-[#26D0CE]", cardAccent: "#CFFAFE" },
  "MANDIRI": { icon: Landmark, color: "#003D79", bgColor: "bg-amber-50", logo: "/banks/mandiri.png", cardGradient: "from-[#00244D] via-[#003D79] to-[#0E5AA6]", cardAccent: "#FCD34D" },
  "BNI": { icon: Landmark, color: "#E55300", bgColor: "bg-orange-50", logo: "/banks/bni.png", cardGradient: "from-[#005862] via-[#0A757F] to-[#E55300]", cardAccent: "#FDBA74" },
  "BRI": { icon: Landmark, color: "#00529C", bgColor: "bg-blue-50", logo: "/banks/bri.svg", cardGradient: "from-[#003468] via-[#00529C] to-[#1976D2]", cardAccent: "#93C5FD" },
  "BSI": { icon: Landmark, color: "#00A39D", bgColor: "bg-teal-50", logo: "/banks/bsi.png", cardGradient: "from-[#006662] via-[#00948F] to-[#1BB5AB]", cardAccent: "#FDE68A" },
  "JAGO": { icon: Landmark, color: "#F5A623", bgColor: "bg-amber-50", logo: "/banks/jago.png", cardGradient: "from-[#2A1D3D] via-[#5E3A1E] to-[#DF8F14]", cardAccent: "#FDE047" },
  "NEOBANK": { icon: Landmark, color: "#D9A400", bgColor: "bg-yellow-50", logo: "/banks/neobank.png", cardGradient: "from-[#1E1C17] via-[#4A3B12] to-[#C28F00]", cardAccent: "#FEF08A" },
  "NEO": { icon: Landmark, color: "#D9A400", bgColor: "bg-yellow-50", logo: "/banks/neobank.png", cardGradient: "from-[#1E1C17] via-[#4A3B12] to-[#C28F00]", cardAccent: "#FEF08A" },
  "KROM": { icon: Landmark, color: "#5C2DD5", bgColor: "bg-purple-50", logo: "/banks/krom.png", cardGradient: "from-[#31127E] via-[#5C2DD5] to-[#8752F5]", cardAccent: "#DDD6FE" },
  "SEABANK": { icon: Landmark, color: "#EE5A00", bgColor: "bg-orange-50", logo: "/banks/seabank.png", cardGradient: "from-[#BD3B00] via-[#EE5A00] to-[#FF8533]", cardAccent: "#FED7AA" },
  "WONDR": { icon: Landmark, color: "#FF7A00", bgColor: "bg-orange-50", logo: "/banks/wondr.svg", cardGradient: "from-[#0E3F44] via-[#0E6A6E] to-[#FF7A00]", cardAccent: "#FDE68A" },
  "OCBC": { icon: Landmark, color: "#D91A21", bgColor: "bg-red-50", logo: "/banks/ocbc.svg", cardGradient: "from-[#720C12] via-[#B8141C] to-[#E12D34]", cardAccent: "#FECACA" },

  // E-Wallets
  "OVO": { icon: Smartphone, color: "#4C2A86", bgColor: "bg-purple-50", logo: "/banks/ovo.svg", cardGradient: "from-[#2B1254] via-[#4C2A86] to-[#774AC0]", cardAccent: "#E9D5FF" },
  "GOPAY": { icon: Smartphone, color: "#00AED6", bgColor: "bg-cyan-50", logo: "/banks/gopay.png", cardGradient: "from-[#006B8F] via-[#009AC4] to-[#1EC5EB]", cardAccent: "#BAE6FD" },
  "DANA": { icon: Smartphone, color: "#118EEA", bgColor: "bg-blue-50", logo: "/banks/dana.png", cardGradient: "from-[#0061B0] via-[#118EEA] to-[#3DAAFF]", cardAccent: "#BAE6FD" },
  "SHOPEEPAY": { icon: Smartphone, color: "#EE4D2D", bgColor: "bg-orange-50", logo: "/banks/shopeepay.png", cardGradient: "from-[#B52910] via-[#EE4D2D] to-[#FF7652]", cardAccent: "#FED7AA" },
  "SHOPEE": { icon: Smartphone, color: "#EE4D2D", bgColor: "bg-orange-50", logo: "/banks/shopeepay.png", cardGradient: "from-[#B52910] via-[#EE4D2D] to-[#FF7652]", cardAccent: "#FED7AA" },
  "LINKAJA": { icon: Smartphone, color: "#E61B2E", bgColor: "bg-red-50", cardGradient: "from-[#910E1B] via-[#D9192B] to-[#F34252]", cardAccent: "#FECACA" },

  // Cash
  "CASH": { icon: Banknote, color: "#0B6A6D", bgColor: "bg-[#E9F7F5]", logo: "/banks/cash.svg", cardGradient: "from-[#074548] via-[#0B6A6D] to-[#158F8C]", cardAccent: "#CCF669" },

  // Default
  "DEFAULT": { icon: Wallet, color: "#0B6A6D", bgColor: "bg-[#E9F7F5]", cardGradient: "from-[#074548] via-[#0B6A6D] to-[#158F8C]", cardAccent: "#CCF669" },
};

// Ordered from most-specific to least-specific so e.g. "blu by BCA Digital" matches BLU before BCA
const BRAND_ALIAS_RULES: Array<{ key: keyof typeof ACCOUNT_ICONS; patterns: string[] }> = [
  { key: "BLU", patterns: ["bcadigital", "blubybca", "bankblu", "blu"] },
  { key: "BSI", patterns: ["banksyariahindonesia", "syariahindonesia", "byondbsi", "bsi"] },
  { key: "JAGO", patterns: ["bankjago", "jagosyariah", "kantongjago", "jago"] },
  { key: "NEOBANK", patterns: ["bankneocommerce", "neocommerce", "neobank", "bankneo", "bnc", "neo"] },
  { key: "KROM", patterns: ["krombank", "bankkrom", "krom"] },
  { key: "SEABANK", patterns: ["seabank", "banksea"] },
  { key: "OCBC", patterns: ["ocbcnisp", "bankocbc", "ocbc", "nisp"] },
  { key: "GOPAY", patterns: ["gopay", "gojek"] },
  { key: "SHOPEEPAY", patterns: ["shopeepay", "shopee", "spay"] },
  { key: "DANA", patterns: ["dana"] },
  { key: "BCA", patterns: ["mybca", "bankbca", "bca"] },
  { key: "MANDIRI", patterns: ["livinmandiri", "livinbymandiri", "bankmandiri", "mandiri", "livin"] },
  { key: "WONDR", patterns: ["wondrbybni", "wondrbni", "wondr"] },
  { key: "BNI", patterns: ["bankbni", "bni"] },
  { key: "BRI", patterns: ["brimo", "bankbri", "bri"] },
  { key: "OVO", patterns: ["ovo"] },
  { key: "LINKAJA", patterns: ["linkaja"] },
  { key: "CASH", patterns: ["cash", "tunai", "dompet", "kas"] },
];

export function getAccountBrand(name: string, type: string): AccountBrandConfig {
  const raw = (name || "").trim();
  const upper = raw.toUpperCase();
  if (ACCOUNT_ICONS[upper]) return ACCOUNT_ICONS[upper];

  // Compact alphanumeric normalization ("Go-Pay", "Go Pay", "B.C.A", "blu by BCA" -> "gopay", "bca", "blubybca")
  const compact = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  const words = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  for (const rule of BRAND_ALIAS_RULES) {
    for (const pattern of rule.patterns) {
      // Avoid short word false-positives like "neo" inside unrelated words; allow word match or substring >= 3 chars
      if (words.includes(pattern) || (pattern.length >= 3 && compact.includes(pattern))) {
        return ACCOUNT_ICONS[rule.key];
      }
    }
  }

  return ACCOUNT_ICONS[type] || ACCOUNT_ICONS.DEFAULT;
}

export const PRESET_ACCOUNTS = [
  // Bank & Bank Digital
  { name: "BCA", type: "BANK" },
  { name: "Mandiri", type: "BANK" },
  { name: "BNI", type: "BANK" },
  { name: "BSI", type: "BANK" },
  { name: "BRI", type: "BANK" },
  { name: "Bank Jago", type: "BANK" },
  { name: "blu by BCA", type: "BANK" },
  { name: "Neobank", type: "BANK" },
  { name: "SeaBank", type: "BANK" },
  { name: "Krom Bank", type: "BANK" },
  { name: "wondr by BNI", type: "BANK" },
  { name: "OCBC", type: "BANK" },
  // E-Wallet
  { name: "GoPay", type: "EWALLET" },
  { name: "Dana", type: "EWALLET" },
  { name: "ShopeePay", type: "EWALLET" },
  { name: "OVO", type: "EWALLET" },
  // Cash
  { name: "Dompet Tunai", type: "CASH" },
];

export const getCategoryColorBadge = (categoryName: string | null | undefined) => {
  if (!categoryName) return "bg-gray-50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-400 border-gray-200/50 dark:border-gray-700/50";
  
  const name = categoryName.toLowerCase();
  
  if (name.includes('makan')) {
    return "bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 border-orange-100/50 dark:border-orange-800/50";
  }
  if (name.includes('jajan')) {
    return "bg-pink-50 dark:bg-pink-900/30 text-pink-700 dark:text-pink-400 border-pink-100/50 dark:border-pink-800/50";
  }
  if (name.includes('transportasi')) {
    return "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-100/50 dark:border-blue-800/50";
  }
  if (name.includes('kosan')) {
    return "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 border-purple-100/50 dark:border-purple-800/50";
  }
  if (name.includes('tagihan')) {
    return "bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 border-rose-100/50 dark:border-rose-800/50";
  }
  if (name.includes('gaji') || name.includes('pemasukan') || name.includes('bonus')) {
    return "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-100/50 dark:border-emerald-800/50";
  }
  if (name.includes('hiburan')) {
    return "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 border-indigo-100/50 dark:border-indigo-800/50";
  }
  
  // Default / Lainnya -> Gray
  return "bg-gray-50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-400 border-gray-200/50 dark:border-gray-700/50";
};
