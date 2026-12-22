"use client";

import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { format, isSameMonth, isSameYear, parseISO } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import {
  X,
  Scale,
  ArrowRightLeft,
  Pencil,
  Download,
  Search,
  ChevronLeft,
  ChevronRight,
  Calendar,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  HandCoins,
  Inbox,
  Loader2,
  ArrowDownLeft,
  ArrowUpRight,
  Palette,
} from "lucide-react";
import { toast } from "sonner";
import { getAccountMutations, type AccountMutationItem } from "@/app/actions/accounts";
import { downloadStyledExcel } from "@/lib/excel-export";
import BankCardVisual from "@/components/accounts/BankCardVisual";
import { resolveCardDesign } from "@/lib/card-designs";
import { useAnimatedMount, usePrefersReducedMotion } from "@/components/motion/useMotion";
import SlidingSegment from "@/components/motion/SlidingSegment";
import RollingNumber from "@/components/motion/RollingNumber";

export interface SharedOriginRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface DetailModalAccount {
  id: string;
  name: string;
  type: string;
  accountNumber: string | null;
  cardDesign?: string | null;
  balance: number;
  memberId?: string | null;
}

interface AccountDetailModalProps {
  account: DetailModalAccount | null;
  accounts?: DetailModalAccount[];
  originRect?: SharedOriginRect | null;
  memberName?: string | null;
  refreshKey: number;
  disableEscape?: boolean;
  onClose: () => void;
  onSelectAccount?: (accountId: string) => void;
  onOpenAdjust: () => void;
  onOpenTransfer: () => void;
  onOpenDesign: () => void;
  onOpenEdit: () => void;
}

type PeriodMode = "monthly" | "yearly" | "all";
type TypeFilter = "ALL" | "IN" | "OUT" | "TRANSFER" | "SAVING" | "DEBT";

const PAGE_SIZE = 15;

function parseSafeDate(raw: string): Date {
  const parts = raw.split("T")[0].split("-");
  if (parts.length === 3) {
    const y = Number(parts[0]);
    const m = Number(parts[1]) - 1;
    const d = Number(parts[2]);
    if (!Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)) {
      return new Date(y, m, d);
    }
  }
  return parseISO(raw);
}

function getMutationMeta(item: AccountMutationItem) {
  const isAdjustment =
    (item.categoryName || "").toLowerCase() === "penyesuaian" ||
    (item.description || "").toLowerCase().startsWith("penyesuaian saldo");

  if (isAdjustment) {
    return {
      label: "Penyesuaian",
      badgeClass:
        "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300",
      iconWrapClass:
        item.direction === "IN"
          ? "bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300"
          : "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
      Icon: Scale,
    };
  }

  switch (item.type) {
    case "INCOME":
      return {
        label: "Pemasukan",
        badgeClass:
          "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
        iconWrapClass:
          "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-300",
        Icon: TrendingUp,
      };
    case "EXPENSE":
      return {
        label: "Pengeluaran",
        badgeClass:
          "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
        iconWrapClass:
          "bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300",
        Icon: TrendingDown,
      };
    case "TRANSFER":
      return {
        label: item.direction === "IN" ? "Transfer Masuk" : "Transfer Keluar",
        badgeClass:
          "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
        iconWrapClass:
          "bg-violet-100 dark:bg-violet-950/50 text-violet-600 dark:text-violet-300",
        Icon: ArrowRightLeft,
      };
    case "SAVING":
      return {
        label: "Setor Tabungan",
        badgeClass:
          "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
        iconWrapClass:
          "bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300",
        Icon: PiggyBank,
      };
    case "WITHDRAWAL":
      return {
        label: "Tarik Tabungan",
        badgeClass:
          "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
        iconWrapClass:
          "bg-sky-100 dark:bg-sky-950/50 text-sky-600 dark:text-sky-300",
        Icon: PiggyBank,
      };
    case "DEBT_IN":
      return {
        label: "Hutang / Piutang (+)",
        badgeClass:
          "bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300",
        iconWrapClass:
          "bg-cyan-100 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300",
        Icon: HandCoins,
      };
    case "DEBT_OUT":
      return {
        label: "Hutang / Piutang (-)",
        badgeClass:
          "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300",
        iconWrapClass:
          "bg-orange-100 dark:bg-orange-950/50 text-orange-600 dark:text-orange-300",
        Icon: HandCoins,
      };
    default:
      return {
        label: item.type,
        badgeClass:
          "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
        iconWrapClass:
          "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300",
        Icon: item.direction === "IN" ? ArrowDownLeft : ArrowUpRight,
      };
  }
}

function getMutationTitle(item: AccountMutationItem): string {
  if (item.description && item.description.trim()) {
    return item.description.replace(/^\[DARI_BUDGET\]\s*/i, "").trim();
  }
  if (item.type === "TRANSFER" && item.counterpartAccountName) {
    return item.direction === "IN"
      ? `Transfer dari ${item.counterpartAccountName}`
      : `Transfer ke ${item.counterpartAccountName}`;
  }
  if (item.type === "SAVING") {
    return item.goalName ? `Nabung ke ${item.goalName}` : "Setor Tabungan";
  }
  if (item.type === "WITHDRAWAL") {
    return item.goalName ? `Tarik dari ${item.goalName}` : "Tarik Tabungan";
  }
  if (item.categoryName) return item.categoryName;
  return getMutationMeta(item).label;
}

type SwipeDirection = "left" | "right" | "up" | "down";

