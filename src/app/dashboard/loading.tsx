export default function DashboardLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      {/* Top summary skeleton */}
      <div className="h-36 md:h-40 rounded-[28px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E6EFEF] dark:border-[#1B3134]" />

      {/* Action / filter bar skeleton */}
      <div className="flex flex-wrap gap-2.5">
        <div className="h-10 w-28 rounded-2xl bg-white/80 dark:bg-[#101E20]/80 border border-[#E6EFEF] dark:border-[#1B3134]" />
        <div className="h-10 w-36 rounded-2xl bg-white/80 dark:bg-[#101E20]/80 border border-[#E6EFEF] dark:border-[#1B3134]" />
        <div className="h-10 w-24 rounded-2xl bg-white/80 dark:bg-[#101E20]/80 border border-[#E6EFEF] dark:border-[#1B3134]" />
      </div>

      {/* Cards grid skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="h-32 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E6EFEF] dark:border-[#1B3134]" />
        <div className="h-32 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E6EFEF] dark:border-[#1B3134]" />
        <div className="h-32 rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E6EFEF] dark:border-[#1B3134]" />
      </div>

      {/* List skeleton */}
      <div className="rounded-[24px] bg-white/80 dark:bg-[#101E20]/80 border border-[#E6EFEF] dark:border-[#1B3134] p-5 space-y-3">
        <div className="h-5 w-40 rounded-lg bg-[#E6EFEF] dark:bg-[#1B3134]" />
        <div className="h-14 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C]" />
        <div className="h-14 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C]" />
        <div className="h-14 rounded-2xl bg-[#F4F8F8] dark:bg-[#0D1A1C]" />
      </div>
    </div>
  );
}
