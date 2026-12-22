"use client";

import type { ReactNode } from "react";

export interface SlidingSegmentOption<T extends string> {
  key: T;
  label: string;
  icon?: ReactNode;
}

interface SlidingSegmentProps<T extends string> {
  options: SlidingSegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
  buttonClassName?: string;
  pillClassName?: string;
  variant?: "pill" | "card";
}

/**
 * Morphing segmented control with a smoothly sliding spring highlight pill (240ms).
 * Equal-width columns guarantee zero-measurement 60fps GPU translateX morphing.
 */
export default function SlidingSegment<T extends string>({
  options,
  value,
  onChange,
  className = "",
  buttonClassName = "",
  pillClassName = "",
  variant = "pill",
}: SlidingSegmentProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.key === value)
  );
  const count = Math.max(1, options.length);
  const isCard = variant === "card";

  return (
    <div
      className={`relative grid items-center p-1 ${
        isCard
          ? "rounded-2xl bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639]"
          : "rounded-full bg-white dark:bg-[#101E20] border border-[#DCEAEA] dark:border-[#1E3639]"
      } ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {/* Morphing Active Indicator Pill */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 left-1 ${
          isCard ? "rounded-xl" : "rounded-full"
        } bg-[#0B6A6D] shadow-xs transition-transform duration-[240ms] [transition-timing-function:var(--ft-ease-spring)] ${pillClassName}`}
        style={{
          width: `calc((100% - 8px) / ${count})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />

      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <button
            key={opt.key}
            type="button"
            data-active={active}
            onClick={() => onChange(opt.key)}
            className={`relative z-10 flex items-center justify-center gap-1.5 font-extrabold transition-colors duration-200 cursor-pointer select-none ${
              isCard ? "py-2 px-2 text-[11px]" : "py-1 px-2.5 text-[11px]"
            } ${
              active
                ? "text-white"
                : "text-[#5C7677] dark:text-[#86A4A5] hover:text-[#0F2324] dark:hover:text-white"
            } ${buttonClassName}`}
          >
            {opt.icon}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
