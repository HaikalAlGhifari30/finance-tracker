export interface VoiceParseAccount {
  id: string;
  name: string;
  memberId?: string | null;
}

export interface VoiceParseCategory {
  id: string;
  name: string;
}

export interface VoiceParseMember {
  id: string;
  name: string;
}

export interface VoiceExpenseParseResult {
  transcript: string;
  amount: number | null;
  description: string;
  date: string;
  memberId: string;
  accountId: string;
  categoryId: string;
  missingFields: string[];
}

const WORD_NUMBERS: Record<string, number> = {
  nol: 0,
  satu: 1,
  se: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
};

const CATEGORY_SYNONYMS: Array<{ keywords: string[]; categoryTokens: string[] }> = [
  {
    keywords: ["makan", "minum", "kopi", "ngopi", "sarapan", "lunch", "dinner", "snack", "jajan", "bakso", "nasi", "mie", "ayam", "warteg", "resto", "cafe"],
    categoryTokens: ["makan", "minum", "kuliner", "konsumsi", "jajan", "food"],
  },
  {
    keywords: ["bensin", "pertalite", "pertamax", "solar", "parkir", "tol", "gojek", "grab", "ojek", "taksi", "kereta", "bus", "transjakarta", "mrt", "lrt"],
    categoryTokens: ["transport", "bensin", "kendaraan", "perjalanan"],
  },
  {
    keywords: ["kuota", "paket data", "pulsa", "internet", "wifi", "listrik", "token", "pln", "pdam", "air", "gas", "sewa", "kos"],
    categoryTokens: ["kuota", "tagihan", "internet", "listrik", "utilitas", "pulsa"],
  },
  {
    keywords: ["belanja", "indomaret", "alfamart", "supermarket", "minimarket", "sabun", "shampoo", "baju", "sepatu", "shopee", "tokopedia", "lazada"],
    categoryTokens: ["belanja", "kebutuhan", "rumah", "shopping", "bulanan"],
  },
  {
    keywords: ["obat", "dokter", "klinik", "rumah sakit", "apotek", "vitamin", "periksa"],
    categoryTokens: ["kesehatan", "medis", "obat", "dokter"],
  },
  {
    keywords: ["nonton", "bioskop", "game", "netflix", "spotify", "hiburan", "liburan", "wisata"],
    categoryTokens: ["hiburan", "entertainment", "rekreasi", "langganan"],
  },
];

function formatLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIndonesianWordAmount(text: string): { amount: number | null; matchedText: string | null } {
  const lower = text.toLowerCase();

  // Pattern 1: Numeric with optional separator & multiplier (e.g., "50rb", "50 ribu", "1,5 juta", "150.000", "25k")
  const numericRegex =
    /(?:rp\.?\s*)?(\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?)\s*(juta|jt|ribu|rb|ratus|k)?\b/gi;
  let bestNum: number | null = null;
  let bestMatch: string | null = null;

  for (const match of lower.matchAll(numericRegex)) {
    const rawNum = match[1];
    const unit = (match[2] || "").toLowerCase();

    let value: number;
    if (unit === "juta" || unit === "jt") {
      const normalized = rawNum.replace(/\./g, "").replace(",", ".");
      value = Math.round(parseFloat(normalized) * 1_000_000);
    } else if (unit === "ribu" || unit === "rb" || unit === "k") {
      const normalized = rawNum.replace(/\./g, "").replace(",", ".");
      value = Math.round(parseFloat(normalized) * 1_000);
    } else if (unit === "ratus") {
      const normalized = rawNum.replace(/\./g, "").replace(",", ".");
      value = Math.round(parseFloat(normalized) * 100);
    } else {
      // Plain digits like "50.000" or "50000" (ignore tiny standalone numbers like "1" or "2" unless >= 100)
      const digitsOnly = rawNum.replace(/[.,]/g, "");
      value = parseInt(digitsOnly, 10);
      if (value < 100) continue;
    }

    if (!Number.isNaN(value) && value > 0) {
      if (bestNum === null || value > bestNum) {
        bestNum = value;
        bestMatch = match[0];
      }
    }
  }

  if (bestNum !== null) {
    return { amount: bestNum, matchedText: bestMatch };
  }

  // Pattern 2: Special phrase "setengah juta" / "setengah miliar" / "sejuta" / "seribu"
  if (/\bsetengah\s+juta\b/.test(lower)) {
    return { amount: 500_000, matchedText: "setengah juta" };
  }

  // Pattern 3: Indonesian spoken number words (e.g., "lima puluh ribu", "seratus dua puluh lima ribu", "dua juta")
  const tokens = lower.split(/\s+/);
  const numberTokenSet = new Set([
    ...Object.keys(WORD_NUMBERS),
    "belas",
    "puluh",
    "ratus",
    "seratus",
    "seribu",
    "sejuta",
    "ribu",
    "juta",
    "setengah",
  ]);

  let i = 0;
  while (i < tokens.length) {
    if (!numberTokenSet.has(tokens[i])) {
      i++;
      continue;
    }
    const start = i;
    while (i < tokens.length && numberTokenSet.has(tokens[i])) {
      i++;
    }
    const phraseTokens = tokens.slice(start, i);
    const hasMultiplier = phraseTokens.some((t) =>
      ["ribu", "juta", "seribu", "sejuta", "ratus", "seratus", "puluh"].includes(t)
    );
    if (!hasMultiplier) continue;

    let total = 0;
    let current = 0;
    for (const tok of phraseTokens) {
      if (tok === "seratus") {
        current += 100;
      } else if (tok === "seribu") {
        current = current === 0 ? 1 : current;
        total += current * 1_000;
        current = 0;
      } else if (tok === "sejuta") {
        total += 1_000_000;
        current = 0;
      } else if (tok === "belas") {
        current += 10;
      } else if (tok === "puluh") {
        const hundreds = Math.floor(current / 100) * 100;
        const remainder = current % 100;
        current = hundreds + (remainder === 0 ? 1 : remainder) * 10;
      } else if (tok === "ratus") {
        current = (current === 0 ? 1 : current) * 100;
      } else if (tok === "ribu") {
        total += (current === 0 ? 1 : current) * 1_000;
        current = 0;
      } else if (tok === "juta") {
        total += (current === 0 ? 1 : current) * 1_000_000;
        current = 0;
      } else if (tok === "setengah") {
        current += 0.5;
      } else if (tok in WORD_NUMBERS) {
        current += WORD_NUMBERS[tok];
      }
    }
    total += current;
    if (total >= 100) {
      return { amount: Math.round(total), matchedText: phraseTokens.join(" ") };
    }
  }

  return { amount: null, matchedText: null };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseIndonesianVoiceExpense(
  transcript: string,
  options: {
    accounts: VoiceParseAccount[];
    categories: VoiceParseCategory[];
    members: VoiceParseMember[];
  }
): VoiceExpenseParseResult {
  const cleaned = transcript.trim();
  const lower = cleaned.toLowerCase();

  // 1. Date detection
  const now = new Date();
  let detectedDate = formatLocalYmd(now);
  if (/\bkemarin\b/.test(lower)) {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    detectedDate = formatLocalYmd(d);
  } else if (/\blusa\b/.test(lower)) {
    const d = new Date(now);
    d.setDate(d.getDate() + 2);
    detectedDate = formatLocalYmd(d);
  }

  // 2. Amount detection
  const { amount, matchedText: amountMatchedText } = parseIndonesianWordAmount(cleaned);

  // 3. Member detection
  let matchedMemberId = "";
  let matchedMemberName = "";
  for (const m of options.members) {
    const mName = m.name.trim().toLowerCase();
    if (!mName) continue;
    const regex = new RegExp(`\\b${escapeRegExp(mName)}\\b`, "i");
    if (regex.test(lower)) {
      matchedMemberId = m.id;
      matchedMemberName = m.name;
      break;
    }
  }

  // 4. Account detection (prioritize accounts belonging to matchedMemberId if member was detected)
  let matchedAccountId = "";
  let matchedAccountToken = "";
  const candidateAccounts = matchedMemberId
    ? options.accounts.filter((a) => a.memberId === matchedMemberId)
    : options.accounts;

  const findAccountMatch = (pool: VoiceParseAccount[]) => {
    for (const acc of pool) {
      const fullLower = acc.name.trim().toLowerCase();
      if (fullLower && lower.includes(fullLower)) {
        return { id: acc.id, token: acc.name, memberId: acc.memberId };
      }
      // Also match distinctive tokens like "bca", "mandiri", "bni", "bri", "jago", "seabank", "ovo", "gopay", "dana", "tunai"
      const parts = fullLower
        .split(/\s+/)
        .filter((p) => p.length >= 3 && !["bank", "rekening", "dompet", "akun"].includes(p));
      for (const part of parts) {
        const rx = new RegExp(`\\b${escapeRegExp(part)}\\b`, "i");
        if (rx.test(lower)) {
          return { id: acc.id, token: part, memberId: acc.memberId };
        }
      }
    }
    return null;
  };

  if (/\btabungan\b/i.test(lower)) {
    matchedAccountId = "SAVINGS";
    matchedAccountToken = "tabungan";
  } else {
    const accHit = findAccountMatch(candidateAccounts) || findAccountMatch(options.accounts);
    if (accHit) {
      matchedAccountId = accHit.id;
      matchedAccountToken = accHit.token;
      // If user named a unique account (e.g., "BCA Bokal") without explicitly saying member name,
      // only auto-fill memberId if there's a single account match across all members
      if (!matchedMemberId && accHit.memberId) {
        const sameNameCount = options.accounts.filter((a) =>
          a.name.toLowerCase().includes(accHit.token.toLowerCase())
        ).length;
        if (sameNameCount === 1) {
          matchedMemberId = accHit.memberId;
        }
      }
    } else if (/\bcash\b|\btunai\b/i.test(lower)) {
      const cashPool = candidateAccounts.length > 0 ? candidateAccounts : options.accounts;
      const cashAcc = cashPool.find((a) =>
        /tunai|cash|dompet/i.test(a.name)
      );
      if (cashAcc) {
        matchedAccountId = cashAcc.id;
        matchedAccountToken = "tunai";
      }
    }
  }

  // 5. Category detection (direct match first, then synonym match)
  let matchedCategoryId = "";
  for (const cat of options.categories) {
    const catLower = cat.name.trim().toLowerCase();
    if (!catLower) continue;
    if (lower.includes(catLower)) {
      matchedCategoryId = cat.id;
      break;
    }
  }

  if (!matchedCategoryId) {
    for (const group of CATEGORY_SYNONYMS) {
      const hitKeyword = group.keywords.some((kw) =>
        new RegExp(`\\b${escapeRegExp(kw)}\\b`, "i").test(lower)
      );
      if (!hitKeyword) continue;

      const matchedCat = options.categories.find((cat) => {
        const catLower = cat.name.toLowerCase();
        return group.categoryTokens.some((tok) => catLower.includes(tok));
      });
      if (matchedCat) {
        matchedCategoryId = matchedCat.id;
        break;
      }
    }
  }

  // 6. Build clean description by stripping matched amount, connector prepositions, account/member tokens, and date words
  let desc = cleaned;
  if (amountMatchedText) {
    desc = desc.replace(new RegExp(escapeRegExp(amountMatchedText), "i"), " ");
  }
  if (matchedAccountToken) {
    desc = desc.replace(
      new RegExp(`\\b(?:pakai|dari|lewat|via|menggunakan)?\\s*(?:bank|rekening)?\\s*${escapeRegExp(matchedAccountToken)}\\b`, "gi"),
      " "
    );
  }
  if (matchedMemberName) {
    desc = desc.replace(
      new RegExp(`\\b(?:untuk|buat|sama|milik|punya|oleh)?\\s*${escapeRegExp(matchedMemberName)}\\b`, "gi"),
      " "
    );
  }
  desc = desc
    .replace(/\b(hari ini|kemarin|lusa|tadi|sebesar|senilai|rupiah|rp)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (desc.length > 0) {
    desc = desc.charAt(0).toUpperCase() + desc.slice(1);
  } else {
    desc = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  // 7. Missing fields list (honest reporting for fields not detected from voice)
  const missingFields: string[] = [];
  if (!amount || amount <= 0) missingFields.push("Nominal");
  if (!matchedCategoryId) missingFields.push("Kategori");
  if (!matchedMemberId) missingFields.push("Anggota");
  if (!matchedAccountId) missingFields.push("Rekening");

  return {
    transcript: cleaned,
    amount,
    description: desc,
    date: detectedDate,
    memberId: matchedMemberId,
    accountId: matchedAccountId,
    categoryId: matchedCategoryId,
    missingFields,
  };
}
