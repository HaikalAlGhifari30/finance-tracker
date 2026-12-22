"use client";

import { Copy, Check, Eye, EyeOff, Wifi, Banknote, Smartphone } from "lucide-react";
import { getAccountBrand } from "@/lib/constants";
import { resolveCardDesign, type CardDesignPreset } from "@/lib/card-designs";

interface BankCardVisualProps {
  name: string;
  type: string;
  balance: number;
  accountNumber?: string | null;
  memberName?: string | null;
  cardDesign?: string | null;
  presetOverride?: CardDesignPreset;
  mode?: "hero" | "preview";
  showBalance?: boolean;
  onToggleBalance?: () => void;
  onCopyNumber?: () => void;
  copiedNumber?: boolean;
  onEditNumber?: () => void;
  className?: string;
}

function formatCardNumber(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{6,}$/.test(trimmed)) {
    return trimmed.replace(/(\d{4})(?=\d)/g, "$1 ");
  }
  return trimmed;
}

function EmvChip({ gold = false, compact = false }: { gold?: boolean; compact?: boolean }) {
  return (
    <div
      className={`${
        compact ? "w-7 h-5 rounded-[4px]" : "w-10 h-7 sm:w-11 sm:h-8 rounded-[6px]"
      } relative overflow-hidden border shadow-inner shrink-0 ${
        gold
          ? "bg-gradient-to-br from-[#F9E7A8] via-[#DDB454] to-[#B48426] border-[#FFF3C4]/65"
          : "bg-gradient-to-br from-[#F4F6F8] via-[#CFD5DC] to-[#98A2AC] border-white/65"
      }`}
    >
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-black/25" />
      <div className="absolute inset-y-0 left-[32%] w-px bg-black/25" />
      <div className="absolute inset-y-0 right-[32%] w-px bg-black/25" />
      <div className="absolute inset-[22%] rounded-[2px] border border-black/20" />
    </div>
  );
}

function NetworkMark({
  network,
  isLight,
  compact = false,
}: {
  network?: CardDesignPreset["network"];
  isLight?: boolean;
  compact?: boolean;
}) {
  if (!network || network === "NONE") return null;

  if (network === "MASTERCARD") {
    return (
      <div className="flex items-center">
        <span
          className={`${
            compact ? "w-4 h-4" : "w-6 h-6 sm:w-7 sm:h-7"
          } rounded-full bg-[#EB001B]/95 inline-block`}
        />
        <span
          className={`${
            compact ? "w-4 h-4 -ml-1.5" : "w-6 h-6 sm:w-7 sm:h-7 -ml-2.5"
          } rounded-full bg-[#F79E1B]/92 inline-block`}
        />
      </div>
    );
  }

  if (network === "VISA" || network === "VISA_SIGNATURE") {
    return (
      <div className="flex flex-col items-end leading-none select-none">
        <span
          className={`font-black italic tracking-tighter ${
            compact ? "text-xs" : "text-lg sm:text-xl"
          } ${isLight ? "text-[#142952]" : "text-white/95"}`}
        >
          VISA
        </span>
        {network === "VISA_SIGNATURE" && !compact && (
          <span className="text-[8px] font-semibold italic tracking-wider text-white/75 -mt-0.5">
            Signature
          </span>
        )}
      </div>
    );
  }

  if (network === "BCA_CARD") {
    return (
      <div
        className={`rounded-[5px] bg-[#0066AE] text-white font-black leading-none flex flex-col items-center justify-center shadow-2xs select-none ${
          compact ? "px-1.5 py-0.5 text-[6px]" : "px-2 py-1 text-[8px]"
        }`}
      >
        <span className="tracking-tight">BCA</span>
        <span className="text-[0.72em] font-bold opacity-90">Card</span>
      </div>
    );
  }

  if (network === "GPN") {
    return (
      <span
        className={`font-black tracking-wider leading-none px-1.5 py-0.5 rounded border select-none ${
          compact ? "text-[7px]" : "text-[10px]"
        } ${
          isLight
            ? "border-[#004A8F]/45 text-[#004A8F] bg-white/70"
            : "border-white/40 text-white bg-white/12"
        }`}
      >
        GPN
      </span>
    );
  }

  if (network === "EWALLET") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-extrabold uppercase tracking-wider ${
          compact ? "text-[7px]" : "text-[9px]"
        } ${
          isLight
            ? "border-black/15 bg-black/5 text-slate-800"
            : "border-white/25 bg-white/12 text-white/90"
        }`}
      >
        <Smartphone className={compact ? "w-2.5 h-2.5" : "w-3 h-3"} />
        E-Wallet
      </span>
    );
  }

  if (network === "CASH") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-extrabold uppercase tracking-wider ${
          compact ? "text-[7px]" : "text-[9px]"
        } border-white/25 bg-white/12 text-[#CCF669]`}
      >
        <Banknote className={compact ? "w-2.5 h-2.5" : "w-3 h-3"} />
        Tunai
      </span>
    );
  }

  return null;
}

