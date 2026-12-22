export type CardPatternType =
  | "bca-paspor-blue"
  | "bca-xpresi"
  | "bca-xpresi-cat"
  | "bca-xpresi-coffee"
  | "bca-xpresi-galaxy"
  | "bca-xpresi-sakura"
  | "bca-xpresi-music"
  | "bca-xpresi-beach"
  | "bca-xpresi-doodle"
  | "bca-black"
  | "bca-everyday"
  | "bca-gold"
  | "bca-platinum"
  | "blu-platinum"
  | "blu-cyan"
  | "mandiri-silver"
  | "mandiri-gold"
  | "mandiri-navy"
  | "bni-classic"
  | "wondr-orange"
  | "bri-classic"
  | "bri-simpedes"
  | "bri-prioritas"
  | "bsi-emerald"
  | "jago-yellow"
  | "jago-syariah"
  | "seabank-orange"
  | "neobank-gold"
  | "krom-violet"
  | "ocbc-red"
  | "gopay-blue"
  | "dana-blue"
  | "ovo-purple"
  | "shopeepay-coral"
  | "cash-teal"
  | "cash-rupiah"
  | "minimal-obsidian"
  | "minimal-teal"
  | "minimal-titanium";

export interface CardDesignPreset {
  id: CardPatternType;
  label: string;
  brandGroup: string;
  accountTypes: ("BANK" | "EWALLET" | "CASH")[];
  keywords: string[];
  subtitle: string;
  logo?: string;
  isLight?: boolean;
  showChip?: boolean;
  network?: "VISA" | "VISA_SIGNATURE" | "MASTERCARD" | "GPN" | "BCA_CARD" | "EWALLET" | "CASH" | "NONE";
  baseBg: string;
}

