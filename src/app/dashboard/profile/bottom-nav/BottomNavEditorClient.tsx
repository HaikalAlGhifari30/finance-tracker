"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, GripVertical, Lock, Home, RotateCcw, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  BOTTOM_NAV_OPTIONS,
  DEFAULT_BOTTOM_NAV_SLOTS,
  normalizeBottomNavSlots,
} from "@/lib/bottom-nav";
import { getBottomNavIcon } from "@/lib/bottom-nav-icons";
import { updateUserBottomNavOrder } from "@/app/actions/menu-preferences";

interface DragMeta {
  key: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  initialX: number;
  initialY: number;
}

function buildFullOrder(activeSlots: string[]): string[] {
  const normalized = normalizeBottomNavSlots(activeSlots);
  const activeSet = new Set(normalized);
  const rest = BOTTOM_NAV_OPTIONS.map((o) => o.key).filter((k) => !activeSet.has(k));
  return [...normalized, ...rest];
}

export default function BottomNavEditorClient({
  initialBottomNavSlots,
}: {
  initialBottomNavSlots: string[] | null;
}) {
  const router = useRouter();
  const [draftOrder, setDraftOrder] = useState<string[]>(() =>
    buildFullOrder(initialBottomNavSlots ?? [...DEFAULT_BOTTOM_NAV_SLOTS])
  );
  const [dragMeta, setDragMeta] = useState<DragMeta | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const dragMetaRef = useRef<DragMeta | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!dragMeta) return;

    const updateGhostPosition = (clientX: number, clientY: number) => {
      const meta = dragMetaRef.current;
      if (!meta || !ghostRef.current) return;
      const x = clientX - meta.offsetX;
      const y = clientY - meta.offsetY;
      ghostRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.08)`;
    };

    updateGhostPosition(dragMeta.initialX, dragMeta.initialY);

    const handlePointerMove = (e: PointerEvent) => {
      const meta = dragMetaRef.current;
      if (!meta) return;

      updateGhostPosition(e.clientX, e.clientY);

      const elements = document.elementsFromPoint(e.clientX, e.clientY);
      const targetEl = elements.find((el) => el.hasAttribute("data-nav-key"));
      const targetKey = targetEl?.getAttribute("data-nav-key");

      if (targetKey && targetKey !== meta.key) {
        setDraftOrder((prev) => {
          const fromIdx = prev.indexOf(meta.key);
          const toIdx = prev.indexOf(targetKey);
          if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
          const next = [...prev];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, moved);
          return next;
        });
      }
    };

    const stopDragging = () => {
      dragMetaRef.current = null;
      setDragMeta(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, [dragMeta]);

  const optionMap = new Map(BOTTOM_NAV_OPTIONS.map((o) => [o.key, o]));

  const startDrag = (key: string, e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const meta: DragMeta = {
      key,
      width: rect.width,
      height: rect.height,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      initialX: e.clientX,
      initialY: e.clientY,
    };
    dragMetaRef.current = meta;
    setDragMeta(meta);
  };

  const handleReset = () => {
    setDraftOrder(buildFullOrder([...DEFAULT_BOTTOM_NAV_SLOTS]));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const topThree = draftOrder.slice(0, 3);
      const res = await updateUserBottomNavOrder(topThree);
      if (res.success) {
        toast.success("Menu bawah (Bottom Nav) berhasil disimpan");
        router.push("/dashboard/profile");
        router.refresh();
      } else {
        toast.error(res.error || "Gagal menyimpan menu bawah");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan menu bawah");
    } finally {
      setIsSaving(false);
    }
  };

  const draggedOption = dragMeta ? optionMap.get(dragMeta.key) : null;
  const draggedSlotNum = dragMeta ? draftOrder.indexOf(dragMeta.key) + 2 : -1;
  const DraggedIcon = dragMeta ? getBottomNavIcon(dragMeta.key) : Home;

  return (
    <div className="min-h-[calc(100dvh-120px)] space-y-5 pb-28 md:pb-10 animate-fade-in text-left">
      {/* Full Page Header */}
      <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] rounded-[24px] p-5 text-white shadow-[0_14px_32px_-14px_rgba(9,91,94,0.38)]">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/dashboard/profile"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 px-3 py-1.5 text-xs font-extrabold text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#CCF669]">
            Bottom Nav HP
          </span>
        </div>

        <h1 className="text-xl md:text-2xl font-black tracking-tight mt-3">
          Atur Menu Bawah
        </h1>
        <p className="text-xs text-white/80 font-medium mt-1">
          Tahan &amp; geser menu mana saja ke Slot 2–4 (baris pertama tampil di bar bawah HP). Slot 1 (Utama) tetap terkunci.
        </p>
      </div>

      {/* Drag & Drop Full Grid */}
      <div className="bg-white dark:bg-[#101E20] rounded-[24px] p-4 sm:p-5 border border-[#E4EFEF] dark:border-[#1B3134] shadow-xs space-y-3.5">
        <div className="flex items-center justify-between text-[11px] font-bold text-[#5C7677] dark:text-[#86A4A5]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0B6A6D]" />
            Slot 1–4 = Tampil di Bar Bawah
          </span>
          <span>Tahan &amp; geser</span>
        </div>

        <div className="grid grid-cols-4 gap-2.5 select-none touch-none">
          {/* Locked Slot 1: Utama */}
          <div className="relative flex flex-col items-center text-center p-2.5 rounded-2xl border bg-[#EBF6F6] dark:bg-[#143032] border-[#9AD2D2] dark:border-[#245155]">
            <span className="absolute top-1.5 left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0B6A6D] text-white text-[9px] font-black flex items-center justify-center">
              1
            </span>
            <Lock className="absolute top-1.5 right-1.5 w-3 h-3 text-[#0B6A6D] dark:text-[#55E3A8]" />
            <div className="w-10 h-10 mt-2.5 rounded-xl bg-white dark:bg-[#101E20] border border-[#CBE6E6] dark:border-[#1E3639] flex items-center justify-center">
              <Home className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
            </div>
            <span className="mt-1.5 text-[10px] font-black text-[#0B6A6D] dark:text-[#55E3A8] leading-tight line-clamp-1 w-full">
              Utama
            </span>
          </div>

          {/* Draggable Slots (Positions 2..12) */}
          {draftOrder.map((key, idx) => {
            const opt = optionMap.get(key);
            if (!opt) return null;
            const Icon = getBottomNavIcon(key);
            const slotNumber = idx + 2;
            const isBottomNavActive = idx < 3;
            const isDragging = dragMeta?.key === opt.key;

            return (
              <div
                key={opt.key}
                data-nav-key={opt.key}
                onPointerDown={(e) => startDrag(opt.key, e)}
                className={`relative flex flex-col items-center text-center p-2.5 rounded-2xl border touch-none transition-all duration-200 cursor-grab active:cursor-grabbing ${
                  isDragging
                    ? "opacity-35 scale-95 border-dashed border-[#0B6A6D] bg-[#EBF6F6] dark:bg-[#142D30]"
                    : isBottomNavActive
                      ? "bg-[#F2F9F9] dark:bg-[#13292B] border-[#9AD2D2] dark:border-[#245155] hover:border-[#0B6A6D]/60"
                      : "bg-white dark:bg-[#122224] border-[#E4EFEF] dark:border-[#1B3134] hover:border-[#9AD2D2]"
                }`}
              >
                <span
                  className={`absolute top-1.5 left-1.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center ${
                    isBottomNavActive
                      ? "bg-[#0B6A6D] text-white"
                      : "bg-[#E8F0F0] dark:bg-[#1C3235] text-[#5C7677] dark:text-[#86A4A5]"
                  }`}
                >
                  {slotNumber}
                </span>

                <GripVertical className="absolute top-1.5 right-1 w-3.5 h-3.5 text-[#8AA5A6]" />

                <div className="w-10 h-10 mt-2.5 rounded-xl bg-white dark:bg-[#101E20] border border-[#E5EFEF] dark:border-[#1E3639] flex items-center justify-center pointer-events-none">
                  <Icon className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                </div>
                <span className="mt-1.5 text-[10px] font-bold text-[#1B3334] dark:text-[#D5E9E9] leading-tight line-clamp-1 w-full pointer-events-none">
                  {opt.shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleReset}
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl border border-[#DCEAEA] dark:border-[#213B3E] bg-white dark:bg-[#101E20] text-xs font-extrabold text-[#4D6869] dark:text-[#9BB5B6] hover:bg-[#F0F7F7] dark:hover:bg-[#15292B] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset Default</span>
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white text-xs font-black shadow-md hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Check className="w-4 h-4" />
          )}
          <span>{isSaving ? "Menyimpan..." : "Simpan Menu Bawah"}</span>
        </button>
      </div>

      {/* 60fps Floating Ghost Card */}
      {dragMeta && draggedOption && (
        <div
          ref={ghostRef}
          style={{
            width: dragMeta.width,
            height: dragMeta.height,
            left: 0,
            top: 0,
          }}
          className="fixed z-[110] pointer-events-none flex flex-col items-center text-center p-2.5 rounded-2xl bg-[#E4F4F3] dark:bg-[#173538] border-2 border-[#0B6A6D] shadow-2xl ring-4 ring-[#0B6A6D]/20 select-none will-change-transform"
        >
          <span className="absolute top-1.5 left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0B6A6D] text-white text-[9px] font-black flex items-center justify-center">
            {draggedSlotNum}
          </span>
          <GripVertical className="absolute top-1.5 right-1 w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
          <div className="w-10 h-10 mt-2.5 rounded-xl bg-white dark:bg-[#101E20] border border-[#0B6A6D]/30 flex items-center justify-center">
            <DraggedIcon className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </div>
          <span className="mt-1.5 text-[10px] font-extrabold text-[#0B6A6D] dark:text-[#EAF3F3] leading-tight line-clamp-1 w-full">
            {draggedOption.shortLabel}
          </span>
        </div>
      )}
    </div>
  );
}