/** Authentic physical Indonesian bank & e-wallet card artwork layers */
function CardArtworkLayer({ design }: { design: CardDesignPreset }) {
  switch (design.id) {
    case "blu-platinum":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <rect width="360" height="226" fill="#101418" />
          {/* Glossy layered cyan waves matching real blu platinum debit */}
          <path
            d="M-10,136 C42,96 84,104 114,132 C142,108 196,136 254,128 C306,120 338,108 372,96 L372,235 L-10,235 Z"
            fill="#6BE0FC"
          />
          <path
            d="M-10,150 C52,116 98,150 144,145 C198,138 258,122 372,114 L372,235 L-10,235 Z"
            fill="#2EB8E8"
          />
          <path
            d="M-10,174 C76,144 148,180 228,162 C288,148 332,146 372,150 L372,235 L-10,235 Z"
            fill="#1692C8"
            opacity="0.92"
          />
        </svg>
      );

    case "bca-paspor-blue":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Floating translucent 3D rounded squares & orbs like real Paspor Blue Debit */}
          <rect x="96" y="42" width="66" height="66" rx="18" fill="#FFFFFF" opacity="0.16" transform="rotate(14 129 75)" />
          <rect x="150" y="64" width="54" height="54" rx="16" fill="#0A4596" opacity="0.22" transform="rotate(-10 177 91)" />
          <rect x="44" y="102" width="48" height="48" rx="14" fill="#FFFFFF" opacity="0.13" transform="rotate(-16 68 126)" />
          <circle cx="290" cy="48" r="95" fill="#FFFFFF" opacity="0.1" />
          <path
            d="M-10,152 Q118,86 244,148 T374,112 L374,230 L-10,230 Z"
            fill="#0A4694"
            opacity="0.22"
          />
          {/* Subtle Paspor watermark typography like the real card */}
          <text
            x="22"
            y="108"
            fill="#FFFFFF"
            opacity="0.24"
            fontSize="24"
            fontWeight="800"
            fontStyle="italic"
            fontFamily="system-ui, sans-serif"
          >
            Paspor blue
          </text>
        </svg>
      );

    case "bca-xpresi":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Pastel mint sky & rolling hills like real Tahapan Xpresi travel edition */}
          <path d="M0,158 Q95,134 188,156 T360,144 L360,226 L0,226 Z" fill="#A2DEC4" opacity="0.72" />
          <path d="M0,186 Q115,168 235,190 T360,174 L360,226 L0,226 Z" fill="#85D2B2" opacity="0.58" />
          {/* Playful airplane */}
          <g transform="translate(142, 78) rotate(-14)">
            <ellipse cx="26" cy="10" rx="23" ry="5.5" fill="#FFFFFF" stroke="#1E3A5F" strokeWidth="1.5" />
            <polygon points="18,8 30,-7 37,-4 28,8" fill="#7CC4F8" stroke="#1E3A5F" strokeWidth="1.3" />
            <polygon points="18,12 28,25 35,22 26,12" fill="#7CC4F8" stroke="#1E3A5F" strokeWidth="1.3" />
            <polygon points="5,8 1,1 9,2 11,8" fill="#F97316" stroke="#1E3A5F" strokeWidth="1.2" />
          </g>
          {/* Red camping tent */}
          <g transform="translate(52, 114)">
            <polygon points="18,0 0,28 36,28" fill="#E6533C" stroke="#1E3A5F" strokeWidth="1.4" />
            <polygon points="18,0 11,28 24,28" fill="#C43B27" />
          </g>
          {/* Yellow sun hat */}
          <g transform="translate(226, 118)">
            <ellipse cx="16" cy="14" rx="16" ry="5" fill="#FACC15" stroke="#1E3A5F" strokeWidth="1.3" />
            <path d="M7,13 C7,4 25,4 25,13 Z" fill="#FDE047" stroke="#1E3A5F" strokeWidth="1.3" />
          </g>
          {/* Mini olive camper van on right */}
          <g transform="translate(284, 108)">
            <rect x="0" y="6" width="46" height="22" rx="6" fill="#9BBF3B" stroke="#1E3A5F" strokeWidth="1.4" />
            <rect x="6" y="10" width="14" height="8" rx="2" fill="#E0F2FE" stroke="#1E3A5F" strokeWidth="1.1" />
            <rect x="24" y="10" width="14" height="8" rx="2" fill="#E0F2FE" stroke="#1E3A5F" strokeWidth="1.1" />
            <circle cx="11" cy="29" r="4.5" fill="#1E293B" />
            <circle cx="35" cy="29" r="4.5" fill="#1E293B" />
          </g>
          {/* Soft clouds */}
          <circle cx="298" cy="76" r="13" fill="#FFFFFF" opacity="0.72" />
          <circle cx="312" cy="78" r="10" fill="#FFFFFF" opacity="0.72" />
        </svg>
      );

    case "bca-xpresi-cat":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Soft cream circles & paw prints */}
          <circle cx="268" cy="128" r="68" fill="#FFFFFF" opacity="0.55" />
          <circle cx="72" cy="176" r="56" fill="#FDBA74" opacity="0.22" />
          {/* Cute peeking orange tabby cat */}
          <g transform="translate(212, 74)">
            {/* Ears */}
            <polygon points="14,34 22,6 42,24" fill="#F59E42" stroke="#5B3418" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="88,34 80,6 60,24" fill="#F59E42" stroke="#5B3418" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="20,28 24,13 35,24" fill="#FBCFE8" />
            <polygon points="82,28 78,13 67,24" fill="#FBCFE8" />
            {/* Head */}
            <ellipse cx="51" cy="52" rx="40" ry="34" fill="#F7A84F" stroke="#5B3418" strokeWidth="1.8" />
            {/* Forehead tabby stripes */}
            <path d="M44,21 L44,30 M51,19 L51,32 M58,21 L58,30" stroke="#C26A1B" strokeWidth="2.4" strokeLinecap="round" />
            {/* Cheeks & muzzle */}
            <ellipse cx="32" cy="58" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.65" />
            <ellipse cx="70" cy="58" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.65" />
            <ellipse cx="51" cy="60" rx="14" ry="10" fill="#FFF7ED" />
            {/* Eyes */}
            <circle cx="37" cy="49" r="4" fill="#3B210E" />
            <circle cx="65" cy="49" r="4" fill="#3B210E" />
            <circle cx="38.5" cy="47.5" r="1.3" fill="#FFFFFF" />
            <circle cx="66.5" cy="47.5" r="1.3" fill="#FFFFFF" />
            {/* Nose & smile */}
            <polygon points="48,55 54,55 51,59" fill="#E11D48" />
            <path d="M45,62 Q48,66 51,62 Q54,66 57,62" fill="none" stroke="#5B3418" strokeWidth="1.6" strokeLinecap="round" />
            {/* Whiskers */}
            <path d="M12,52 L24,54 M11,59 L24,58 M78,54 L90,52 M78,58 L91,59" stroke="#5B3418" strokeWidth="1.3" strokeLinecap="round" />
          </g>
          {/* Cute yarn ball */}
          <g transform="translate(132, 134)">
            <circle cx="16" cy="16" r="14" fill="#F472B6" stroke="#831843" strokeWidth="1.4" />
            <path d="M6,10 Q16,18 26,8 M4,18 Q16,24 28,16 M8,26 Q18,22 24,27" fill="none" stroke="#FBCFE8" strokeWidth="1.4" />
            <path d="M28,22 Q42,28 52,18" fill="none" stroke="#F472B6" strokeWidth="2" strokeLinecap="round" />
          </g>
          {/* Floating paw prints */}
          <g fill="#D97706" opacity="0.28">
            <circle cx="176" cy="78" r="5" />
            <circle cx="169" cy="70" r="2.2" />
            <circle cx="175" cy="67" r="2.2" />
            <circle cx="182" cy="69" r="2.2" />
            <circle cx="88" cy="126" r="4.5" />
            <circle cx="82" cy="119" r="2" />
            <circle cx="88" cy="116" r="2" />
            <circle cx="94" cy="118" r="2" />
          </g>
        </svg>
      );

    case "bca-xpresi-coffee":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <circle cx="272" cy="122" r="72" fill="#FFFFFF" opacity="0.45" />
          <path d="M0,174 Q110,148 220,172 T360,158 L360,226 L0,226 Z" fill="#C49A6C" opacity="0.28" />
          {/* Cute Iced Latte Cup */}
          <g transform="translate(232, 68)">
            <line x1="34" y1="0" x2="26" y2="28" stroke="#0F766E" strokeWidth="4" strokeLinecap="round" />
            <path d="M12,28 C12,16 46,16 46,28 Z" fill="#FFFFFF" opacity="0.85" stroke="#6B4423" strokeWidth="1.5" />
            <polygon points="10,28 48,28 43,88 15,88" fill="#B87A4B" stroke="#6B4423" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="13,54 45,54 43,88 15,88" fill="#7C4A26" opacity="0.8" />
            <rect x="13" y="42" width="32" height="16" rx="3" fill="#FFF7ED" stroke="#6B4423" strokeWidth="1.2" />
            <circle cx="29" cy="50" r="4.5" fill="#B87A4B" />
          </g>
          {/* Croissant */}
          <g transform="translate(138, 126) rotate(-10)">
            <path d="M4,22 C8,6 34,2 48,14 C56,22 50,32 42,28 C32,22 20,24 12,30 C6,32 2,28 4,22 Z" fill="#DDA15E" stroke="#6B4423" strokeWidth="1.5" />
            <path d="M18,12 Q22,20 18,26 M30,10 Q32,18 28,24" fill="none" stroke="#8C5319" strokeWidth="1.3" />
          </g>
          {/* Coffee beans */}
          <g fill="#6B4423" opacity="0.32">
            <ellipse cx="182" cy="84" rx="7" ry="4.5" transform="rotate(-28 182 84)" />
            <ellipse cx="198" cy="96" rx="6" ry="4" transform="rotate(20 198 96)" />
            <ellipse cx="96" cy="128" rx="6.5" ry="4" transform="rotate(-18 96 128)" />
          </g>
        </svg>
      );

    case "bca-xpresi-galaxy":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Nebula glow */}
          <circle cx="278" cy="108" r="82" fill="#EC4899" opacity="0.22" />
          <circle cx="110" cy="164" r="76" fill="#38BDF8" opacity="0.18" />
          {/* Ringed Saturn planet */}
          <g transform="translate(244, 96)">
            <ellipse cx="26" cy="26" rx="46" ry="12" fill="none" stroke="#FDE047" strokeWidth="3.5" opacity="0.75" transform="rotate(-18 26 26)" />
            <circle cx="26" cy="26" r="24" fill="#F472B6" />
            <path d="M5,20 Q26,28 47,16 M6,32 Q26,40 46,28" fill="none" stroke="#C084FC" strokeWidth="3" opacity="0.7" />
            <path d="M-16,38 Q26,46 68,14" fill="none" stroke="#FDE047" strokeWidth="3.2" opacity="0.85" />
          </g>
          {/* Cute Rocket */}
          <g transform="translate(148, 86) rotate(32)">
            <path d="M12,0 C20,10 22,24 18,36 L6,36 C2,24 4,10 12,0 Z" fill="#F8FAFC" />
            <path d="M12,0 C16,6 18,12 18,16 L6,16 C6,12 8,6 12,0 Z" fill="#F43F5E" />
            <circle cx="12" cy="22" r="4" fill="#38BDF8" />
            <polygon points="6,28 0,38 6,36" fill="#F97316" />
            <polygon points="18,28 24,38 18,36" fill="#F97316" />
            <polygon points="9,36 12,48 15,36" fill="#FACC15" />
          </g>
          {/* Twinkling stars */}
          <g fill="#FFFFFF">
            <circle cx="64" cy="94" r="1.8" opacity="0.85" />
            <circle cx="112" cy="72" r="2.2" opacity="0.9" />
            <circle cx="196" cy="64" r="1.6" opacity="0.75" />
            <circle cx="216" cy="148" r="2" opacity="0.8" />
            <circle cx="318" cy="66" r="1.8" opacity="0.85" />
            <circle cx="84" cy="144" r="1.4" opacity="0.65" />
            <path d="M190,118 L192,124 L198,126 L192,128 L190,134 L188,128 L182,126 L188,124 Z" fill="#FDE047" opacity="0.9" />
          </g>
        </svg>
      );

    case "bca-xpresi-sakura":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Soft pink sun & Mount Fuji silhouette */}
          <circle cx="272" cy="84" r="34" fill="#FFFFFF" opacity="0.65" />
          <path d="M168,226 L248,118 L272,118 L352,226 Z" fill="#C084FC" opacity="0.34" />
          <path d="M236,134 L248,118 L272,118 L284,134 L273,130 L265,137 L256,129 L246,136 Z" fill="#FFFFFF" opacity="0.85" />
          {/* Sakura branch from top-right */}
          <path d="M360,54 Q296,82 232,74 Q198,70 168,86" fill="none" stroke="#9D4E6E" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
          {/* Sakura blossoms & floating petals */}
          <g fill="#F472B6" opacity="0.82">
            <circle cx="232" cy="74" r="6" />
            <circle cx="224" cy="69" r="5" />
            <circle cx="239" cy="69" r="5" />
            <circle cx="227" cy="81" r="5" />
            <circle cx="237" cy="81" r="5" />
            <circle cx="232" cy="75" r="3" fill="#FEF08A" />
          </g>
          <g fill="#F472B6" opacity="0.7">
            <circle cx="176" cy="88" r="4.5" />
            <circle cx="170" cy="84" r="4" />
            <circle cx="182" cy="84" r="4" />
            <circle cx="173" cy="94" r="4" />
            <circle cx="179" cy="94" r="4" />
            <circle cx="176" cy="89" r="2.2" fill="#FEF08A" />
          </g>
          <g fill="#EC4899" opacity="0.45">
            <ellipse cx="120" cy="116" rx="6" ry="3.2" transform="rotate(-24 120 116)" />
            <ellipse cx="152" cy="144" rx="5" ry="2.8" transform="rotate(28 152 144)" />
            <ellipse cx="206" cy="134" rx="5.5" ry="3" transform="rotate(-14 206 134)" />
            <ellipse cx="304" cy="118" rx="5" ry="2.8" transform="rotate(35 304 118)" />
          </g>
        </svg>
      );

    case "bca-xpresi-music":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Vinyl record & retro cassette */}
          <circle cx="292" cy="126" r="66" fill="#0F172A" opacity="0.72" />
          <circle cx="292" cy="126" r="52" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.16" />
          <circle cx="292" cy="126" r="38" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.16" />
          <circle cx="292" cy="126" r="22" fill="#F472B6" />
          <circle cx="292" cy="126" r="5" fill="#1E1B4B" />
          {/* Retro cassette tape */}
          <g transform="translate(136, 94) rotate(-9)">
            <rect x="0" y="0" width="84" height="52" rx="8" fill="#FDE047" stroke="#1E1B4B" strokeWidth="1.8" />
            <rect x="8" y="8" width="68" height="24" rx="4" fill="#1E1B4B" />
            <circle cx="26" cy="20" r="6.5" fill="#FFFFFF" />
            <circle cx="58" cy="20" r="6.5" fill="#FFFFFF" />
            <circle cx="26" cy="20" r="2.5" fill="#1E1B4B" />
            <circle cx="58" cy="20" r="2.5" fill="#1E1B4B" />
            <polygon points="18,52 24,40 60,40 66,52" fill="#F472B6" />
          </g>
          {/* Equalizer bars */}
          <g fill="#38BDF8" opacity="0.6">
            <rect x="64" y="140" width="6" height="22" rx="3" />
            <rect x="74" y="128" width="6" height="34" rx="3" />
            <rect x="84" y="136" width="6" height="26" rx="3" />
            <rect x="94" y="120" width="6" height="42" rx="3" />
            <rect x="104" y="132" width="6" height="30" rx="3" />
          </g>
        </svg>
      );

    case "bca-xpresi-beach":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Bright tropical sun */}
          <circle cx="276" cy="76" r="28" fill="#FDE047" opacity="0.92" />
          <circle cx="276" cy="76" r="40" fill="#FDE047" opacity="0.28" />
          {/* Ocean wave & sandy beach */}
          <path d="M0,136 Q92,116 184,136 T360,126 L360,226 L0,226 Z" fill="#0EA5E9" opacity="0.52" />
          <path d="M0,152 Q100,138 200,154 T360,146 L360,226 L0,226 Z" fill="#FDE68A" opacity="0.92" />
          {/* Palm tree silhouette */}
          <g transform="translate(274, 86)">
            <path d="M22,92 Q18,48 30,14" fill="none" stroke="#92400E" strokeWidth="6" strokeLinecap="round" />
            <path d="M30,16 Q8,4 -6,20 Q12,18 30,16 Z" fill="#15803D" />
            <path d="M30,16 Q16,-8 4,-2 Q18,8 30,16 Z" fill="#16A34A" />
            <path d="M30,16 Q50,-4 66,8 Q46,12 30,16 Z" fill="#15803D" />
            <path d="M30,16 Q54,12 64,28 Q46,20 30,16 Z" fill="#16A34A" />
          </g>
          {/* Surfboard */}
          <g transform="translate(154, 118) rotate(18)">
            <ellipse cx="10" cy="28" rx="9" ry="26" fill="#FB7185" stroke="#881337" strokeWidth="1.4" />
            <line x1="10" y1="3" x2="10" y2="53" stroke="#FFFFFF" strokeWidth="2.5" />
          </g>
        </svg>
      );

    case "bca-xpresi-doodle":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Bold Memphis pop-art shapes */}
          <circle cx="294" cy="96" r="56" fill="#FACC15" opacity="0.28" />
          <circle cx="88" cy="170" r="52" fill="#F472B6" opacity="0.28" />
          {/* Squiggly wave */}
          <path d="M126,96 Q138,82 150,96 T174,96 T198,96" fill="none" stroke="#FDE047" strokeWidth="4.5" strokeLinecap="round" />
          {/* Smiley badge */}
          <g transform="translate(234, 86)">
            <circle cx="26" cy="26" r="24" fill="#FACC15" stroke="#0F172A" strokeWidth="2" />
            <circle cx="18" cy="21" r="2.8" fill="#0F172A" />
            <circle cx="34" cy="21" r="2.8" fill="#0F172A" />
            <path d="M16,31 Q26,40 36,31" fill="none" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          {/* Lightning bolt */}
          <polygon points="186,118 172,140 184,140 176,160 198,134 186,134" fill="#FB7185" stroke="#FFFFFF" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Geometric confetti */}
          <polygon points="94,116 106,122 98,134" fill="#34D399" />
          <rect x="298" y="138" width="14" height="14" rx="3" fill="#38BDF8" transform="rotate(24 305 145)" />
          <circle cx="212" cy="74" r="6" fill="none" stroke="#FFFFFF" strokeWidth="2.5" opacity="0.8" />
        </svg>
      );

    case "bca-black":
    case "bca-everyday": {
      const isDark = design.id === "bca-black";
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`bca-petal-${design.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isDark ? "#7A8694" : "#FFFFFF"} stopOpacity={isDark ? "0.55" : "0.75"} />
              <stop offset="45%" stopColor={isDark ? "#232A33" : "#B0B8C2"} stopOpacity="0.45" />
              <stop offset="100%" stopColor={isDark ? "#66707D" : "#F1F3F6"} stopOpacity={isDark ? "0.5" : "0.7"} />
            </linearGradient>
            <pattern id={`brushed-${design.id}`} width="12" height="3" patternUnits="userSpaceOnUse">
              <line x1="0" y1="1" x2="12" y2="1" stroke="#FFFFFF" strokeOpacity={isDark ? "0.05" : "0.18"} strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="360" height="226" fill={`url(#brushed-${design.id})`} />
          {/* Iconic sculpted BCA double-lobe brushed metallic petal silhouette (matches BCA Black & Everyday!) */}
          <path
            d="M155,-12 C188,36 168,78 134,110 C102,140 94,185 112,234 L208,234 C232,188 228,150 200,130 C236,108 242,66 206,36 C192,24 188,4 196,-12 Z"
            fill={`url(#bca-petal-${design.id})`}
          />
          <path
            d="M155,-12 C188,36 168,78 134,110 C102,140 94,185 112,234"
            fill="none"
            stroke={isDark ? "#A9B4C2" : "#6D7682"}
            strokeWidth="1.6"
            opacity="0.65"
          />
          <path
            d="M134,110 C172,96 208,108 214,136 C219,162 192,188 158,234"
            fill="none"
            stroke={isDark ? "#C6D0DC" : "#7B8591"}
            strokeWidth="1.3"
            opacity="0.55"
          />
        </svg>
      );
    }

    case "bca-gold":
    case "bca-platinum": {
      const isGold = design.id === "bca-gold";
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <path
            d="M-10,150 Q120,76 250,144 T374,104 L374,230 L-10,230 Z"
            fill={isGold ? "#8C6314" : "#FFFFFF"}
            opacity={isGold ? "0.18" : "0.08"}
          />
          <circle cx="290" cy="45" r="95" fill="#FFFFFF" opacity={isGold ? "0.2" : "0.07"} />
          <text
            x="22"
            y="108"
            fill={isGold ? "#6A470A" : "#FFFFFF"}
            opacity="0.22"
            fontSize="22"
            fontWeight="800"
            fontStyle="italic"
            fontFamily="system-ui, sans-serif"
          >
            {isGold ? "Paspor gold" : "Paspor platinum"}
          </text>
        </svg>
      );
    }

    case "mandiri-silver":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Authentic horizontal brushed stainless metal texture */}
          <defs>
            <pattern id="mandiri-steel" width="10" height="4" patternUnits="userSpaceOnUse">
              <line x1="0" y1="1" x2="10" y2="1" stroke="#FFFFFF" strokeOpacity="0.11" strokeWidth="1" />
              <line x1="0" y1="3" x2="10" y2="3" stroke="#000000" strokeOpacity="0.1" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="360" height="226" fill="url(#mandiri-steel)" />
          {/* Iconic Mandiri golden-yellow & cyan ribbon swoosh */}
          <path
            d="M198,64 C244,38 302,42 346,72 C300,60 248,66 208,86 Z"
            fill="#F5C02E"
            opacity="0.88"
          />
          <path
            d="M226,78 C268,58 318,60 356,82 C314,76 268,80 234,96 Z"
            fill="#38BDF8"
            opacity="0.52"
          />
          {/* Subtle dotted matrix on left edge like real Mandiri silver card */}
          <g fill="#FFFFFF" opacity="0.45">
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <circle key={`${r}-${c}`} cx={14 + c * 5} cy={136 + r * 5} r="1.2" />
              ))
            )}
          </g>
          <ellipse cx="65" cy="30" rx="145" ry="68" fill="#FFFFFF" opacity="0.11" />
        </svg>
      );

    case "mandiri-gold":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Warm Indonesian batik / heritage illustration accents like Mandiri Debit Gold */}
          <circle cx="282" cy="144" r="76" fill="none" stroke="#855814" strokeWidth="1.2" opacity="0.22" />
          <circle cx="282" cy="144" r="52" fill="none" stroke="#855814" strokeWidth="1.2" opacity="0.22" />
          <circle cx="66" cy="176" r="66" fill="#FFF4CC" opacity="0.22" />
          <path
            d="M0,178 Q92,132 184,174 T360,152 L360,226 L0,226 Z"
            fill="#8D6118"
            opacity="0.18"
          />
          <path d="M214,62 C264,42 314,48 352,70 C310,60 262,64 224,80 Z" fill="#003D79" opacity="0.34" />
          <path d="M226,54 C272,38 316,42 350,62 C310,54 268,56 234,70 Z" fill="#F5C02E" opacity="0.65" />
        </svg>
      );

    case "mandiri-navy":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <path
            d="M170,18 C232,-12 310,6 364,54 L364,96 C304,52 228,46 164,84 Z"
            fill="#F5C02E"
            opacity="0.26"
          />
          <path
            d="M196,68 C248,44 306,48 352,74 C306,64 252,70 208,88 Z"
            fill="#F5C02E"
            opacity="0.82"
          />
          <circle cx="52" cy="204" r="95" fill="#1D78D8" opacity="0.22" />
        </svg>
      );

    case "bni-classic":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Real BNI Taplus signature bold orange swoop on deep BNI teal */}
          <path
            d="M210,0 L360,0 L360,226 L138,226 C210,164 238,88 210,0 Z"
            fill="#F15A22"
            opacity="0.92"
          />
          <path
            d="M186,0 L224,0 C250,86 224,164 156,226 L118,226 C188,162 214,86 186,0 Z"
            fill="#FF844B"
            opacity="0.4"
          />
        </svg>
      );

    case "wondr-orange":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <circle cx="310" cy="48" r="105" fill="#FACC15" opacity="0.22" />
          <path d="M-10,175 Q115,112 238,168 T372,126 L372,232 L-10,232 Z" fill="#0B3B3F" opacity="0.35" />
          <circle cx="70" cy="192" r="76" fill="#2DD4BF" opacity="0.2" />
        </svg>
      );

    case "bri-classic":
    case "bri-simpedes":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Dynamic BRI light-blue & orange sweeping curves */}
          <path
            d="M-10,148 C82,92 184,162 292,98 C326,78 348,66 372,56 L372,118 C270,172 152,128 -10,194 Z"
            fill="#38BDF8"
            opacity="0.28"
          />
          <path
            d="M-10,176 C96,126 196,192 372,114 L372,148 C206,216 94,162 -10,210 Z"
            fill="#F97316"
            opacity={design.id === "bri-simpedes" ? "0.52" : "0.24"}
          />
          <circle cx="305" cy="36" r="88" fill="#FFFFFF" opacity="0.1" />
        </svg>
      );

    case "bri-prioritas":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <g stroke="#E5C068" strokeWidth="0.9" opacity="0.2" fill="none">
            <polygon points="260,16 330,86 260,156 190,86" />
            <polygon points="295,52 365,122 295,192 225,122" />
          </g>
          <path d="M0,196 L360,154 L360,226 L0,226 Z" fill="#C99B3B" opacity="0.14" />
        </svg>
      );

    case "bsi-emerald":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* BSI golden diagonal ribbon & Islamic octagram geometric filigree */}
          <path d="M238,0 L360,0 L360,118 C306,82 268,42 238,0 Z" fill="#F5A623" opacity="0.32" />
          <g transform="translate(278, 122)" opacity="0.22" stroke="#FDE68A" strokeWidth="1.4" fill="none">
            <rect x="-44" y="-44" width="88" height="88" />
            <rect x="-44" y="-44" width="88" height="88" transform="rotate(45)" />
            <circle cx="0" cy="0" r="66" />
          </g>
          <circle cx="42" cy="200" r="88" fill="#FDE68A" opacity="0.1" />
        </svg>
      );

    case "jago-yellow":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {/* Signature sunny yellow card with bold centered white Jago medallion */}
          <circle cx="180" cy="112" r="62" fill="#FFFFFF" opacity="0.94" />
          <circle cx="180" cy="112" r="52" fill="#FFFDF4" />
          <path
            d="M150,98 L160,76 L174,88 C178,87 182,87 186,88 L200,76 L210,98 C214,108 212,122 202,130 C194,136 166,136 158,130 C148,122 146,108 150,98 Z"
            fill="none"
            stroke="#18181B"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="169" cy="109" r="3.5" fill="#18181B" />
          <circle cx="191" cy="109" r="3.5" fill="#18181B" />
          <path d="M174,119 Q180,124 186,119" fill="none" stroke="#18181B" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    case "neobank-gold":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <polygon points="220,0 360,0 360,150 280,226 170,226" fill="#FFD400" opacity="0.14" />
          <line x1="220" y1="0" x2="170" y2="226" stroke="#FFD400" strokeWidth="2" opacity="0.45" />
          <circle cx="310" cy="54" r="64" fill="#FFD400" opacity="0.16" />
        </svg>
      );

    case "ocbc-red":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <polygon points="210,0 360,0 360,226 145,226" fill="#1E1B1E" opacity="0.34" />
          <path d="M145,226 L210,0 L226,0 L161,226 Z" fill="#FFFFFF" opacity="0.12" />
        </svg>
      );

    case "cash-teal":
    case "cash-rupiah":
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <path d="M-10,162 Q90,112 180,162 T370,148" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.18" />
          <path d="M-10,172 Q90,122 180,172 T370,158" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.14" />
          <path d="M-10,182 Q90,132 180,182 T370,168" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.1" />
          <circle cx="295" cy="118" r="68" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeDasharray="4 4" opacity="0.22" />
          <circle cx="295" cy="118" r="48" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.16" />
          {design.id === "cash-rupiah" && (
            <text
              x="212"
              y="126"
              fill="#FFFFFF"
              opacity="0.14"
              fontSize="30"
              fontWeight="900"
              fontFamily="system-ui, sans-serif"
            >
              100.000
            </text>
          )}
        </svg>
      );

    default:
      return (
        <svg
          viewBox="0 0 360 226"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <circle cx="300" cy="36" r="105" fill="#FFFFFF" opacity="0.1" />
          <circle cx="48" cy="210" r="95" fill="#000000" opacity="0.14" />
          <circle cx="315" cy="175" r="76" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.12" />
          <circle cx="315" cy="175" r="104" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.08" />
        </svg>
      );
  }
}

