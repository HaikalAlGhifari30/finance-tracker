"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, GripVertical, RotateCcw, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { updateUserMenuOrder } from "@/app/actions/menu-preferences";

export interface ServiceTileItem {
  key: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
  ribbon?: string;
}

interface MenuOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  tiles: ServiceTileItem[];
  currentOrder: string[];
  defaultOrder: string[];
  onSaved: (newOrder: string[]) => void;
}

interface DragMeta {
  key: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  initialX: number;
  initialY: number;
}

export default function MenuOrderModal({
  isOpen,
  onClose,
  tiles,
  currentOrder,
  defaultOrder,
  onSaved,
}: MenuOrderModalProps) {
  const [draftOrder, setDraftOrder] = useState<string[]>([]);
  const [dragMeta, setDragMeta] = useState<DragMeta | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const dragMetaRef = useRef<DragMeta | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftOrder(currentOrder);
      setDragMeta(null);
      dragMetaRef.current = null;

      const prevBodyOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";

      return () => {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      };
    }
  }, [isOpen, currentOrder]);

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
      const targetEl = elements.find((el) => el.hasAttribute("data-menu-key"));
      const targetKey = targetEl?.getAttribute("data-menu-key");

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

  if (!isOpen || typeof document === "undefined") return null;

  const tileMap = new Map(tiles.map((t) => [t.key, t]));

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

  const handleResetDraft = () => {
    setDraftOrder(defaultOrder);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await updateUserMenuOrder(draftOrder);
      if (res.success && res.menuOrder) {
        onSaved(res.menuOrder);
        toast.success("Urutan menu berhasil disimpan");
        onClose();
      } else {
        toast.error(res.error || "Gagal menyimpan urutan menu");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan urutan menu");
    } finally {
      setIsSaving(false);
    }
  };

  const draggedTile = dragMeta ? tileMap.get(dragMeta.key) : null;
  const draggedIdx = dragMeta ? draftOrder.indexOf(dragMeta.key) : -1;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] overscroll-none flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#101E20] rounded-t-[28px] sm:rounded-[28px] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B6A6D] to-[#128684] px-5 py-4 flex items-center justify-between text-white shrink-0">
          <div>
            <h3 className="text-base font-black tracking-tight">Atur Posisi Menu</h3>
            <p className="text-[11px] text-white/80 font-medium">
              Tahan & geser menu ke posisi yang diinginkan (1–4 tampil paling atas)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#5C7677] dark:text-[#86A4A5]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0B6A6D]" />
              Slot 1–4 = Menu Utama (Ringkas)
            </span>
            <span>Tahan & geser</span>
          </div>

          <div className="grid grid-cols-4 gap-2.5 select-none touch-none">
            {draftOrder.map((key, idx) => {
              const tile = tileMap.get(key);
              if (!tile) return null;
              const Icon = tile.icon;
              const isTopFour = idx < 4;
              const isDragging = dragMeta?.key === tile.key;

              return (
                <div
                  key={tile.key}
                  data-menu-key={tile.key}
                  onPointerDown={(e) => startDrag(tile.key, e)}
                  className={`relative flex flex-col items-center text-center p-2.5 rounded-2xl border touch-none transition-all duration-200 cursor-grab active:cursor-grabbing ${
                    isDragging
                      ? "opacity-35 scale-95 border-dashed border-[#0B6A6D] bg-[#EBF6F6] dark:bg-[#142D30]"
                      : isTopFour
                        ? "bg-[#F2F9F9] dark:bg-[#13292B] border-[#9AD2D2] dark:border-[#245155] hover:border-[#0B6A6D]/60"
                        : "bg-white dark:bg-[#122224] border-[#E4EFEF] dark:border-[#1B3134] hover:border-[#9AD2D2]"
                  }`}
                >
                  {/* Slot Number */}
                  <span
                    className={`absolute top-1.5 left-1.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center transition-colors ${
                      isTopFour
                        ? "bg-[#0B6A6D] text-white"
                        : "bg-[#E8F0F0] dark:bg-[#1C3235] text-[#5C7677] dark:text-[#86A4A5]"
                    }`}
                  >
                    {idx + 1}
                  </span>

                  {/* Drag Handle */}
                  <GripVertical className="absolute top-1.5 right-1 w-3.5 h-3.5 text-[#8AA5A6]" />

                  <div className="w-10 h-10 mt-2.5 rounded-xl bg-white dark:bg-[#101E20] border border-[#E5EFEF] dark:border-[#1E3639] flex items-center justify-center pointer-events-none">
                    <Icon className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
                  </div>
                  <span className="mt-1.5 text-[10px] font-bold text-[#1B3334] dark:text-[#D5E9E9] leading-tight line-clamp-1 w-full pointer-events-none">
                    {tile.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 pt-3.5 pb-[max(14px,env(safe-area-inset-bottom))] border-t border-[#E4EFEF] dark:border-[#1B3134] bg-[#F8FBFB] dark:bg-[#0D1A1C] flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleResetDraft}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#DCEAEA] dark:border-[#213B3E] bg-white dark:bg-[#101E20] text-xs font-extrabold text-[#4D6869] dark:text-[#9BB5B6] hover:bg-[#F0F7F7] dark:hover:bg-[#15292B] active:scale-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0B6A6D] to-[#128684] text-white text-xs font-black shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>{isSaving ? "Menyimpan..." : "Simpan Urutan"}</span>
          </button>
        </div>
      </div>

      {/* Floating Ghost Card Following Finger / Cursor at 60fps */}
      {dragMeta && draggedTile && (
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
            {draggedIdx + 1}
          </span>
          <GripVertical className="absolute top-1.5 right-1 w-3.5 h-3.5 text-[#0B6A6D] dark:text-[#55E3A8]" />
          <div className="w-10 h-10 mt-2.5 rounded-xl bg-white dark:bg-[#101E20] border border-[#0B6A6D]/30 flex items-center justify-center">
            <draggedTile.icon className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
          </div>
          <span className="mt-1.5 text-[10px] font-extrabold text-[#0B6A6D] dark:text-[#EAF3F3] leading-tight line-clamp-1 w-full">
            {draggedTile.label}
          </span>
        </div>
      )}
    </div>,
    document.body
  );
}