export const CARD_DESIGNS: CardDesignPreset[] = [
  // === BCA ===
  {
    id: "bca-paspor-blue",
    label: "Paspor Blue Debit",
    brandGroup: "BCA",
    accountTypes: ["BANK"],
    keywords: ["bca", "mybca", "paspor", "blue"],
    subtitle: "Paspor blue debit",
    logo: "/banks/bca.png",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(125deg, #1368C4 0%, #2D8CE6 50%, #63BAF8 100%)",
  },
  {
    id: "bca-xpresi",
    label: "Xpresi · Travel",
    brandGroup: "BCA Xpresi",
    accountTypes: ["BANK"],
    keywords: ["bca", "xpresi", "tahapan", "travel"],
    subtitle: "Tahapan Xpresi BCA debit",
    logo: "/banks/bca.png",
    isLight: true,
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(145deg, #CDEFE1 0%, #BCE8D6 55%, #DDF5EB 100%)",
  },
  {
    id: "bca-xpresi-cat",
    label: "Xpresi · Cute Cat",
    brandGroup: "BCA Xpresi",
    accountTypes: ["BANK"],
    keywords: ["bca", "xpresi", "tahapan", "cat", "kucing"],
    subtitle: "Tahapan Xpresi BCA debit",
    logo: "/banks/bca.png",
    isLight: true,
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(145deg, #FFF3E0 0%, #FDE2BE 55%, #FFF6EA 100%)",
  },
  {
    id: "bca-xpresi-coffee",
    label: "Xpresi · Coffee Vibes",
    brandGroup: "BCA Xpresi",
    accountTypes: ["BANK"],
    keywords: ["bca", "xpresi", "tahapan", "coffee", "kopi"],
    subtitle: "Tahapan Xpresi BCA debit",
    logo: "/banks/bca.png",
    isLight: true,
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(145deg, #F6E6D2 0%, #E7C8A6 55%, #F4E2CC 100%)",
  },
  {
    id: "bca-xpresi-galaxy",
    label: "Xpresi · Space Galaxy",
    brandGroup: "BCA Xpresi",
    accountTypes: ["BANK"],
    keywords: ["bca", "xpresi", "tahapan", "galaxy", "space", "angkasa"],
    subtitle: "Tahapan Xpresi BCA debit",
    logo: "/banks/bca.png",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #131136 0%, #371E75 52%, #6D32A8 100%)",
  },
  {
    id: "bca-xpresi-sakura",
    label: "Xpresi · Sakura Breeze",
    brandGroup: "BCA Xpresi",
    accountTypes: ["BANK"],
    keywords: ["bca", "xpresi", "tahapan", "sakura", "pink", "jepang"],
    subtitle: "Tahapan Xpresi BCA debit",
    logo: "/banks/bca.png",
    isLight: true,
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(145deg, #FDE2EE 0%, #F7C1D9 52%, #FDECF4 100%)",
  },
  {
    id: "bca-xpresi-music",
    label: "Xpresi · Retro Music",
    brandGroup: "BCA Xpresi",
    accountTypes: ["BANK"],
    keywords: ["bca", "xpresi", "tahapan", "music", "musik", "retro"],
    subtitle: "Tahapan Xpresi BCA debit",
    logo: "/banks/bca.png",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #24165C 0%, #5B28A3 52%, #E24492 100%)",
  },
  {
    id: "bca-xpresi-beach",
    label: "Xpresi · Summer Beach",
    brandGroup: "BCA Xpresi",
    accountTypes: ["BANK"],
    keywords: ["bca", "xpresi", "tahapan", "beach", "pantai", "summer"],
    subtitle: "Tahapan Xpresi BCA debit",
    logo: "/banks/bca.png",
    isLight: true,
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(180deg, #8EE3FA 0%, #B8F0FC 56%, #FDE59B 100%)",
  },
  {
    id: "bca-xpresi-doodle",
    label: "Xpresi · Pop Doodle",
    brandGroup: "BCA Xpresi",
    accountTypes: ["BANK"],
    keywords: ["bca", "xpresi", "tahapan", "doodle", "pop"],
    subtitle: "Tahapan Xpresi BCA debit",
    logo: "/banks/bca.png",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #173BB5 0%, #2463EB 54%, #3898FF 100%)",
  },
  {
    id: "bca-black",
    label: "BCA Black",
    brandGroup: "BCA",
    accountTypes: ["BANK"],
    keywords: ["bca", "black", "signature"],
    subtitle: "BLACK",
    logo: "/banks/bca.png",
    showChip: true,
    network: "VISA_SIGNATURE",
    baseBg: "linear-gradient(135deg, #181C21 0%, #303740 48%, #101317 100%)",
  },
  {
    id: "bca-everyday",
    label: "BCA Everyday Card",
    brandGroup: "BCA",
    accountTypes: ["BANK"],
    keywords: ["bca", "everyday", "silver"],
    subtitle: "BCA Everyday Card",
    logo: "/banks/bca.png",
    isLight: true,
    showChip: true,
    network: "BCA_CARD",
    baseBg: "linear-gradient(135deg, #E3E7EB 0%, #C4CCD3 50%, #EEF0F2 100%)",
  },
  {
    id: "bca-gold",
    label: "Paspor Gold Debit",
    brandGroup: "BCA",
    accountTypes: ["BANK"],
    keywords: ["bca", "gold", "paspor"],
    subtitle: "Paspor gold debit",
    logo: "/banks/bca.png",
    isLight: true,
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #E8CA7E 0%, #C39535 52%, #F1DA9C 100%)",
  },
  {
    id: "bca-platinum",
    label: "Paspor Platinum Debit",
    brandGroup: "BCA",
    accountTypes: ["BANK"],
    keywords: ["bca", "platinum", "paspor"],
    subtitle: "Paspor platinum debit",
    logo: "/banks/bca.png",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #21262E 0%, #3E4754 52%, #191D24 100%)",
  },

  // === BLU ===
  {
    id: "blu-platinum",
    label: "blu Platinum Debit",
    brandGroup: "blu",
    accountTypes: ["BANK"],
    keywords: ["blu", "bcadigital", "blubybca"],
    subtitle: "blu platinum debit",
    logo: "/banks/blu.png",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(180deg, #101418 0%, #14191F 54%, #1EA5D8 100%)",
  },
  {
    id: "blu-cyan",
    label: "blu Classic Debit",
    brandGroup: "blu",
    accountTypes: ["BANK"],
    keywords: ["blu", "bcadigital"],
    subtitle: "blu by BCA Digital",
    logo: "/banks/blu.png",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #007485 0%, #00B5BF 55%, #44E2E2 100%)",
  },

  // === MANDIRI ===
  {
    id: "mandiri-silver",
    label: "Mandiri Debit Silver",
    brandGroup: "Mandiri",
    accountTypes: ["BANK"],
    keywords: ["mandiri", "livin", "silver"],
    subtitle: "mandiri debit",
    logo: "/banks/mandiri.png",
    showChip: true,
    network: "VISA",
    baseBg: "linear-gradient(180deg, #474E57 0%, #838D97 34%, #575F68 68%, #7B848E 100%)",
  },
  {
    id: "mandiri-gold",
    label: "Mandiri Debit Gold",
    brandGroup: "Mandiri",
    accountTypes: ["BANK"],
    keywords: ["mandiri", "livin", "gold"],
    subtitle: "mandiri debit gold",
    logo: "/banks/mandiri.png",
    isLight: true,
    showChip: true,
    network: "VISA",
    baseBg: "linear-gradient(135deg, #E2C783 0%, #C19843 52%, #DFBF75 100%)",
  },
  {
    id: "mandiri-navy",
    label: "Mandiri Livin' Navy",
    brandGroup: "Mandiri",
    accountTypes: ["BANK"],
    keywords: ["mandiri", "livin", "platinum"],
    subtitle: "mandiri debit platinum",
    logo: "/banks/mandiri.png",
    showChip: true,
    network: "VISA",
    baseBg: "linear-gradient(135deg, #001D40 0%, #003D79 55%, #0D5EA8 100%)",
  },

  // === BNI & WONDR ===
  {
    id: "bni-classic",
    label: "BNI Taplus Debit",
    brandGroup: "BNI",
    accountTypes: ["BANK"],
    keywords: ["bni", "taplus"],
    subtitle: "Taplus Debit",
    logo: "/banks/bni.png",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #004E59 0%, #066C78 62%, #005862 100%)",
  },
  {
    id: "wondr-orange",
    label: "wondr by BNI",
    brandGroup: "BNI",
    accountTypes: ["BANK"],
    keywords: ["wondr", "bni"],
    subtitle: "wondr by BNI",
    logo: "/banks/wondr.svg",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #0E3E43 0%, #106569 48%, #F47216 100%)",
  },

  // === BRI ===
  {
    id: "bri-classic",
    label: "BRI BritAma",
    brandGroup: "BRI",
    accountTypes: ["BANK"],
    keywords: ["bri", "brimo", "britama"],
    subtitle: "BritAma",
    logo: "/banks/bri.svg",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #002F61 0%, #00529C 52%, #1B80D8 100%)",
  },
  {
    id: "bri-simpedes",
    label: "BRI Simpedes",
    brandGroup: "BRI",
    accountTypes: ["BANK"],
    keywords: ["bri", "simpedes"],
    subtitle: "Simpedes",
    logo: "/banks/bri.svg",
    showChip: true,
    network: "GPN",
    baseBg: "linear-gradient(135deg, #004687 0%, #0D6CC2 56%, #F17022 100%)",
  },
  {
    id: "bri-prioritas",
    label: "BRI Prioritas",
    brandGroup: "BRI",
    accountTypes: ["BANK"],
    keywords: ["bri", "prioritas"],
    subtitle: "BRI Prioritas",
    logo: "/banks/bri.svg",
    showChip: true,
    network: "VISA",
    baseBg: "linear-gradient(135deg, #111418 0%, #242A32 55%, #3B3018 100%)",
  },

  // === BSI ===
  {
    id: "bsi-emerald",
    label: "BSI Debit Syariah",
    brandGroup: "BSI",
    accountTypes: ["BANK"],
    keywords: ["bsi", "syariah", "byond", "hasanah"],
    subtitle: "BSI Debit Syariah",
    logo: "/banks/bsi.png",
    showChip: true,
    network: "GPN",
    baseBg: "linear-gradient(135deg, #006763 0%, #009B95 56%, #1EB9AE 100%)",
  },

  // === BANK JAGO ===
  {
    id: "jago-yellow",
    label: "Bank Jago Yellow",
    brandGroup: "Jago",
    accountTypes: ["BANK"],
    keywords: ["jago", "bankjago", "kantong"],
    subtitle: "Bank Jago Debit",
    logo: "/banks/jago.png",
    isLight: true,
    showChip: true,
    network: "VISA",
    baseBg: "linear-gradient(135deg, #FCD235 0%, #F4B300 60%, #FDE063 100%)",
  },
  {
    id: "jago-syariah",
    label: "Jago Syariah",
    brandGroup: "Jago",
    accountTypes: ["BANK"],
    keywords: ["jago", "syariah"],
    subtitle: "Jago Syariah Debit",
    logo: "/banks/jago.png",
    showChip: true,
    network: "VISA",
    baseBg: "linear-gradient(135deg, #32134D 0%, #592282 58%, #A56A14 100%)",
  },

  // === SEABANK / NEOBANK / KROM / OCBC ===
  {
    id: "seabank-orange",
    label: "SeaBank Digital",
    brandGroup: "Digital Bank",
    accountTypes: ["BANK"],
    keywords: ["seabank", "sea"],
    subtitle: "SeaBank Indonesia",
    logo: "/banks/seabank.png",
    showChip: true,
    network: "GPN",
    baseBg: "linear-gradient(135deg, #C43D00 0%, #EE5A00 52%, #FF8A34 100%)",
  },
  {
    id: "neobank-gold",
    label: "Neobank BNC",
    brandGroup: "Digital Bank",
    accountTypes: ["BANK"],
    keywords: ["neobank", "neo", "bnc"],
    subtitle: "Bank Neo Commerce",
    logo: "/banks/neobank.png",
    showChip: true,
    network: "GPN",
    baseBg: "linear-gradient(135deg, #161512 0%, #2E2917 58%, #1F1C14 100%)",
  },
  {
    id: "krom-violet",
    label: "Krom Bank",
    brandGroup: "Digital Bank",
    accountTypes: ["BANK"],
    keywords: ["krom"],
    subtitle: "Krom Digital Bank",
    logo: "/banks/krom.png",
    showChip: true,
    network: "NONE",
    baseBg: "linear-gradient(135deg, #2D1075 0%, #5C2DD5 54%, #8E5BF7 100%)",
  },
  {
    id: "ocbc-red",
    label: "OCBC Nyala Debit",
    brandGroup: "Digital Bank",
    accountTypes: ["BANK"],
    keywords: ["ocbc", "nisp", "nyala"],
    subtitle: "OCBC Nyala Debit",
    logo: "/banks/ocbc.svg",
    showChip: true,
    network: "MASTERCARD",
    baseBg: "linear-gradient(135deg, #7A0C13 0%, #C4161E 54%, #E32B33 100%)",
  },

  // === E-WALLETS ===
  {
    id: "gopay-blue",
    label: "GoPay",
    brandGroup: "E-Wallet",
    accountTypes: ["EWALLET"],
    keywords: ["gopay", "gojek"],
    subtitle: "GoPay E-Wallet",
    logo: "/banks/gopay.png",
    showChip: false,
    network: "EWALLET",
    baseBg: "linear-gradient(135deg, #006687 0%, #009BC4 54%, #24CAEE 100%)",
  },
  {
    id: "dana-blue",
    label: "DANA",
    brandGroup: "E-Wallet",
    accountTypes: ["EWALLET"],
    keywords: ["dana"],
    subtitle: "DANA Dompet Digital",
    logo: "/banks/dana.png",
    showChip: false,
    network: "EWALLET",
    baseBg: "linear-gradient(135deg, #005CA8 0%, #118EEA 54%, #42B2FF 100%)",
  },
  {
    id: "ovo-purple",
    label: "OVO Cash",
    brandGroup: "E-Wallet",
    accountTypes: ["EWALLET"],
    keywords: ["ovo"],
    subtitle: "OVO Cash",
    logo: "/banks/ovo.svg",
    showChip: false,
    network: "EWALLET",
    baseBg: "linear-gradient(135deg, #27104E 0%, #4C2A86 55%, #7C4ECA 100%)",
  },
  {
    id: "shopeepay-coral",
    label: "ShopeePay",
    brandGroup: "E-Wallet",
    accountTypes: ["EWALLET"],
    keywords: ["shopeepay", "shopee", "spay"],
    subtitle: "ShopeePay",
    logo: "/banks/shopeepay.png",
    showChip: false,
    network: "EWALLET",
    baseBg: "linear-gradient(135deg, #B52810 0%, #EE4D2D 54%, #FF7854 100%)",
  },

  // === CASH ===
  {
    id: "cash-teal",
    label: "Dompet Tunai Teal",
    brandGroup: "Tunai",
    accountTypes: ["CASH"],
    keywords: ["cash", "tunai", "dompet", "kas"],
    subtitle: "Uang Tunai",
    logo: "/banks/cash.svg",
    showChip: false,
    network: "CASH",
    baseBg: "linear-gradient(135deg, #063F42 0%, #0B6A6D 54%, #179490 100%)",
  },
  {
    id: "cash-rupiah",
    label: "Kas Rupiah 100K",
    brandGroup: "Tunai",
    accountTypes: ["CASH"],
    keywords: ["cash", "tunai", "dompet", "kas", "rupiah"],
    subtitle: "Uang Tunai · IDR",
    logo: "/banks/cash.svg",
    showChip: false,
    network: "CASH",
    baseBg: "linear-gradient(135deg, #741827 0%, #AD2B3F 54%, #D14F60 100%)",
  },

  // === UNIVERSAL MINIMAL ===
  {
    id: "minimal-obsidian",
    label: "Obsidian Matte",
    brandGroup: "Minimal",
    accountTypes: ["BANK", "EWALLET", "CASH"],
    keywords: [],
    subtitle: "Matte Edition",
    showChip: true,
    network: "NONE",
    baseBg: "linear-gradient(145deg, #171A1F 0%, #232830 52%, #111318 100%)",
  },
  {
    id: "minimal-teal",
    label: "Deep Teal Matte",
    brandGroup: "Minimal",
    accountTypes: ["BANK", "EWALLET", "CASH"],
    keywords: [],
    subtitle: "FinTrack Edition",
    showChip: true,
    network: "NONE",
    baseBg: "linear-gradient(145deg, #083034 0%, #0D4B50 52%, #12696E 100%)",
  },
  {
    id: "minimal-titanium",
    label: "Titanium Silver",
    brandGroup: "Minimal",
    accountTypes: ["BANK", "EWALLET", "CASH"],
    keywords: [],
    subtitle: "Titanium Edition",
    isLight: true,
    showChip: true,
    network: "NONE",
    baseBg: "linear-gradient(145deg, #D9DFE5 0%, #BAC3CC 50%, #ECEFF2 100%)",
  },
];

const DESIGN_MAP = new Map<string, CardDesignPreset>(
  CARD_DESIGNS.map((d) => [d.id, d])
);

export function getCardDesignById(id?: string | null): CardDesignPreset | null {
  if (!id) return null;
  return DESIGN_MAP.get(id) ?? null;
}

export function getDefaultCardDesignId(name: string, type: string): CardPatternType {
  const compact = (name || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  if (compact.includes("xpresi")) return "bca-xpresi";
  if (compact.includes("bcablack")) return "bca-black";
  if (compact.includes("bcagold")) return "bca-gold";
  if (compact.includes("bcaplatinum")) return "bca-platinum";
  if (compact.includes("bcadigital") || compact.includes("blubybca") || /\bblu\b/i.test(name)) {
    return "blu-platinum";
  }
  if (compact.includes("bsi") || compact.includes("syariahindonesia") || compact.includes("byond")) {
    return "bsi-emerald";
  }
  if (compact.includes("jagosyariah")) return "jago-syariah";
  if (compact.includes("jago")) return "jago-yellow";
  if (compact.includes("neobank") || compact.includes("neocommerce") || compact.includes("bankneo")) {
    return "neobank-gold";
  }
  if (compact.includes("krom")) return "krom-violet";
  if (compact.includes("seabank") || compact.includes("banksea")) return "seabank-orange";
  if (compact.includes("ocbc") || compact.includes("nisp")) return "ocbc-red";
  if (compact.includes("wondr")) return "wondr-orange";
  if (compact.includes("mandiri") && compact.includes("gold")) return "mandiri-gold";
  if (compact.includes("mandiri") || compact.includes("livin")) return "mandiri-silver";
  if (compact.includes("bca")) return "bca-paspor-blue";
  if (compact.includes("bni")) return "bni-classic";
  if (compact.includes("simpedes")) return "bri-simpedes";
  if (compact.includes("bri") || compact.includes("brimo")) return "bri-classic";
  if (compact.includes("gopay") || compact.includes("gojek")) return "gopay-blue";
  if (compact.includes("dana")) return "dana-blue";
  if (compact.includes("ovo")) return "ovo-purple";
  if (compact.includes("shopee") || compact.includes("spay")) return "shopeepay-coral";

  if (type === "CASH") return "cash-teal";
  if (type === "EWALLET") return "minimal-teal";
  return "minimal-obsidian";
}

export function resolveCardDesign(
  name: string,
  type: string,
  cardDesign?: string | null
): CardDesignPreset {
  const custom = getCardDesignById(cardDesign);
  if (custom) return custom;
  const fallbackId = getDefaultCardDesignId(name, type);
  return DESIGN_MAP.get(fallbackId) || CARD_DESIGNS[CARD_DESIGNS.length - 1];
}

export function getMatchingCardDesigns(name: string, type: string): CardDesignPreset[] {
  const compact = (name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const matched = CARD_DESIGNS.filter((design) =>
    design.keywords.some((kw) => kw.length >= 3 && compact.includes(kw))
  );
  if (matched.length > 0) return matched;
  return CARD_DESIGNS.filter((d) =>
    d.accountTypes.includes((type as "BANK" | "EWALLET" | "CASH") || "BANK")
  ).slice(0, 6);
}
