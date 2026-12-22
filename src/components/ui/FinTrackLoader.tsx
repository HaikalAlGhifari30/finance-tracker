interface FinTrackLoaderProps {
  variant?: "fullscreen" | "content";
  label?: string;
}

/**
 * Branded FinTrack loading indicator (SSR-safe, zero-JS, dark-mode & reduced-motion aware).
 * Replaces blank screens during initial load, hydration, and route transitions.
 */
export default function FinTrackLoader({
  variant = "content",
  label = "Memuat data...",
}: FinTrackLoaderProps) {
  const isFullscreen = variant === "fullscreen";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={
        isFullscreen
          ? "min-h-[100dvh] w-full bg-[#F8FCFC] dark:bg-[#091314] fintrack-geo-pattern-light flex flex-col items-center justify-center px-6 py-12"
          : "min-h-[58dvh] w-full flex flex-col items-center justify-center px-6 py-16"
      }
    >
      <div className="flex flex-col items-center gap-4">
        {/* Logo + Rotating Teal/Lime Halo Ring */}
        <div className="relative flex items-center justify-center w-24 h-24">
          {/* Ambient soft teal glow */}
          <div
            aria-hidden="true"
            className="ft-loader-glow absolute inset-1 rounded-full bg-gradient-to-tr from-[#0B6A6D]/25 via-[#3FE0A3]/20 to-[#CCF669]/25 blur-md"
          />

          {/* Outer static subtle track */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-[2.5px] border-[#0B6A6D]/12 dark:border-white/10"
          />

          {/* Spinning Deep Teal -> Mint -> Lime Ring */}
          <div
            aria-hidden="true"
            className="ft-loader-ring absolute inset-0 rounded-full border-[2.5px] border-transparent border-t-[#0B6A6D] border-r-[#22B8A6] dark:border-t-[#55E3A8] dark:border-r-[#CCF669]"
          />

          {/* FinTrack Logo Card */}
          <div className="ft-loader-breathe relative z-10 w-16 h-16 rounded-[20px] overflow-hidden bg-white dark:bg-[#101E20] shadow-[0_12px_28px_-10px_rgba(11,106,109,0.45)] ring-2 ring-white/90 dark:ring-[#1E3639]">
            <img
              src="/logo.png"
              alt="FinTrack"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Brand + Animated Dots */}
        <div className="flex flex-col items-center gap-1.5 text-center">
          <span className="font-black text-lg tracking-tight text-[#0F2324] dark:text-[#EAF3F3] leading-none">
            FinTrack
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[11px] font-bold text-[#6B8586] dark:text-[#86A4A5]">
              {label}
            </span>
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span
                className="ft-loader-dot w-1 h-1 rounded-full bg-[#0B6A6D] dark:bg-[#55E3A8]"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="ft-loader-dot w-1 h-1 rounded-full bg-[#158F8C] dark:bg-[#55E3A8]"
                style={{ animationDelay: "150ms" }}
              />
              <span
                className="ft-loader-dot w-1 h-1 rounded-full bg-[#3FE0A3] dark:bg-[#CCF669]"
                style={{ animationDelay: "300ms" }}
              />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
