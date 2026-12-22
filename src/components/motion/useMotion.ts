"use client";

import { useState, useEffect } from "react";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return reduced;
}

/**
 * Keeps a modal/popover/button mounted during its exit animation (default 200ms)
 * so components get true enter AND exit transitions without breaking React state.
 */
export function useAnimatedMount(isOpen: boolean, exitDurationMs = 200) {
  const reducedMotion = usePrefersReducedMotion();
  const [shouldRender, setShouldRender] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      const raf = requestAnimationFrame(() => setShouldRender(true));
      return () => cancelAnimationFrame(raf);
    }

    if (reducedMotion || exitDurationMs <= 0) {
      const raf = requestAnimationFrame(() => setShouldRender(false));
      return () => cancelAnimationFrame(raf);
    }

    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, exitDurationMs);
    return () => window.clearTimeout(timer);
  }, [isOpen, exitDurationMs, reducedMotion]);

  const mounted = isOpen || shouldRender;
  const isExiting = !isOpen && shouldRender;

  return { mounted, isExiting };
}
