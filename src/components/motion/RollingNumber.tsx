"use client";

import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "./useMotion";

interface RollingNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  masked?: boolean;
  maskText?: string;
  maximumFractionDigits?: number;
  durationMs?: number;
  className?: string;
}

/**
 * Smoothly rolls numeric values (e.g. Rupiah balances, gold weight) within 200–300ms
 * using ease-out-cubic on both reveal (72% -> 100%) and hide (100% -> 72%).
 * Instantly settles when `prefers-reduced-motion` is enabled.
 */
export default function RollingNumber({
  value,
  prefix = "Rp ",
  suffix = "",
  masked = false,
  maskText = "•••••••",
  maximumFractionDigits = 0,
  durationMs = 260,
  className = "",
}: RollingNumberProps) {
  const reducedMotion = usePrefersReducedMotion();
  const safeValue = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState(safeValue);
  const [isClosingMask, setIsClosingMask] = useState(false);
  const fromRef = useRef(safeValue);
  const prevMaskedRef = useRef(masked);

  useEffect(() => {
    const justUnmasked = prevMaskedRef.current && !masked;
    const justMasked = !prevMaskedRef.current && masked;
    prevMaskedRef.current = masked;

    if (masked) {
      if (!justMasked || reducedMotion || durationMs <= 0) {
        fromRef.current = safeValue;
        const raf = requestAnimationFrame(() => setIsClosingMask(false));
        return () => cancelAnimationFrame(raf);
      }

      // Exact mirror of reveal: roll smoothly from 100% -> 72% over durationMs, then settle on maskText
      const startValue = fromRef.current || safeValue;
      const endValue = safeValue * 0.72;

      if (Math.abs(endValue - startValue) < 0.0001) {
        const raf = requestAnimationFrame(() => setIsClosingMask(false));
        return () => cancelAnimationFrame(raf);
      }

      let rafId = 0;
      const startTime = performance.now();

      const stepClose = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = startValue + (endValue - startValue) * eased;

        setIsClosingMask(true);
        setDisplayValue(current);

        if (t < 1) {
          rafId = requestAnimationFrame(stepClose);
        } else {
          fromRef.current = safeValue;
          setIsClosingMask(false);
        }
      };

      rafId = requestAnimationFrame(stepClose);
      return () => {
        cancelAnimationFrame(rafId);
        fromRef.current = safeValue;
      };
    }

    if (reducedMotion || durationMs <= 0) {
      const raf = requestAnimationFrame(() => {
        setIsClosingMask(false);
        fromRef.current = safeValue;
        setDisplayValue(safeValue);
      });
      return () => cancelAnimationFrame(raf);
    }

    // When revealing from masked, roll smoothly from 72% -> 100% for a crisp tactile reveal
    const startValue = justUnmasked ? safeValue * 0.72 : fromRef.current;
    const endValue = safeValue;

    if (Math.abs(endValue - startValue) < 0.0001) {
      const raf = requestAnimationFrame(() => {
        setIsClosingMask(false);
        setDisplayValue(endValue);
      });
      return () => cancelAnimationFrame(raf);
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startValue + (endValue - startValue) * eased;
      setIsClosingMask(false);
      setDisplayValue(current);

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        fromRef.current = endValue;
        setDisplayValue(endValue);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      fromRef.current = endValue;
    };
  }, [safeValue, masked, reducedMotion, durationMs]);

  if (masked && !isClosingMask) {
    return (
      <span className={`tabular-nums inline-block ${className}`}>
        {prefix}
        {maskText}
        {suffix}
      </span>
    );
  }

  const rounded =
    maximumFractionDigits === 0
      ? Math.round(displayValue)
      : Number(displayValue.toFixed(maximumFractionDigits));

  return (
    <span className={`tabular-nums inline-block ${className}`}>
      {prefix}
      {rounded.toLocaleString("id-ID", { maximumFractionDigits })}
      {suffix}
    </span>
  );
}