export default function BankCardVisual({
  name,
  type,
  balance,
  accountNumber,
  memberName,
  cardDesign,
  presetOverride,
  mode = "hero",
  showBalance = true,
  onToggleBalance,
  onCopyNumber,
  copiedNumber = false,
  onEditNumber,
  className = "",
}: BankCardVisualProps) {
  const design = presetOverride ?? resolveCardDesign(name, type, cardDesign);
  const brand = getAccountBrand(name, type);
  const BrandIcon = brand.icon;
  const logoSrc = presetOverride ? design.logo : design.logo || brand.logo;
  const isLight = Boolean(design.isLight);
  const isGoldChip =
    design.id === "mandiri-gold" ||
    design.id === "mandiri-navy" ||
    design.id === "bca-gold" ||
    design.id === "bri-prioritas" ||
    design.id === "bsi-emerald" ||
    design.id === "neobank-gold";

  const textPrimary = isLight ? "text-[#102026]" : "text-white";
  const textSecondary = isLight ? "text-[#102026]/70" : "text-white/75";

  // === MINI PREVIEW MODE (for CardDesignPicker grid) ===
  if (mode === "preview") {
    return (
      <div
        className={`relative aspect-[1.586/1] w-full rounded-[14px] overflow-hidden border border-black/10 dark:border-white/15 shadow-sm select-none ${className}`}
        style={{ background: design.baseBg }}
      >
        <CardArtworkLayer design={design} />
        <div className="relative z-10 h-full p-2.5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-1.5">
            {logoSrc ? (
              <div className="h-5 max-w-[46px] rounded-md bg-white/95 px-1.5 py-0.5 flex items-center justify-center shadow-2xs">
                <img src={logoSrc} alt={design.label} className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <span className={`text-[9px] font-black tracking-tight truncate ${textPrimary}`}>
                {design.brandGroup}
              </span>
            )}
            {design.showChip && <EmvChip gold={isGoldChip} compact />}
          </div>
          <div className="flex items-end justify-between gap-1">
            <span className={`text-[9px] font-extrabold truncate ${textPrimary}`}>
              {design.subtitle}
            </span>
            <NetworkMark network={design.network} isLight={isLight} compact />
          </div>
        </div>
      </div>
    );
  }

  const formattedBalance = showBalance
    ? `Rp ${balance.toLocaleString("id-ID")}`
    : "Rp •••••••";

  const cleanAccountNumber =
    accountNumber && accountNumber.trim() !== "" && accountNumber.trim() !== "-"
      ? accountNumber.trim()
      : null;

  // === HERO EXPANDED CARD MODE (inside AccountDetailModal) ===
  return (
    <div
      className={`relative aspect-[1.586/1] w-full rounded-[24px] overflow-hidden border border-white/25 shadow-[0_20px_42px_-16px_rgba(9,56,62,0.42)] select-none ${className}`}
      style={{ background: design.baseBg }}
    >
      <CardArtworkLayer design={design} />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/45" />

      <div className="relative z-10 h-full p-4 sm:p-5 flex flex-col justify-between">
        {/* Top Row: Brand Logo + Name & Floating Balance Pill */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {logoSrc ? (
              <div className="h-9 min-w-[48px] max-w-[68px] rounded-xl bg-white/95 px-2 py-1.5 flex items-center justify-center shrink-0 shadow-sm">
                <img src={logoSrc} alt={name} className="max-h-full max-w-full object-contain" />
              </div>
            ) : (
              <div
                className={`w-10 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  isLight
                    ? "bg-black/8 border-black/10 text-[#102026]"
                    : "bg-white/15 border-white/25 text-white"
                }`}
              >
                <BrandIcon className="w-4.5 h-4.5" />
              </div>
            )}
            <div className="min-w-0">
              <p className={`text-sm sm:text-base font-black leading-tight truncate ${textPrimary}`}>
                {name}
              </p>
              <p className={`text-[10px] font-bold truncate ${textSecondary}`}>
                {design.subtitle}
              </p>
            </div>
          </div>

          {/* Floating Balance Pill with Eye Toggle */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/62 backdrop-blur-md border border-white/15 text-white shadow-sm shrink-0">
            <span className="text-xs sm:text-sm font-black tabular-nums tracking-tight">
              {formattedBalance}
            </span>
            {onToggleBalance && (
              <button
                type="button"
                onClick={onToggleBalance}
                aria-label={showBalance ? "Sembunyikan saldo" : "Tampilkan saldo"}
                className="p-0.5 rounded-full hover:bg-white/15 transition-colors cursor-pointer"
              >
                {showBalance ? (
                  <Eye className="w-3.5 h-3.5 text-white/85" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-white/85" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Middle Row: EMV Chip + Contactless */}
        <div className="flex items-center justify-between my-auto">
          {design.showChip ? (
            <div className="flex items-center gap-2.5">
              <EmvChip gold={isGoldChip} />
              <Wifi
                className={`w-4.5 h-4.5 rotate-90 ${
                  isLight ? "text-[#102026]/55" : "text-white/80"
                }`}
              />
            </div>
          ) : (
            <div />
          )}
        </div>

        {/* Bottom Row: Account Number + Copy & Owner + Network */}
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            {cleanAccountNumber ? (
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-mono text-xs sm:text-sm font-extrabold tracking-[0.14em] truncate ${textPrimary}`}
                >
                  {formatCardNumber(cleanAccountNumber)}
                </span>
                {onCopyNumber && (
                  <button
                    type="button"
                    onClick={onCopyNumber}
                    aria-label="Salin nomor rekening"
                    title="Salin nomor rekening"
                    className={`p-1 rounded-lg transition-colors shrink-0 cursor-pointer ${
                      isLight
                        ? "bg-black/10 hover:bg-black/18 text-[#102026]"
                        : "bg-white/15 hover:bg-white/25 text-white"
                    }`}
                  >
                    {copiedNumber ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-bold ${textSecondary}`}>
                  {type === "CASH" ? "Kas / Uang Fisik" : "No. rekening belum diisi"}
                </span>
                {type !== "CASH" && onEditNumber && (
                  <button
                    type="button"
                    onClick={onEditNumber}
                    className={`text-[10px] font-black underline underline-offset-2 cursor-pointer ${textPrimary}`}
                  >
                    Isi
                  </button>
                )}
              </div>
            )}

            <p
              className={`text-[10px] font-extrabold uppercase tracking-[0.16em] mt-1 truncate ${textSecondary}`}
            >
              {memberName || "Pribadi"}
            </p>
          </div>

          <div className="shrink-0">
            <NetworkMark network={design.network} isLight={isLight} />
          </div>
        </div>
      </div>
    </div>
  );
}
