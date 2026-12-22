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
 * using ease-out-cubic. Instantly settles when `prefers-reduced-motion` is enabled.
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
  const fromRef = useRef(safeValue);
  const prevMaskedRef = useRef(masked);

  useEffect(() => {
    const justUnmasked = prevMaskedRef.current && !masked;
    prevMaskedRef.current = masked;

    if (masked) {
      fromRef.current = safeValue;
      return;
    }

    if (reducedMotion || durationMs <= 0) {
      const raf = requestAnimationFrame(() => {
        fromRef.current = safeValue;
        setDisplayValue(safeValue);
      });
      return () => cancelAnimationFrame(raf);
    }

    // When revealing from masked, roll smoothly from 70% -> 100% for a crisp tactile reveal
    const startValue = justUnmasked ? safeValue * 0.72 : fromRef.current;
    const endValue = safeValue;

    if (Math.abs(endValue - startValue) < 0.0001) {
      const raf = requestAnimationFrame(() => setDisplayValue(endValue));
      return () => cancelAnimationFrame(raf);
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startValue + (endValue - startValue) * eased;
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

  if (masked) {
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