export default function AccountDetailModal({
  account,
  accounts = [],
  originRect = null,
  memberName,
  refreshKey,
  disableEscape = false,
  onClose,
  onSelectAccount,
  onOpenAdjust,
  onOpenTransfer,
  onOpenDesign,
  onOpenEdit,
}: AccountDetailModalProps) {
  const isOpen = Boolean(account);
  const { mounted, isExiting } = useAnimatedMount(isOpen, 200);
  const reducedMotion = usePrefersReducedMotion();

  const [cachedAccount, setCachedAccount] = useState<DetailModalAccount | null>(account);
  const [cachedMemberName, setCachedMemberName] = useState<string | null | undefined>(memberName);
  const [cachedOriginRect, setCachedOriginRect] = useState<SharedOriginRect | null>(originRect);

  const [items, setItems] = useState<AccountMutationItem[]>([]);
  const [serverBalance, setServerBalance] = useState<number | null>(null);
  const [fetchedKey, setFetchedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mutationsCache, setMutationsCache] = useState<
    Record<string, { items: AccountMutationItem[]; currentBalance: number }>
  >({});
  const [copiedAccNum, setCopiedAccNum] = useState(false);
  const [showCardBalance, setShowCardBalance] = useState(true);

  const [periodMode, setPeriodMode] = useState<PeriodMode>("monthly");
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);

  // Interactive swipe-to-switch state (left / right / up / down on card)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    captured: boolean;
  } | null>(null);
  const switchDirRef = useRef<SwipeDirection | null>(null);
  const switchedInModalRef = useRef(false);

  if (account && account !== cachedAccount) {
    const switchedAccount = account.id !== cachedAccount?.id;
    setCachedAccount(account);
    setCachedMemberName(memberName);
    setCachedOriginRect(originRect);
    if (switchedAccount) {
      setItems([]);
      setServerBalance(null);
      setFetchedKey(null);
      setError(null);
      setPeriodMode("monthly");
      setCurrentDate(new Date());
      setTypeFilter("ALL");
      setSearchTerm("");
      setPage(1);
    }
  }

  const activeAccount = account ?? cachedAccount;
  const activeMemberName = account ? memberName : cachedMemberName;
  const activeOriginRect = account ? originRect : cachedOriginRect;

  const deckAccounts = useMemo(() => {
    if (!activeAccount) return accounts;
    if (accounts.some((a) => a.id === activeAccount.id)) return accounts;
    return [activeAccount, ...accounts];
  }, [accounts, activeAccount]);

  const activeIndex = useMemo(() => {
    if (!activeAccount) return -1;
    return deckAccounts.findIndex((a) => a.id === activeAccount.id);
  }, [deckAccounts, activeAccount]);

  const canSwitchCards = Boolean(onSelectAccount && deckAccounts.length > 1 && activeIndex >= 0);

  const nextPeekAccount = useMemo(() => {
    if (!canSwitchCards) return null;
    return deckAccounts[(activeIndex + 1) % deckAccounts.length] ?? null;
  }, [canSwitchCards, deckAccounts, activeIndex]);

  const secondPeekAccount = useMemo(() => {
    if (!canSwitchCards || deckAccounts.length < 3) return null;
    return deckAccounts[(activeIndex + 2) % deckAccounts.length] ?? null;
  }, [canSwitchCards, deckAccounts, activeIndex]);

  const nextPeekBg = useMemo(
    () =>
      nextPeekAccount
        ? resolveCardDesign(nextPeekAccount.name, nextPeekAccount.type, nextPeekAccount.cardDesign).baseBg
        : null,
    [nextPeekAccount]
  );

  const secondPeekBg = useMemo(
    () =>
      secondPeekAccount
        ? resolveCardDesign(secondPeekAccount.name, secondPeekAccount.type, secondPeekAccount.cardDesign).baseBg
        : null,
    [secondPeekAccount]
  );

  const switchToRelative = useCallback(
    (step: 1 | -1, dir: SwipeDirection) => {
      if (!canSwitchCards || !onSelectAccount) return;
      const nextIdx = (activeIndex + step + deckAccounts.length) % deckAccounts.length;
      const target = deckAccounts[nextIdx];
      if (!target) return;
      switchDirRef.current = dir;
      switchedInModalRef.current = true;
      onSelectAccount(target.id);
    },
    [canSwitchCards, onSelectAccount, activeIndex, deckAccounts]
  );

  const switchToIndex = useCallback(
    (targetIdx: number) => {
      if (!canSwitchCards || !onSelectAccount || targetIdx === activeIndex) return;
      const target = deckAccounts[targetIdx];
      if (!target) return;
      switchDirRef.current = targetIdx > activeIndex ? "left" : "right";
      switchedInModalRef.current = true;
      onSelectAccount(target.id);
    },
    [canSwitchCards, onSelectAccount, activeIndex, deckAccounts]
  );

  const requestIdRef = useRef(0);
  const cardShowcaseRef = useRef<HTMLDivElement>(null);
  const cardMotionRef = useRef<HTMLDivElement>(null);
  const activeFetchKey = account ? `${account.id}:${refreshKey}:${account.balance}` : null;
  const cachedMutation = activeFetchKey ? mutationsCache[activeFetchKey] : undefined;
  const activeItems = cachedMutation ? cachedMutation.items : items;
  const activeServerBalance = cachedMutation ? cachedMutation.currentBalance : serverBalance;
  const loading = Boolean(account && !cachedMutation && fetchedKey !== activeFetchKey);

  // Shared Element FLIP on modal open/close + Directional spring transition on card swipe switch
  useLayoutEffect(() => {
    const switchDir = switchDirRef.current;
    if (switchDir && isOpen && !isExiting) {
      switchDirRef.current = null;
      const cardEl = cardMotionRef.current;
      if (!cardEl || reducedMotion || typeof cardEl.animate !== "function") return;

      const fromTransform =
        switchDir === "left"
          ? "translate3d(58px, 0px, 0) scale(0.94) rotate(2.5deg)"
          : switchDir === "right"
          ? "translate3d(-58px, 0px, 0) scale(0.94) rotate(-2.5deg)"
          : switchDir === "up"
          ? "translate3d(0px, 24px, 0) scale(0.91)"
          : "translate3d(0px, -32px, 0) scale(0.94)";

      const anim = cardEl.animate(
        [
          { transform: fromTransform, opacity: 0.5 },
          { transform: "translate3d(0px, 0px, 0) scale(1) rotate(0deg)", opacity: 1 },
        ],
        {
          duration: 260,
          easing: "cubic-bezier(0.34, 1.28, 0.64, 1)",
          fill: "both",
        }
      );
      return () => anim.cancel();
    }

    const el = cardShowcaseRef.current;
    if (!el || !activeOriginRect || reducedMotion || typeof el.animate !== "function") return;

    const target = el.getBoundingClientRect();
    if (target.width <= 0 || target.height <= 0) return;

    const dx = activeOriginRect.left + activeOriginRect.width / 2 - (target.left + target.width / 2);
    const dy = activeOriginRect.top + activeOriginRect.height / 2 - (target.top + target.height / 2);
    const sx = Math.max(0.58, Math.min(1.08, activeOriginRect.width / target.width));
    const sy = Math.max(0.32, Math.min(1.08, activeOriginRect.height / target.height));

    if (isOpen && !isExiting) {
      const anim = el.animate(
        [
          {
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
            opacity: 0.78,
          },
          {
            transform: "translate3d(0px, 0px, 0) scale(1, 1)",
            opacity: 1,
          },
        ],
        {
          duration: 280,
          easing: "cubic-bezier(0.34, 1.24, 0.64, 1)",
          fill: "both",
        }
      );
      return () => anim.cancel();
    }

    if (isExiting) {
      const anim = el.animate(
        [
          {
            transform: "translate3d(0px, 0px, 0) scale(1, 1)",
            opacity: 1,
          },
          {
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
            opacity: 0.25,
          },
        ],
        {
          duration: 200,
          easing: "cubic-bezier(0.4, 0, 1, 1)",
          fill: "forwards",
        }
      );
      return () => anim.cancel();
    }
  }, [isOpen, isExiting, activeAccount?.id, activeOriginRect, reducedMotion]);

  // Handle Escape & Left/Right arrow keys for switching cards
  useEffect(() => {
    if (!account || disableEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (!canSwitchCards) return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        switchToRelative(1, "left");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        switchToRelative(-1, "right");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [account, disableEscape, onClose, canSwitchCards, switchToRelative]);

  // Pointer drag handlers for Swipe Left / Right / Up / Down on the card
  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwitchCards) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Allow buttons inside the card (eye toggle, copy, edit number) to click normally
    if ((e.target as HTMLElement | null)?.closest("button")) return;

    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      captured: false,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const dist = Math.hypot(dx, dy);

    if (!state.captured) {
      if (dist < 8) return;
      state.captured = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is not supported
      }
    }

    // Clamp offset gently so card stays responsive & tactile within bounds
    const clampedX = Math.max(-135, Math.min(135, dx));
    const clampedY = Math.max(-110, Math.min(95, dy));
    setDragOffset({ x: clampedX, y: clampedY });
  };

  const finishCardDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    if (state.captured) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const elapsed = Math.max(1, performance.now() - state.startTime);
    const vx = Math.abs(dx) / elapsed;
    const vy = Math.abs(dy) / elapsed;

    dragStateRef.current = null;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });

    if (cancelled || !state.captured) return;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (absX >= absY) {
      // Horizontal swipe: left = next card, right = previous card
      if (dx < -48 || (dx < -24 && vx > 0.32)) {
        switchToRelative(1, "left");
      } else if (dx > 48 || (dx > 24 && vx > 0.32)) {
        switchToRelative(-1, "right");
      }
    } else {
      // Vertical swipe on card: up = next card (Apple Wallet deck toss), down = previous card
      if (dy < -42 || (dy < -22 && vy > 0.3)) {
        switchToRelative(1, "up");
      } else if (dy > 52 || (dy > 26 && vy > 0.32)) {
        switchToRelative(-1, "down");
      }
    }
  };

  // Lock background scroll
  useEffect(() => {
    if (!account) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [account]);

  // Fetch mutations with in-memory cache + 150ms swipe debounce to minimize Neon queries
  useEffect(() => {
    if (!account || !activeFetchKey) {
      switchedInModalRef.current = false;
      return;
    }

    // Cache hit: 0ms instant display, zero Neon query!
    if (cachedMutation) {
      switchedInModalRef.current = false;
      return;
    }

    const reqId = ++requestIdRef.current;
    const delayMs = switchedInModalRef.current ? 150 : 0;
    switchedInModalRef.current = false;

    const timer = window.setTimeout(() => {
      getAccountMutations(account.id)
        .then((res) => {
          if (reqId !== requestIdRef.current) return;
          if (res.success) {
            setItems(res.items);
            setServerBalance(res.currentBalance);
            setError(null);
            setMutationsCache((prev) => {
              const keys = Object.keys(prev);
              const next = keys.length >= 25 ? {} : { ...prev };
              next[activeFetchKey] = {
                items: res.items,
                currentBalance: res.currentBalance,
              };
              return next;
            });
          } else {
            setError(res.error || "Gagal memuat mutasi rekening");
          }
          setFetchedKey(activeFetchKey);
        })
        .catch(() => {
          if (reqId !== requestIdRef.current) return;
          setError("Gagal memuat mutasi rekening");
          setFetchedKey(activeFetchKey);
        });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [account, activeFetchKey, cachedMutation]);

  const periodFiltered = useMemo(() => {
    if (periodMode === "all") return activeItems;
    return activeItems.filter((item) => {
      const d = parseSafeDate(item.date);
      if (periodMode === "monthly") {
        return isSameMonth(d, currentDate) && isSameYear(d, currentDate);
      }
      return isSameYear(d, currentDate);
    });
  }, [activeItems, periodMode, currentDate]);

  const periodSummary = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const item of periodFiltered) {
      if (item.delta > 0) inflow += item.delta;
      else if (item.delta < 0) outflow += Math.abs(item.delta);
    }
    return { inflow, outflow, net: inflow - outflow };
  }, [periodFiltered]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return periodFiltered.filter((item) => {
      if (typeFilter === "IN" && item.direction !== "IN") return false;
      if (typeFilter === "OUT" && item.direction !== "OUT") return false;
      if (typeFilter === "TRANSFER" && item.type !== "TRANSFER") return false;
      if (typeFilter === "SAVING" && item.type !== "SAVING" && item.type !== "WITHDRAWAL") return false;
      if (typeFilter === "DEBT" && item.type !== "DEBT_IN" && item.type !== "DEBT_OUT") return false;

      if (q) {
        const haystack = [
          item.description || "",
          item.categoryName || "",
          item.counterpartAccountName || "",
          item.goalName || "",
          getMutationMeta(item).label,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [periodFiltered, typeFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const paginatedItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, page]);

  const groupedItems = useMemo(() => {
    const groups: { label: string; items: AccountMutationItem[] }[] = [];
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    for (const item of paginatedItems) {
      const d = parseSafeDate(item.date);
      let label: string;
      if (
        d.getDate() === today.getDate() &&
        d.getMonth() === today.getMonth() &&
        d.getFullYear() === today.getFullYear()
      ) {
        label = "Hari Ini";
      } else if (
        d.getDate() === yesterday.getDate() &&
        d.getMonth() === yesterday.getMonth() &&
        d.getFullYear() === yesterday.getFullYear()
      ) {
        label = "Kemarin";
      } else {
        label = format(d, "dd MMMM yyyy", { locale: idLocale });
      }

      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(item);
      } else {
        groups.push({ label, items: [item] });
      }
    }
    return groups;
  }, [paginatedItems]);

  if (!mounted || !activeAccount || typeof document === "undefined") return null;

  const displayBalance = activeServerBalance !== null ? activeServerBalance : activeAccount.balance;

  const changePeriod = (delta: number) => {
    const next = new Date(currentDate);
    if (periodMode === "monthly") next.setMonth(next.getMonth() + delta);
    else if (periodMode === "yearly") next.setFullYear(next.getFullYear() + delta);
    setCurrentDate(next);
    setPage(1);
  };

  const handleCopyAccountNumber = async () => {
    if (!activeAccount.accountNumber) return;
    try {
      await navigator.clipboard.writeText(activeAccount.accountNumber);
      setCopiedAccNum(true);
      toast.success("Nomor rekening disalin");
      setTimeout(() => setCopiedAccNum(false), 1800);
    } catch {
      toast.error("Gagal menyalin nomor rekening");
    }
  };

  const handleExportExcel = async () => {
    if (filteredItems.length === 0) {
      toast.error("Tidak ada mutasi untuk diexport");
      return;
    }
    const periodLabel =
      periodMode === "monthly"
        ? format(currentDate, "MMMM yyyy", { locale: idLocale })
        : periodMode === "yearly"
        ? format(currentDate, "yyyy")
        : "Semua Periode";

    const safeName = activeAccount.name.replace(/[^a-zA-Z0-9_-]+/g, "_");
    const fileName = `Mutasi_${safeName}_${periodMode === "monthly" ? format(currentDate, "MMM_yyyy") : periodMode === "yearly" ? format(currentDate, "yyyy") : "Semua"}.xlsx`;

    await downloadStyledExcel(
      [
        {
          sheetName: "Mutasi Rekening",
          title: `MUTASI REKENING ${activeAccount.name.toUpperCase()} - ${periodLabel.toUpperCase()}`,
          subtitle: `Saldo saat ini: Rp ${displayBalance.toLocaleString("id-ID")} · ${filteredItems.length} transaksi`,
          headers: ["Tanggal", "Jenis", "Keterangan", "Kategori / Lawan", "Masuk / Keluar", "Saldo Akhir"],
          rows: filteredItems.map((item) => {
            const meta = getMutationMeta(item);
            const detailRef =
              item.type === "TRANSFER" && item.counterpartAccountName
                ? item.direction === "IN"
                  ? `Dari ${item.counterpartAccountName}`
                  : `Ke ${item.counterpartAccountName}`
                : item.goalName || item.categoryName || "-";
            return [
              format(parseSafeDate(item.date), "dd/MM/yyyy"),
              meta.label,
              getMutationTitle(item),
              detailRef,
              item.delta,
              item.balanceAfter,
            ];
          }),
          currencyCols: [4, 5],
          footerRow: [
            "RINGKASAN PERIODE",
            `${filteredItems.length} mutasi`,
            `Masuk: Rp ${periodSummary.inflow.toLocaleString("id-ID")}`,
            `Keluar: Rp ${periodSummary.outflow.toLocaleString("id-ID")}`,
            periodSummary.net,
            displayBalance,
          ],
        },
      ],
      fileName
    );
    toast.success("Mutasi Excel berhasil diexport");
  };

  const typeChips: { key: TypeFilter; label: string }[] = [
    { key: "ALL", label: "Semua" },
    { key: "IN", label: "Masuk" },
    { key: "OUT", label: "Keluar" },
    { key: "TRANSFER", label: "Transfer" },
    { key: "SAVING", label: "Tabungan" },
    { key: "DEBT", label: "Hutang" },
  ];

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center sm:p-4">
      {/* Soft translucent backdrop with enter & exit animation */}
      <div
        className={`fixed inset-0 bg-[#051819]/50 backdrop-blur-sm ${
          isExiting ? "ft-backdrop-exit pointer-events-none" : "ft-backdrop-enter"
        }`}
        onClick={onClose}
      />

      <div
        className={`w-full sm:max-w-xl relative z-10 flex flex-col max-h-[95dvh] sm:max-h-[92dvh] overflow-hidden rounded-t-[30px] sm:rounded-[30px] bg-white dark:bg-[#0D1A1C] border border-[#DCEAEA] dark:border-[#1B3134] shadow-2xl origin-bottom sm:origin-center ${
          isExiting ? "ft-sheet-exit sm:ft-modal-exit pointer-events-none" : "ft-sheet-enter sm:ft-modal-enter"
        }`}
      >
        {/* FinTrack Signature Geometric Pattern (White Variant) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 fintrack-geo-pattern-light"
        />

        {/* Top Floating Controls Above Card */}
        <div className="relative z-10 px-4 pt-3.5 pb-2 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail rekening"
            className="w-9 h-9 rounded-full bg-white/90 hover:bg-white dark:bg-white/12 dark:hover:bg-white/22 border border-[#D8E9E9] dark:border-white/15 shadow-xs backdrop-blur-md flex items-center justify-center text-[#0F2324] dark:text-white ft-press-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenDesign}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white dark:bg-white/12 dark:hover:bg-white/22 border border-[#D8E9E9] dark:border-white/15 shadow-xs backdrop-blur-md text-[#0F2324] dark:text-white text-[11px] font-extrabold ft-press-sm cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#CCF669]" />
              <span>Ganti Kartu</span>
            </button>
            <button
              type="button"
              onClick={onOpenEdit}
              aria-label="Edit rekening"
              title="Edit rekening"
              className="w-9 h-9 rounded-full bg-white/90 hover:bg-white dark:bg-white/12 dark:hover:bg-white/22 border border-[#D8E9E9] dark:border-white/15 shadow-xs backdrop-blur-md flex items-center justify-center text-[#0F2324] dark:text-white ft-press-sm cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Unified Scroll Container: Expanded Card -> Rising White/Dark Activity Sheet */}
        <div className="relative z-10 flex-1 overflow-y-auto custom-scrollbar">
          {/* Expanded Physical Card Showcase (Shared Element FLIP + Interactive Swipe Deck) */}
          <div className="px-4 sm:px-6 pt-2 pb-4">
            <div ref={cardShowcaseRef} className="relative max-w-[390px] mx-auto will-change-transform">
              {/* Real Next-Card Peek Deck Layers Behind (click top peek to advance card) */}
              {canSwitchCards && secondPeekBg ? (
                <div
                  aria-hidden="true"
                  style={{
                    background: secondPeekBg,
                    transform: isDragging
                      ? `scale(${Math.min(0.97, 0.92 + Math.hypot(dragOffset.x, dragOffset.y) / 1400)}) translateY(${Math.max(-3, -Math.hypot(dragOffset.x, dragOffset.y) / 40)}px)`
                      : "scale(0.92)",
                  }}
                  className="pointer-events-none mx-5 h-3.5 rounded-t-2xl opacity-55 border-t border-x border-white/30 -mb-1.5 transition-transform duration-200 shadow-xs"
                />
              ) : (
                <div className="pointer-events-none mx-5 h-3 rounded-t-2xl bg-[#0B6A6D]/8 dark:bg-white/12 border-t border-x border-[#0B6A6D]/12 dark:border-white/15 -mb-1.5" />
              )}

              {canSwitchCards && nextPeekBg ? (
                <button
                  type="button"
                  onClick={() => switchToRelative(1, "up")}
                  aria-label={`Pindah ke kartu berikutnya: ${nextPeekAccount?.name || ""}`}
                  title={`Kartu berikutnya: ${nextPeekAccount?.name || ""}`}
                  style={{
                    background: nextPeekBg,
                    transform: isDragging
                      ? `scale(${Math.min(0.995, 0.96 + Math.hypot(dragOffset.x, dragOffset.y) / 1200)}) translateY(${Math.max(-5, -Math.hypot(dragOffset.x, dragOffset.y) / 28)}px)`
                      : "scale(0.96)",
                  }}
                  className="block w-[calc(100%-20px)] mx-auto h-4 rounded-t-2xl opacity-85 hover:opacity-100 border-t border-x border-white/35 -mb-2 transition-all duration-200 shadow-sm cursor-pointer"
                />
              ) : (
                <div className="pointer-events-none mx-2.5 h-3 rounded-t-2xl bg-[#0B6A6D]/13 dark:bg-white/18 border-t border-x border-[#0B6A6D]/16 dark:border-white/20 -mb-2" />
              )}

              {/* Prev / Next Quick Chevrons (Desktop & Accessibility) */}
              {canSwitchCards && (
                <>
                  <button
                    type="button"
                    onClick={() => switchToRelative(-1, "right")}
                    aria-label="Kartu sebelumnya"
                    title="Kartu sebelumnya"
                    className="hidden sm:flex absolute -left-11 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/92 hover:bg-white dark:bg-[#132628]/92 dark:hover:bg-[#1A3538] border border-[#D8E9E9] dark:border-white/15 shadow-md items-center justify-center text-[#0B6A6D] dark:text-[#55E3A8] ft-press-sm cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => switchToRelative(1, "left")}
                    aria-label="Kartu berikutnya"
                    title="Kartu berikutnya"
                    className="hidden sm:flex absolute -right-11 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/92 hover:bg-white dark:bg-[#132628]/92 dark:hover:bg-[#1A3538] border border-[#D8E9E9] dark:border-white/15 shadow-md items-center justify-center text-[#0B6A6D] dark:text-[#55E3A8] ft-press-sm cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </>
              )}

              {/* Interactive Draggable / Swipeable Card Surface */}
              <div
                ref={cardMotionRef}
                onPointerDown={handleCardPointerDown}
                onPointerMove={handleCardPointerMove}
                onPointerUp={(e) => finishCardDrag(e, false)}
                onPointerCancel={(e) => finishCardDrag(e, true)}
                style={
                  isDragging || dragOffset.x !== 0 || dragOffset.y !== 0
                    ? {
                        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${dragOffset.x * 0.035}deg) scale(${Math.max(
                          0.94,
                          1 - Math.hypot(dragOffset.x, dragOffset.y) / 1400
                        )})`,
                        transition: isDragging
                          ? "none"
                          : "transform 240ms cubic-bezier(0.34, 1.32, 0.64, 1)",
                      }
                    : {
                        transition: "transform 240ms cubic-bezier(0.34, 1.32, 0.64, 1)",
                      }
                }
                className={`relative z-10 will-change-transform ${
                  canSwitchCards
                    ? isDragging
                      ? "touch-none select-none cursor-grabbing"
                      : "touch-none select-none cursor-grab"
                    : ""
                }`}
              >
                <BankCardVisual
                  name={activeAccount.name}
                  type={activeAccount.type}
                  balance={displayBalance}
                  accountNumber={activeAccount.accountNumber}
                  memberName={activeMemberName}
                  cardDesign={activeAccount.cardDesign}
                  mode="hero"
                  showBalance={showCardBalance}
                  onToggleBalance={() => setShowCardBalance((v) => !v)}
                  onCopyNumber={handleCopyAccountNumber}
                  copiedNumber={copiedAccNum}
                  onEditNumber={onOpenEdit}
                />
              </div>

              {/* Card Deck Indicator Dots + Swipe Hint */}
              {canSwitchCards && (
                <div className="mt-3 flex flex-col items-center gap-1.5">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/85 dark:bg-[#132527]/90 border border-[#DCEAEA] dark:border-[#1E3639] backdrop-blur-md shadow-2xs">
                    <button
                      type="button"
                      onClick={() => switchToRelative(-1, "right")}
                      aria-label="Rekening sebelumnya"
                      className="sm:hidden p-0.5 text-[#0B6A6D] dark:text-[#55E3A8] ft-press-sm cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      {deckAccounts.map((accItem, idx) => {
                        const isCurrent = idx === activeIndex;
                        return (
                          <button
                            key={accItem.id}
                            type="button"
                            onClick={() => switchToIndex(idx)}
                            aria-label={`Lihat kartu ${accItem.name}`}
                            title={accItem.name}
                            className={`h-1.5 rounded-full transition-all duration-[240ms] [transition-timing-function:var(--ft-ease-spring)] cursor-pointer ${
                              isCurrent
                                ? "w-5 bg-[#0B6A6D] dark:bg-[#55E3A8]"
                                : "w-1.5 bg-[#BFD5D5] dark:bg-[#2B4B4E] hover:bg-[#8BB5B5]"
                            }`}
                          />
                        );
                      })}
                    </div>

                    <span className="text-[10px] font-black text-[#5C7677] dark:text-[#86A4A5] tabular-nums pl-0.5">
                      {activeIndex + 1}/{deckAccounts.length}
                    </span>

                    <button
                      type="button"
                      onClick={() => switchToRelative(1, "left")}
                      aria-label="Rekening berikutnya"
                      className="sm:hidden p-0.5 text-[#0B6A6D] dark:text-[#55E3A8] ft-press-sm cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                  </div>

                  <p className="text-[10px] font-bold text-[#6F8B8C] dark:text-[#7E9E9F] tracking-tight">
                    Geser kartu kiri/kanan atau ke atas untuk pindah rekening
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Rising Activity Bottom Sheet */}
          <div className="rounded-t-[30px] bg-white dark:bg-[#101E20] border-t border-[#E4EFEF] dark:border-[#1D3538] shadow-[0_-12px_30px_-16px_rgba(11,106,109,0.18)] min-h-[52dvh] flex flex-col">
            {/* Sheet Grabber + Title */}
            <div className="px-5 pt-3 pb-4 border-b border-[#EEF5F5] dark:border-[#1B3134]">
              <div className="w-10 h-1 rounded-full bg-[#D7E4E4] dark:bg-[#243E41] mx-auto mb-3.5" />

              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-base sm:text-lg font-black text-[#0F2324] dark:text-[#EAF3F3] truncate">
                  Aktivitas {activeAccount.name}
                </h2>
                <span className="text-[11px] font-extrabold text-[#0B6A6D] dark:text-[#55E3A8] shrink-0">
                  {activeItems.length} mutasi
                </span>
              </div>

              {/* 4 Circular Quick Actions */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={onOpenAdjust}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer ft-press-sm"
                >
                  <span className="w-12 h-12 rounded-full bg-[#D9FA50] group-hover:bg-[#CEEE44] text-[#0B2D2F] flex items-center justify-center shadow-sm transition-colors">
                    <Scale className="w-5 h-5 stroke-[2.2]" />
                  </span>
                  <span className="text-[11px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3]">
                    Sesuaikan
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenTransfer}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer ft-press-sm"
                >
                  <span className="w-12 h-12 rounded-full bg-[#F1F6F6] dark:bg-[#172B2D] group-hover:bg-[#E4EFEF] dark:group-hover:bg-[#1E373A] text-[#0F2324] dark:text-[#EAF3F3] flex items-center justify-center transition-colors">
                    <ArrowRightLeft className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3]">
                    Transfer
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenDesign}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer ft-press-sm"
                >
                  <span className="w-12 h-12 rounded-full bg-[#F1F6F6] dark:bg-[#172B2D] group-hover:bg-[#E4EFEF] dark:group-hover:bg-[#1E373A] text-[#0F2324] dark:text-[#EAF3F3] flex items-center justify-center transition-colors">
                    <Palette className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3]">
                    Desain
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  disabled={filteredItems.length === 0}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer ft-press-sm disabled:opacity-45"
                >
                  <span className="w-12 h-12 rounded-full bg-[#F1F6F6] dark:bg-[#172B2D] group-hover:bg-[#E4EFEF] dark:group-hover:bg-[#1E373A] text-[#0F2324] dark:text-[#EAF3F3] flex items-center justify-center transition-colors">
                    <Download className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3]">
                    Excel
                  </span>
                </button>
              </div>
            </div>

            {/* Period Filter + 3-Stat Summary + Search & Chips */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#F8FBFB] dark:bg-[#0D1A1C] border-b border-[#E4EFEF] dark:border-[#1B3134] space-y-3">
              {/* Period Mode (Morphing SlidingSegment) + Period Stepper */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SlidingSegment<PeriodMode>
                  options={[
                    { key: "monthly", label: "Bulanan" },
                    { key: "yearly", label: "Tahunan" },
                    { key: "all", label: "Semua" },
                  ]}
                  value={periodMode}
                  onChange={(next) => {
                    setPeriodMode(next);
                    setPage(1);
                  }}
                  className="min-w-[210px]"
                />

                {periodMode !== "all" && (
                  <div className="flex items-center gap-1 bg-white dark:bg-[#101E20] p-1 rounded-full border border-[#DCEAEA] dark:border-[#1E3639]">
                    <button
                      type="button"
                      onClick={() => changePeriod(-1)}
                      aria-label="Periode sebelumnya"
                      className="p-1 hover:bg-[#E4EFEF] dark:hover:bg-[#172C2E] rounded-full ft-press-sm cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    </button>
                    <div className="px-2 min-w-[100px] text-center flex items-center justify-center gap-1.5">
                      <Calendar className="w-3 h-3 text-[#0E787B] dark:text-[#55E3A8]" />
                      <span className="text-[11px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] uppercase tracking-tight whitespace-nowrap">
                        {periodMode === "monthly"
                          ? format(currentDate, "MMM yyyy", { locale: idLocale })
                          : format(currentDate, "yyyy")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => changePeriod(1)}
                      aria-label="Periode berikutnya"
                      className="p-1 hover:bg-[#E4EFEF] dark:hover:bg-[#172C2E] rounded-full ft-press-sm cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    </button>
                  </div>
                )}
              </div>

              {/* 3-Stat Period Summary with Rolling Numbers */}
              <div className="grid grid-cols-3 gap-2">
                <div className="px-3 py-2 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/40">
                  <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-700/80 dark:text-emerald-300/80">
                    Uang Masuk
                  </p>
                  <p className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-300 tabular-nums truncate mt-0.5">
                    <RollingNumber value={periodSummary.inflow} prefix="+Rp " />
                  </p>
                </div>
                <div className="px-3 py-2 rounded-2xl bg-rose-50/80 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/40">
                  <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-rose-700/80 dark:text-rose-300/80">
                    Uang Keluar
                  </p>
                  <p className="text-xs sm:text-sm font-black text-rose-600 dark:text-rose-400 tabular-nums truncate mt-0.5">
                    <RollingNumber value={periodSummary.outflow} prefix="-Rp " />
                  </p>
                </div>
                <div className="px-3 py-2 rounded-2xl bg-white dark:bg-[#132527] border border-[#DCEAEA] dark:border-[#1E3639]">
                  <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#5C7677] dark:text-[#86A4A5]">
                    Arus Bersih
                  </p>
                  <p
                    className={`text-xs sm:text-sm font-black tabular-nums truncate mt-0.5 ${
                      periodSummary.net >= 0
                        ? "text-[#0B6A6D] dark:text-[#55E3A8]"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    <RollingNumber
                      value={Math.abs(periodSummary.net)}
                      prefix={periodSummary.net >= 0 ? "+Rp " : "-Rp "}
                    />
                  </p>
                </div>
              </div>

              {/* Search & Type Chips */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#7A9596] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Cari keterangan, kategori, atau rekening lawan..."
                    className="w-full pl-9 pr-8 py-2 bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639] rounded-xl text-xs font-bold text-[#0F2324] dark:text-[#EAF3F3] placeholder:text-[#8BA3A4] focus:outline-none focus:border-[#0B6A6D] dark:focus:border-[#55E3A8]"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm("");
                        setPage(1);
                      }}
                      aria-label="Hapus pencarian"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A9596] hover:text-[#0F2324] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  {typeChips.map((chip) => {
                    const active = typeFilter === chip.key;
                    return (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => {
                          setTypeFilter(chip.key);
                          setPage(1);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border transition-all shrink-0 cursor-pointer ${
                          active
                            ? "border-[#0B6A6D] bg-[#0B6A6D] text-white dark:border-[#55E3A8] dark:bg-[#173A3D] dark:text-[#55E3A8]"
                            : "border-[#E4EFEF] dark:border-[#1B3134] bg-white dark:bg-[#142527] text-[#5C7677] dark:text-[#8FA8A9] hover:border-[#0E787B]/40"
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mutations List */}
            <div className="p-4 sm:p-5 space-y-4 flex-1">
              {loading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-[#6B8586] dark:text-[#86A4A5]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#0B6A6D] dark:text-[#55E3A8]" />
                  <p className="text-xs font-bold">Memuat mutasi rekening...</p>
                </div>
              ) : error ? (
                <div className="py-10 text-center">
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{error}</p>
                </div>
              ) : groupedItems.length === 0 ? (
                <div className="py-10 text-center">
                  <div className="w-12 h-12 rounded-full bg-[#EBF5F5] dark:bg-[#142729] flex items-center justify-center mx-auto mb-3">
                    <Inbox className="w-5 h-5 text-[#7A9596]" />
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold text-[#4F6B6C] dark:text-[#9AB5B6]">
                    Belum ada mutasi pada filter ini
                  </p>
                  <p className="text-[11px] font-medium text-[#7A9596] mt-1">
                    Coba ubah periode ke &quot;Tahunan&quot; atau &quot;Semua&quot;, atau reset kata kunci.
                  </p>
                </div>
              ) : (
                groupedItems.map((group) => (
                  <div key={group.label} className="space-y-2">
                    <div className="flex items-center gap-2 px-1">
                      <span className="text-[10.5px] font-black uppercase tracking-wider text-[#5C7677] dark:text-[#86A4A5]">
                        {group.label}
                      </span>
                      <div className="h-px flex-1 bg-[#E4EFEF] dark:bg-[#1B3134]" />
                      <span className="text-[10px] font-bold text-[#8DA7A8]">
                        {group.items.length}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#F9FCFC] dark:bg-[#132224] border border-[#E4EFEF] dark:border-[#1B3134] divide-y divide-[#EFF6F6] dark:divide-[#1A2F32] overflow-hidden">
                      {group.items.map((item, itemIdx) => {
                        const meta = getMutationMeta(item);
                        const Icon = meta.Icon;
                        const title = getMutationTitle(item);
                        const isPositive = item.delta >= 0;

                        return (
                          <div
                            key={item.id}
                            style={{ "--stagger-i": itemIdx } as React.CSSProperties}
                            className="ft-stagger-item px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-white dark:hover:bg-[#172A2C] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.iconWrapClass}`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="text-xs sm:text-[13px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] truncate leading-snug">
                                  {title}
                                </p>
                                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                  <span
                                    className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md ${meta.badgeClass}`}
                                  >
                                    {meta.label}
                                  </span>
                                  {item.type === "TRANSFER" && item.counterpartAccountName && (
                                    <span className="text-[10px] font-bold text-[#6B8586] dark:text-[#8BA6A7] truncate max-w-[140px]">
                                      {item.direction === "IN" ? "← " : "→ "}
                                      {item.counterpartAccountName}
                                    </span>
                                  )}
                                  {item.type !== "TRANSFER" && item.categoryName && (
                                    <span className="text-[10px] font-bold text-[#6B8586] dark:text-[#8BA6A7] truncate max-w-[120px]">
                                      • {item.categoryName}
                                    </span>
                                  )}
                                  {item.goalName && (
                                    <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 truncate max-w-[120px]">
                                      • {item.goalName}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <p
                                className={`text-xs sm:text-sm font-black tabular-nums leading-tight ${
                                  isPositive
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                }`}
                              >
                                {isPositive ? "+" : "-"}Rp{" "}
                                {Math.abs(item.delta).toLocaleString("id-ID")}
                              </p>
                              <p className="text-[10px] font-bold text-[#7A9596] dark:text-[#7D9B9C] tabular-nums mt-0.5">
                                Saldo Rp {item.balanceAfter.toLocaleString("id-ID")}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Pagination */}
            {filteredItems.length > 0 && (
              <div className="px-4 sm:px-5 py-3 bg-white dark:bg-[#101E20] border-t border-[#E4EFEF] dark:border-[#1B3134] flex items-center justify-between gap-2 shrink-0">
                <p className="text-[10.5px] font-extrabold text-[#6B8586] dark:text-[#86A4A5]">
                  {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredItems.length)} dari{" "}
                  {filteredItems.length} mutasi
                </p>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="p-1.5 rounded-xl border border-[#DCEAEA] dark:border-[#1E3639] bg-[#F7FAFA] dark:bg-[#142527] hover:bg-[#EBF6F6] dark:hover:bg-[#1B3336] disabled:opacity-35 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    </button>
                    <span className="text-[11px] font-black text-[#0F2324] dark:text-[#EAF3F3] px-1.5 tabular-nums">
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="p-1.5 rounded-xl border border-[#DCEAEA] dark:border-[#1E3639] bg-[#F7FAFA] dark:bg-[#142527] hover:bg-[#EBF6F6] dark:hover:bg-[#1B3336] disabled:opacity-35 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
