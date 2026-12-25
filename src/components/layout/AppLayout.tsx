"use client";

import { usePathname, useRouter } from "next/navigation";
import { LogOut, Home, Users, List, Plus, CreditCard, Moon, Sun, Settings, ChevronLeft, ChevronRight, TrendingUp, Trophy, TrendingDown, Wallet, LayoutGrid, ArrowLeft, Receipt, Tag, BarChart3, HandCoins, Mic, PenLine } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import { useEffect, useState, useRef, useCallback } from "react";
import { useTheme } from "@/components/ThemeProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { GoldBarIcon } from "@/components/icons/GoldBarIcon";
import ExpenseModal from "@/app/dashboard/expenses/ExpenseModal";
import { getQuickExpenseContext } from "@/app/actions/transactions";
import { BOTTOM_NAV_OPTIONS, normalizeBottomNavSlots } from "@/lib/bottom-nav";
import { getBottomNavIcon } from "@/lib/bottom-nav-icons";
import BackToTopButton from "@/components/motion/BackToTopButton";
import { useAnimatedMount } from "@/components/motion/useMotion";
import FinTrackLoader from "@/components/ui/FinTrackLoader";

export function AppLayout({
  children,
  user,
  initialQuickExpenseData,
  initialBottomNavSlots = null,
}: {
  children: React.ReactNode;
  user?: any;
  initialQuickExpenseData?: {
    categories: any[];
    goals: any[];
    accounts: any[];
    members: any[];
    totalSavings: number;
  } | null;
  initialBottomNavSlots?: string[] | null;
}) {
  const pathname = usePathname();
  const isHomeMobile = pathname === "/dashboard" || pathname === "/dashboard/profile";
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [isClient, setIsClient] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);
  const lastScrollY = useRef(0);

  // Quick Add Expense Modal State (Pre-hydrated from layout for 0ms instant open!)
  const [isQuickExpenseOpen, setIsQuickExpenseOpen] = useState(false);
  const [quickExpenseData, setQuickExpenseData] = useState<{
    categories: any[];
    goals: any[];
    accounts: any[];
    members: any[];
    totalSavings: number;
  }>(
    initialQuickExpenseData ?? {
      categories: [],
      goals: [],
      accounts: [],
      members: [],
      totalSavings: 0,
    }
  );
  const isRefreshingQuickExpenseRef = useRef(false);

  // Keep state synced if server layout revalidates
  useEffect(() => {
    if (initialQuickExpenseData) {
      setQuickExpenseData(initialQuickExpenseData);
    }
  }, [initialQuickExpenseData]);

  const refreshQuickExpenseInBackground = useCallback(async () => {
    if (isRefreshingQuickExpenseRef.current) return;
    isRefreshingQuickExpenseRef.current = true;
    try {
      const ctx = await getQuickExpenseContext();
      if (ctx) {
        setQuickExpenseData(ctx);
      }
    } catch (err) {
      console.error("Failed to refresh quick expense context:", err);
    } finally {
      isRefreshingQuickExpenseRef.current = false;
    }
  }, []);

  const [isQuickDialOpen, setIsQuickDialOpen] = useState(false);
  const [quickExpenseStage, setQuickExpenseStage] = useState<"form" | "voice">("form");
  const quickDialMount = useAnimatedMount(isQuickDialOpen, 200);
  const userMenuMount = useAnimatedMount(showUserMenu, 200);

  const handleOpenQuickExpense = (stage: "form" | "voice" = "form") => {
    setIsQuickDialOpen(false);
    setQuickExpenseStage(stage);
    // Open synchronously in 0ms using pre-hydrated data!
    setIsQuickExpenseOpen(true);
    // Quietly refresh latest balances in the background without blocking UI
    refreshQuickExpenseInBackground();
  };

  useEffect(() => {
    setIsClient(true);
    // On mobile, start with closed sidebar
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  }, []);

  // Set session active flag in localStorage upon mounting dashboard layout
  useEffect(() => {
    if (user) {
      localStorage.setItem("pwa_session_active", "true");
    }
  }, [user]);

  // Sticky header elevation scroll tracker (active on all pages)
  useEffect(() => {
    const onScrollHeader = () => {
      setIsScrolled(window.scrollY > 12);
    };
    onScrollHeader();
    window.addEventListener("scroll", onScrollHeader, { passive: true });
    return () => window.removeEventListener("scroll", onScrollHeader);
  }, [pathname]);

  useEffect(() => {
    // Disable auto-hide on important form/profile pages so it doesn't get in the way
    const isFormPage = pathname.includes('/add') || pathname.includes('/edit') || pathname.includes('/profile');
    if (isFormPage) {
      setShowMobileNav(true);
      return;
    }

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      // If at the very top, always show
      if (currentScrollY < 50) {
        setShowMobileNav(true);
      } 
      // If scrolling down, hide
      else if (currentScrollY > lastScrollY.current) {
        setShowMobileNav(false);
      } 
      // If scrolling up, show
      else {
        setShowMobileNav(true);
      }
      
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [pathname]);

  const handleLogout = async () => {
    localStorage.removeItem("pwa_session_active");
    await authClient.signOut();
    window.location.replace("/");
  };

  const isSuperAdmin = user?.role === "SUPERADMIN" || user?.email === "bokal@gmail.com";

  const mainNavItems = [
    { label: "Dashboard", href: "/dashboard", icon: Home },
    { label: "Pemasukan", href: "/dashboard/income", icon: TrendingUp },
    { label: "Pengeluaran", href: "/dashboard/expenses", icon: TrendingDown },
    { label: "Tagihan Rutin", href: "/dashboard/bills", icon: Receipt },
    { label: "Alokasi Dana", href: "/dashboard/budget", icon: List },
    { label: "Rekening", href: "/dashboard/accounts", icon: Wallet },
    { label: "Tabungan", href: "/dashboard/savings", icon: Trophy },
    { label: "Emas", href: "/dashboard/gold", icon: GoldBarIcon },
    { label: "Anggota", href: "/dashboard/members", icon: Users },
    { label: "Kategori", href: "/dashboard/categories", icon: Tag },
    { label: "Hutang & Piutang", href: "/dashboard/debts", icon: HandCoins },
    { label: "Laporan", href: "/dashboard/reports", icon: BarChart3 },
  ];

  const adminNavItems = [
    { label: "Pengguna", href: "/dashboard/users", icon: Settings },
  ];

  const currentPageLabel = (() => {
    if (pathname.startsWith("/dashboard/income")) return "Pemasukan";
    if (pathname.startsWith("/dashboard/expenses")) return "Pengeluaran";
    if (pathname.startsWith("/dashboard/bills")) return "Tagihan Rutin";
    if (pathname.startsWith("/dashboard/budget")) return "Alokasi Dana";
    if (pathname.startsWith("/dashboard/accounts")) return "Rekening & Transfer";
    if (pathname.startsWith("/dashboard/savings")) return "Tabungan";
    if (pathname.startsWith("/dashboard/gold")) return "Aset Emas";
    if (pathname.startsWith("/dashboard/members")) return "Anggota Keluarga";
    if (pathname.startsWith("/dashboard/profile")) return "Profil Pengguna";
    if (pathname.startsWith("/dashboard/audit")) return "Riwayat Audit";
    if (pathname.startsWith("/dashboard/users")) return "Manajemen Pengguna";
    if (pathname.startsWith("/dashboard/categories")) return "Kategori";
    if (pathname.startsWith("/dashboard/debts")) return "Hutang & Piutang";
    if (pathname.startsWith("/dashboard/reports")) return "Laporan & Analitik";
    return "FinTrack";
  })();

  if (!isClient) {
    return <FinTrackLoader variant="fullscreen" label="Menyiapkan FinTrack" />;
  }

  const renderNavContent = (mobile = false) => (
    <div className="flex flex-col h-full py-4 px-4 overflow-hidden no-scrollbar">
      <div className={`flex items-center gap-3 px-2 mb-6 mt-1 transition-all ${!mobile && !isSidebarOpen && 'justify-center px-0'}`}>
        <div className="flex items-center gap-3 transition-all duration-300">
          <div className="w-10 h-10 min-w-[40px] rounded-2xl flex items-center justify-center shadow-md overflow-hidden bg-transparent">
            <img src="/logo.png" alt="Logo" className="w-full h-full object-cover" />
          </div>
          {(mobile || isSidebarOpen) && (
            <div className="flex flex-col justify-center">
              <h1 className="font-black text-gray-900 dark:text-gray-100 text-xl leading-none tracking-tight">FinTrack</h1>
              <p className="text-[8px] font-bold text-gray-400 dark:text-gray-500 mt-1 uppercase tracking-widest">— Finance Tracking —</p>
            </div>
          )}
        </div>
      </div>

      {(mobile || isSidebarOpen) && <div className="h-px bg-gray-100 dark:bg-gray-800 mx-3 mb-4 opacity-50" />}
      <div className="text-xs font-bold text-gray-400 dark:text-gray-500 mb-2 px-3 tracking-widest whitespace-nowrap overflow-hidden">
        {(mobile || isSidebarOpen) ? "MENU UTAMA" : "MENU"}
      </div>
      
      <nav className="flex-1 space-y-1.5 overflow-y-auto no-scrollbar pb-6">
        {mainNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={!mobile && !isSidebarOpen ? item.label : undefined}
              className={`flex items-center gap-3 rounded-2xl transition-colors font-semibold whitespace-nowrap ft-press ${ (mobile || isSidebarOpen) ? 'px-3.5 py-2.5' : 'px-0 py-2.5 justify-center w-10 h-10 mx-auto'} ${
                isActive 
                  ? "bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white shadow-md shadow-teal-900/15" 
                  : "text-[#587071] dark:text-[#8AA6A7] hover:bg-[#ECF5F5] dark:hover:bg-[#172B2D] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8]"
              }`}
            >
              <Icon className={`mb-0.5 ${(mobile || isSidebarOpen) ? 'w-4 h-4 min-w-[16px]' : 'w-5 h-5'}`} />
              {(mobile || isSidebarOpen) && <span>{item.label}</span>}
            </Link>
          );
        })}

        {isSuperAdmin && (
          <>
            <div className="pt-2 pb-1">
              {(mobile || isSidebarOpen) && <div className="h-px bg-[#E6EFEF] dark:bg-[#1B3134] mx-3 mb-2" />}
              <div className="text-xs font-bold text-[#7C9798] dark:text-[#5A797B] mb-1 px-3 tracking-widest whitespace-nowrap overflow-hidden">
                {(mobile || isSidebarOpen) ? "ADMINISTRASI" : "ADMIN"}
              </div>
            </div>
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={!mobile && !isSidebarOpen ? item.label : undefined}
                  className={`flex items-center gap-3 rounded-2xl transition-colors font-semibold whitespace-nowrap ft-press ${ (mobile || isSidebarOpen) ? 'px-3.5 py-2.5' : 'px-0 py-2.5 justify-center w-10 h-10 mx-auto'} ${
                    isActive 
                      ? "bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white shadow-md shadow-teal-900/15" 
                      : "text-[#587071] dark:text-[#8AA6A7] hover:bg-[#ECF5F5] dark:hover:bg-[#172B2D] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8]"
                  }`}
                >
                  <Icon className={`mb-0.5 ${(mobile || isSidebarOpen) ? 'w-4 h-4 min-w-[16px]' : 'w-5 h-5'}`} />
                  {(mobile || isSidebarOpen) && <span>{item.label}</span>}
                </Link>
              );
            })}
          </>
        )}
      </nav>

      <div className="mt-auto pt-6 border-t border-[#E6EFEF] dark:border-[#1B3134]">
        <div className={`flex flex-col items-center transition-opacity duration-300 ${(mobile || isSidebarOpen) ? 'opacity-100' : 'opacity-0'}`}>
          <p className="text-[10px] font-black text-[#8DA6A7] dark:text-[#4F6D6F] uppercase tracking-[0.2em]">FinTrack System</p>
          <p className="text-[8px] font-bold text-[#9DB4B5] dark:text-[#446062] mt-1">v1.1 • 2026</p>
        </div>
      </div>
    </div>
  );

  const renderHeaderActions = (onTeal = false) => (
    <div className="flex items-center gap-2.5 md:gap-4 relative">
      {/* Mobile Theme Toggle Button */}
      <button
        type="button"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        aria-label="Ganti tema"
        className={`md:hidden w-9 h-9 rounded-full flex items-center justify-center transition-all active:scale-95 ${
          onTeal
            ? "bg-white/15 border border-white/20 text-white backdrop-blur-md hover:bg-white/25"
            : "bg-[#EBF4F4] dark:bg-[#16292B] text-[#0B6A6D] dark:text-[#55E3A8] border border-[#DCEAEA] dark:border-[#213B3E]"
        }`}
      >
        {theme === "dark" ? <Sun className="w-4 h-4 text-[#CCF669]" /> : <Moon className="w-4 h-4" />}
      </button>

      {/* Theme Toggle Button (Desktop) */}
      <div className="hidden md:flex items-center gap-2 bg-[#E9F1F1] dark:bg-[#132426] p-1 rounded-full shadow-inner border border-[#DAE7E7] dark:border-[#1F383B]">
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="w-12 md:w-14 h-6 md:h-7 rounded-full relative flex items-center transition-colors bg-[#C7DADA] dark:bg-[#0E787B] cursor-pointer"
        >
          <div className={`w-4 h-4 md:w-5 md:h-5 bg-white dark:bg-[#091314] rounded-full absolute top-1 shadow-sm transition-transform duration-300 flex items-center justify-center ${theme === 'dark' ? 'translate-x-[26px] md:translate-x-[30px]' : 'translate-x-1'}`}>
            {theme === 'dark' ? <Moon className="w-2.5 md:w-3 h-2.5 md:h-3 text-[#CCF669]" /> : <Sun className="w-2.5 md:w-3 h-2.5 md:h-3 text-[#0B6A6D]" />}
          </div>
        </button>
      </div>

      {/* Profile Avatar & Menu */}
      <div className="relative">
        {/* Mobile View: Direct Link to Profile */}
        <Link
          href="/dashboard/profile"
          className={`md:hidden w-9 h-9 rounded-full font-bold flex items-center justify-center hover:opacity-90 transition-opacity focus:outline-none overflow-hidden text-xs ${
            onTeal
              ? "bg-white/20 ring-2 ring-white/35 text-white backdrop-blur-md"
              : "bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] shadow-md text-white"
          }`}
          title="Profil Pengguna"
        >
          {user?.image ? (
            <img src={user.image} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <span>{user?.name ? user.name.charAt(0).toUpperCase() : (isSuperAdmin ? "A" : "U")}</span>
          )}
        </Link>

        {/* Desktop View: Dropdown Menu */}
        <button 
          onClick={() => setShowUserMenu(!showUserMenu)}
          className="hidden md:flex w-10 h-10 rounded-full bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] shadow-md shadow-teal-900/20 ring-2 ring-white dark:ring-[#1B3134] text-white font-bold items-center justify-center hover:opacity-90 transition-opacity focus:outline-none overflow-hidden text-sm cursor-pointer"
        >
          {user?.image ? (
            <img src={user.image} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <span>{user?.name ? user.name.charAt(0).toUpperCase() : (isSuperAdmin ? "A" : "U")}</span>
          )}
        </button>

        {userMenuMount.mounted && (
          <>
            <div className="fixed inset-0 z-[999]" onClick={() => setShowUserMenu(false)} />
            <div
              className={`absolute top-full right-0 mt-3 w-56 bg-white dark:bg-[#101E20] rounded-3xl shadow-2xl border border-[#E6EFEF] dark:border-[#1B3134] py-3 z-[1000] origin-top-right ${
                userMenuMount.isExiting ? "ft-pop-exit pointer-events-none" : "ft-pop-enter"
              }`}
            >
              <div className="px-5 py-3 border-b border-[#EDF4F4] dark:border-[#1B3134] mb-2">
                <p className="text-[10px] font-black text-[#7C9798] uppercase tracking-widest mb-0.5">Akun Saya</p>
                <p className="text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] truncate">{user?.name}</p>
              </div>

              <Link 
                href="/dashboard/profile" 
                onClick={() => setShowUserMenu(false)}
                className="flex items-center gap-3 px-5 py-2.5 text-sm font-bold text-[#4C6566] dark:text-[#98B4B5] hover:bg-[#ECF5F5] dark:hover:bg-[#162C2E] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8] transition-colors"
              >
                <CreditCard className="w-4 h-4" /> Edit Profil
              </Link>
              <button 
                onClick={() => {
                  setShowUserMenu(false);
                  setShowLogoutConfirm(true);
                }}
                className="w-full flex items-center gap-3 px-5 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Keluar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-[#F8FCFC] dark:bg-[#091314] fintrack-geo-pattern-light flex flex-col md:flex-row transition-colors duration-300">
      
      {/* Mobile Sub-Page Sticky Header — Elevates smoothly with frosted glass on scroll */}
      {!isHomeMobile && (
        <div
          className={`md:hidden sticky top-0 z-30 backdrop-blur-md border-b transition-[background-color,box-shadow,border-color] duration-[240ms] [transition-timing-function:var(--ft-ease-standard)] ${
            isScrolled
              ? "bg-white/92 dark:bg-[#0D1A1C]/92 border-[#D6E8E8] dark:border-[#1F3A3D] shadow-[0_10px_28px_-14px_rgba(9,91,94,0.22)] dark:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.65)]"
              : "bg-[#F8FCFC]/85 dark:bg-[#091314]/85 border-[#E4EFEF]/70 dark:border-[#182B2D]/70 shadow-none"
          }`}
        >
          <div className="flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/dashboard"
                aria-label="Kembali ke Utama"
                className="w-9 h-9 rounded-full bg-white dark:bg-[#101E20] border border-[#E2EEEE] dark:border-[#1E3538] shadow-2xs flex items-center justify-center text-[#0F2324] dark:text-[#EAF3F3] ft-press-sm shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <h1 className="text-[17px] font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight truncate">
                {currentPageLabel}
              </h1>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 bg-white dark:bg-[#101E20] border border-[#E6EFEF] dark:border-[#1B3134] shadow-[0_14px_38px_-16px_rgba(11,106,109,0.14)] hidden md:flex flex-col transition-all duration-300 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        rounded-[28px] my-4 ml-4 h-[calc(100vh-2rem)]
        ${isSidebarOpen ? 'w-64' : 'w-24'}
      `}>
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="hidden md:flex absolute -right-3.5 top-20 bg-white dark:bg-[#101E20] text-[#587071] hover:text-[#0B6A6D] dark:hover:text-[#55E3A8] p-1.5 rounded-full shadow-md border border-[#E2EEEE] dark:border-[#1F383B] z-50 transition-colors cursor-pointer"
        >
          {isSidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {renderNavContent(false)}
      </aside>

      {/* Main Content */}
      <main className={`flex-1 md:p-10 md:pb-10 min-h-[100dvh] flex flex-col transition-all duration-300 ease-in-out ${
        isHomeMobile
          ? 'p-0'
          : 'px-4 pt-4 md:px-10 md:pt-10'
      } ${
        isSidebarOpen ? 'md:ml-[280px]' : 'md:ml-[120px]'
      } pb-[calc(env(safe-area-inset-bottom)+104px)]`}>
        
        {/* Top Header (Desktop) */}
        <header className="hidden md:flex justify-end items-center mb-10 gap-4 relative">
          {renderHeaderActions()}
        </header>

        <ConfirmDialog 
          isOpen={showLogoutConfirm}
          onCancel={() => setShowLogoutConfirm(false)}
          onConfirm={handleLogout}
          title="Konfirmasi Keluar"
          message="Apakah Anda yakin ingin keluar? Sesi Anda akan diakhiri dan tema akan dikembalikan ke mode terang."
          confirmLabel="Ya, Keluar"
        />

        <div className="flex-1 w-full max-w-[1600px] mx-auto">
          {children}
        </div>
      </main>

      {/* Full-Screen Speed-Dial Backdrop with smooth enter/exit animation */}
      {quickDialMount.mounted && (
        <div
          onClick={() => setIsQuickDialOpen(false)}
          className={`md:hidden fixed inset-0 z-[90] bg-black/45 backdrop-blur-xs ${
            quickDialMount.isExiting ? "ft-backdrop-exit pointer-events-none" : "ft-backdrop-enter"
          }`}
        />
      )}

      {/* Mobile Floating Frosted Pill Dock + Detached Circular Teal Action Button */}
      <div
        className={`md:hidden fixed bottom-0 inset-x-0 z-[100] px-4 pb-[max(env(safe-area-inset-bottom),14px)] pointer-events-none transition-[transform,opacity] duration-[260ms] [transition-timing-function:var(--ft-ease-standard)] ${
          showMobileNav ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
        }`}
      >
        <div className="max-w-md mx-auto flex items-center gap-2.5">
          {/* Frosted Glass Pill Bar */}
          <nav
            className={`flex-1 bg-white/95 dark:bg-[#101E20]/95 border border-white/80 dark:border-[#1F3A3D] shadow-[0_12px_34px_-8px_rgba(9,91,94,0.2)] dark:shadow-[0_14px_36px_-8px_rgba(0,0,0,0.65)] rounded-full px-2 py-1.5 flex items-center justify-around transition-opacity duration-200 ${
              isQuickDialOpen ? 'pointer-events-none opacity-35' : 'pointer-events-auto'
            }`}
          >
            <Link
              href="/dashboard"
              className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-full ft-press-sm ${
                pathname === '/dashboard'
                  ? 'text-[#0B6A6D] dark:text-[#55E3A8] bg-[#EBF6F6] dark:bg-[#163032]'
                  : 'text-[#6A8182] dark:text-[#7E9B9C]'
              }`}
            >
              <Home className={`w-[18px] h-[18px] mb-0.5 ${pathname === '/dashboard' ? 'stroke-[2.4px]' : 'stroke-[1.8px]'}`} />
              <span className={`text-[9px] leading-none ${pathname === '/dashboard' ? 'font-extrabold' : 'font-semibold'}`}>Utama</span>
            </Link>

            {normalizeBottomNavSlots(initialBottomNavSlots).map((slotKey) => {
              const opt = BOTTOM_NAV_OPTIONS.find((o) => o.key === slotKey);
              if (!opt) return null;
              const Icon = getBottomNavIcon(slotKey);
              const isActive =
                pathname === opt.href ||
                (opt.href !== "/dashboard" && pathname.startsWith(opt.href + "/"));
              return (
                <Link
                  key={opt.key}
                  href={opt.href}
                  className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-full ft-press-sm ${
                    isActive
                      ? 'text-[#0B6A6D] dark:text-[#55E3A8] bg-[#EBF6F6] dark:bg-[#163032]'
                      : 'text-[#6A8182] dark:text-[#7E9B9C]'
                  }`}
                >
                  <Icon className={`w-[18px] h-[18px] mb-0.5 ${isActive ? 'stroke-[2.4px]' : 'stroke-[1.8px]'}`} />
                  <span className={`text-[9px] leading-none truncate max-w-full px-0.5 ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                    {opt.shortLabel}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Detached Floating Circular Quick-Expense Button + 2 Radial Speed-Dial Circles */}
          <div className="relative shrink-0 pointer-events-auto z-40">
            {quickDialMount.mounted && (
              <>
                {/* Top-Right Circle: Suara (Voice) */}
                <button
                  type="button"
                  onClick={() => handleOpenQuickExpense("voice")}
                  aria-label="Catat Pengeluaran via Suara"
                  className={`absolute -top-[84px] right-0.5 flex flex-col items-center gap-1 origin-bottom-right cursor-pointer group ${
                    quickDialMount.isExiting ? "ft-pop-exit pointer-events-none" : "ft-pop-enter"
                  }`}
                >
                  <span className="w-12 h-12 rounded-full bg-white dark:bg-[#132628] text-rose-600 dark:text-rose-400 border-2 border-rose-200 dark:border-rose-800/70 shadow-xl flex items-center justify-center ft-press-sm">
                    <Mic className="w-5 h-5 stroke-[2.3px]" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-900/90 text-white text-[9.5px] font-black shadow-sm whitespace-nowrap">
                    Suara
                  </span>
                </button>

                {/* Top-Left Circle: Manual */}
                <button
                  type="button"
                  onClick={() => handleOpenQuickExpense("form")}
                  aria-label="Catat Pengeluaran Manual"
                  style={quickDialMount.isExiting ? undefined : { animationDelay: "32ms" }}
                  className={`absolute -top-[42px] right-[72px] flex flex-col items-center gap-1 origin-bottom-right cursor-pointer group ${
                    quickDialMount.isExiting ? "ft-pop-exit pointer-events-none" : "ft-pop-enter"
                  }`}
                >
                  <span className="w-12 h-12 rounded-full bg-white dark:bg-[#132628] text-[#0B6A6D] dark:text-[#55E3A8] border-2 border-[#CFE6E6] dark:border-[#245155] shadow-xl flex items-center justify-center ft-press-sm">
                    <PenLine className="w-5 h-5 stroke-[2.3px]" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-900/85 text-white text-[9.5px] font-black shadow-sm whitespace-nowrap">
                    Manual
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setIsQuickDialOpen((v) => !v)}
              aria-label={isQuickDialOpen ? "Tutup menu cepat" : "Catat Pengeluaran"}
              title="Catat Pengeluaran"
              className={`w-[54px] h-[54px] rounded-full flex items-center justify-center ft-press-sm cursor-pointer text-white ring-2 ring-white/90 dark:ring-[#1F3A3D] transition-[background-image,box-shadow,transform] duration-[240ms] [transition-timing-function:var(--ft-ease-spring)] ${
                isQuickDialOpen
                  ? "bg-gradient-to-tr from-[#0F2324] via-[#173638] to-[#1F4A4D] shadow-[0_12px_28px_-6px_rgba(11,106,109,0.5)]"
                  : "bg-gradient-to-tr from-[#E11D48] via-[#F43F5E] to-[#FB7185] shadow-[0_12px_28px_-6px_rgba(225,29,72,0.55)]"
              }`}
            >
              <Plus className={`w-6 h-6 stroke-[2.8px] transition-transform duration-[240ms] [transition-timing-function:var(--ft-ease-spring)] ${isQuickDialOpen ? "rotate-45" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Floating Back to Top Button (Global) */}
      <BackToTopButton hidden={isQuickDialOpen} />

      {/* Global Quick Add Expense Modal (0ms Instant Open, Direct Input) */}
      <ExpenseModal
        isOpen={isQuickExpenseOpen}
        onClose={() => {
          setIsQuickExpenseOpen(false);
          refreshQuickExpenseInBackground();
          router.refresh();
        }}
        mode="create"
        initialStage={quickExpenseStage}
        categories={quickExpenseData.categories}
        goals={quickExpenseData.goals}
        accounts={quickExpenseData.accounts}
        totalSavings={quickExpenseData.totalSavings}
        members={quickExpenseData.members}
        currentMember="all"
      />
    </div>
  );
}
