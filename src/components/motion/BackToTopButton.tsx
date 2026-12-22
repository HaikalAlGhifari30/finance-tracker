"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useAnimatedMount, usePrefersReducedMotion } from "./useMotion";

interface BackToTopButtonProps {
  threshold?: number;
  hidden?: boolean;
}

/**
 * Floating "Back to Top" button with spring enter & smooth exit animation.
 * Positioned cleanly above mobile bottom navigation without clashing with the FAB speed-dial.
 */
export default function BackToTopButton({ threshold = 360, hidden = false }: BackToTopButtonProps) {
  const [visible, setVisible] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const { mounted, isExiting } = useAnimatedMount(visible && !hidden, 200);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > threshold);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);

  if (!mounted) return null;

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Kembali ke atas"
      title="Kembali ke atas"
      className={`fixed z-40 right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+92px)] md:right-7 md:bottom-24 w-10 h-10 rounded-full bg-white/92 dark:bg-[#132628]/92 text-[#0B6A6D] dark:text-[#55E3A8] border border-[#CFE4E4] dark:border-[#244447] shadow-[0_10px_24px_-8px_rgba(11,106,109,0.35)] backdrop-blur-md flex items-center justify-center hover:bg-[#0B6A6D] hover:text-white dark:hover:bg-[#194043] origin-bottom ft-press cursor-pointer ${
        isExiting ? "ft-pop-exit pointer-events-none" : "ft-pop-enter"
      }`}
    >
      <ArrowUp className="w-4 h-4 stroke-[2.5]" />
    </button>
  );
}
