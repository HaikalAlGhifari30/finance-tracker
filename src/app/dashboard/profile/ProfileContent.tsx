"use client";

import { useState, useEffect, useTransition, useRef } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { Loader2, Camera, LogOut, User, Check, X, Image as ImageIcon, Smartphone, Moon, Sun, ArrowLeft, ChevronRight, Pencil, SlidersHorizontal, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { createPortal } from "react-dom";
import { useTheme } from "@/components/ThemeProvider";
import { BOTTOM_NAV_OPTIONS, normalizeBottomNavSlots } from "@/lib/bottom-nav";
import { useAnimatedMount } from "@/components/motion/useMotion";

export default function ProfileContent({
  user,
  initialBottomNavSlots = null,
}: {
  user: any;
  initialBottomNavSlots?: string[] | null;
}) {
  const router = useRouter();
  const { theme, isDark, setTheme } = useTheme();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(user.name || "");
  const [image, setImage] = useState(user.image || "");
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const bottomNavSlots = normalizeBottomNavSlots(initialBottomNavSlots);
  const [showLogout, setShowLogout] = useState(false);
  const [showPhotoOptions, setShowPhotoOptions] = useState(false);
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const editModalMount = useAnimatedMount(showEditModal, 200);
  const photoSheetMount = useAnimatedMount(showPhotoOptions, 200);
  const photoPreviewMount = useAnimatedMount(showPhotoPreview, 200);

  useEffect(() => {
    if (!showEditModal && !showPhotoPreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showPhotoPreview) setShowPhotoPreview(false);
        else if (showPhotoOptions) setShowPhotoOptions(false);
        else setShowEditModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showEditModal, showPhotoOptions, showPhotoPreview]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleUpdate = async () => {
    setError("");
    setSuccess(false);
    startTransition(async () => {
      const finalImage = previewImage || image;
      const { error } = await authClient.updateUser({
        name,
        image: finalImage,
      });

      if (error) {
        setError(error.message || "Gagal memperbarui profil");
      } else {
        setSuccess(true);
        setShowEditModal(false);
        setImage(finalImage);
        setPreviewImage(null);
        router.refresh();
        // Hide success message after 3 seconds
        setTimeout(() => setSuccess(false), 3000);
      }
    });
  };

  const handleLogout = async () => {
    localStorage.removeItem("pwa_session_active");
    await authClient.signOut();
    window.location.replace("/");
  };

  const compressImage = (file: File, maxWidth = 160, maxHeight = 160, quality = 0.6): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
            resolve(compressedDataUrl);
          } else {
            resolve(event.target?.result as string);
          }
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        setError("File harus berupa gambar");
        return;
      }

      try {
        const compressed = await compressImage(file, 480, 480, 0.82);
        setPreviewImage(compressed);
        setShowPhotoOptions(false);
      } catch (err) {
        console.error("Compression error:", err);
        setError("Gagal memproses gambar");
      }
    }
  };

  const triggerGallery = () => fileInputRef.current?.click();
  const triggerCamera = () => cameraInputRef.current?.click();

  const closeEditModal = () => {
    setShowPhotoOptions(false);
    setShowEditModal(false);
    setPreviewImage(null);
    setError("");
    setName(user.name || "");
  };

  const editModalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div
        className={`fixed inset-0 bg-[#051819]/60 backdrop-blur-md ${
          editModalMount.isExiting ? "ft-backdrop-exit pointer-events-none" : "ft-backdrop-enter"
        }`}
        onClick={closeEditModal}
      />

      <div
        className={`relative z-10 w-full max-w-[370px] bg-white dark:bg-[#101E20] rounded-[26px] shadow-[0_24px_60px_-14px_rgba(5,24,25,0.5)] overflow-hidden border border-[#DCEAEA] dark:border-[#1B3134] origin-center ${
          editModalMount.isExiting ? "ft-modal-exit pointer-events-none" : "ft-modal-enter"
        }`}
      >
        {/* Clean Deep Teal Banner Header (No Pattern) */}
        <div className="bg-gradient-to-br from-[#0B6A6D] to-[#128684] dark:from-[#0A4D50] dark:to-[#0E6466] px-5 pt-4 pb-12 relative overflow-hidden">
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-black text-white tracking-tight leading-tight">
                Edit Profil
              </h3>
              <p className="text-[10.5px] font-medium text-white/75 mt-0.5">
                Perbarui foto &amp; nama tampilan
              </p>
            </div>
            <button
              type="button"
              onClick={closeEditModal}
              aria-label="Tutup modal edit profil"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center text-white ft-press-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Overlapping Avatar + Form Body */}
        <div className="px-5 pb-5 -mt-10 relative z-10 space-y-4">
          {/* Avatar Section */}
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-[#0B6A6D] to-[#158F8C] flex items-center justify-center text-white text-2xl font-black shadow-lg overflow-hidden ring-4 ring-white dark:ring-[#101E20]">
                {previewImage || image ? (
                  <img src={previewImage || image} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <span>{name.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowPhotoOptions(true)}
                aria-label="Ubah foto profil"
                className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full fintrack-glow-btn text-[#07484A] flex items-center justify-center ring-2 ring-white dark:ring-[#101E20] ft-press-sm cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 stroke-[2.4px]" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowPhotoOptions(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EBF6F6] dark:bg-[#152D30] hover:bg-[#DCF0F0] dark:hover:bg-[#1B3A3E] text-[#0B6A6D] dark:text-[#55E3A8] text-[10.5px] font-extrabold tracking-wide ft-press-sm cursor-pointer"
            >
              <Camera className="w-3 h-3" />
              <span>Ganti Foto</span>
            </button>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 text-[11px] font-bold text-center">
              {error}
            </div>
          )}

          {/* Name Input */}
          <div className="space-y-1.5">
            <label className="text-[10.5px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider px-0.5 block">
              Nama Lengkap
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7A9596] pointer-events-none" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all text-sm font-bold"
                placeholder="Masukkan nama lengkap"
              />
            </div>
          </div>

          {/* Compact Action Footer */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={closeEditModal}
              className="flex-1 py-2.5 rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] bg-white dark:bg-[#142527] text-[#5C7677] dark:text-[#8DA9AA] font-extrabold text-xs hover:bg-[#F3F8F8] dark:hover:bg-[#1A2F31] ft-press cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleUpdate}
              disabled={isPending || !name.trim()}
              className="flex-[1.5] py-2.5 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-black text-xs rounded-2xl shadow-md shadow-teal-900/20 disabled:opacity-60 flex items-center justify-center gap-1.5 ft-press cursor-pointer"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Simpan Perubahan"}
            </button>
          </div>
        </div>
      </div>

      {/* Photo Options Modal (Centered, FinTrack Compact Style) */}
      {photoSheetMount.mounted && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
          <div
            className={`absolute inset-0 bg-[#051819]/45 backdrop-blur-xs ${
              photoSheetMount.isExiting ? "ft-backdrop-exit pointer-events-none" : "ft-backdrop-enter"
            }`}
            onClick={() => setShowPhotoOptions(false)}
          />
          <div
            className={`relative z-10 w-full max-w-[330px] bg-white dark:bg-[#101E20] rounded-[24px] border border-[#DCEAEA] dark:border-[#1B3134] p-4 sm:p-5 shadow-2xl origin-center ${
              photoSheetMount.isExiting ? "ft-modal-exit pointer-events-none" : "ft-modal-enter"
            }`}
          >
            <div className="flex items-center justify-between mb-3 px-0.5">
              <h3 className="font-black text-sm text-[#0F2324] dark:text-[#EAF3F3]">Pilih Sumber Foto</h3>
              <button
                type="button"
                onClick={() => setShowPhotoOptions(false)}
                className="w-7 h-7 rounded-full bg-[#F2F7F7] dark:bg-[#152A2C] flex items-center justify-center text-[#5C7677] dark:text-[#98B4B5] ft-press-sm cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={triggerGallery}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[#F7FAFA] dark:bg-[#0D1A1C] hover:bg-[#ECF6F6] dark:hover:bg-[#152C2E] border border-[#E4EFEF] dark:border-[#1B3134] ft-press cursor-pointer"
              >
                <div className="w-9 h-9 bg-[#E9F7F5] dark:bg-[#132E30] rounded-xl text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <p className="font-extrabold text-[#0F2324] dark:text-[#EAF3F3] text-xs">Pilih dari Galeri</p>
                  <p className="text-[10.5px] font-medium text-[#6B8586] dark:text-[#86A4A5]">Gunakan foto yang sudah ada</p>
                </div>
              </button>

              <button
                type="button"
                onClick={triggerCamera}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[#F7FAFA] dark:bg-[#0D1A1C] hover:bg-[#ECF6F6] dark:hover:bg-[#152C2E] border border-[#E4EFEF] dark:border-[#1B3134] ft-press cursor-pointer"
              >
                <div className="w-9 h-9 bg-sky-50 dark:bg-sky-950/40 rounded-xl text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <p className="font-extrabold text-[#0F2324] dark:text-[#EAF3F3] text-xs">Ambil dari Kamera</p>
                  <p className="text-[10.5px] font-medium text-[#6B8586] dark:text-[#86A4A5]">Ambil foto baru sekarang</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* ==================== MOBILE PROFILE LAYOUT (Compact & Sleek) ==================== */}
      <div className="md:hidden animate-fade-in text-left flex flex-col min-h-[calc(100dvh-104px)]">
        {/* Compact Deep Teal Geometric Profile Hero */}
        <section className="fintrack-teal-hero text-white overflow-hidden pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-9 px-4">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 fintrack-geo-pattern" />

          <div className="relative z-10">
            {/* Slim Top Bar */}
            <div className="flex items-center justify-between gap-2.5 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Link
                  href="/dashboard"
                  aria-label="Kembali ke Utama"
                  className="w-8 h-8 rounded-full bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-white ft-press-sm shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Link>
                <div className="min-w-0">
                  <h1 className="text-[15px] font-black text-white leading-tight truncate">Profil Saya</h1>
                  <p className="text-[10px] font-medium text-white/75 truncate">Pengaturan akun &amp; tampilan</p>
                </div>
              </div>
            </div>

            {/* Compact Centered Avatar + Identity */}
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => image && setShowPhotoPreview(true)}
                  disabled={!image}
                  aria-label={image ? "Lihat foto profil" : undefined}
                  className={`w-[72px] h-[72px] rounded-full bg-white/20 ring-[3px] ring-white/30 flex items-center justify-center text-white text-2xl font-black shadow-lg overflow-hidden ${image ? "cursor-pointer active:scale-95 transition-transform" : "cursor-default"}`}
                >
                  {image ? (
                    <img src={image} alt={user.name} className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <span>{user.name?.charAt(0).toUpperCase()}</span>
                  )}
                </button>
              </div>

              <h2 className="mt-2.5 text-[17px] font-black text-white tracking-tight leading-tight">
                {user.name}
              </h2>
              <p className="text-[11px] font-medium text-white/80 mt-0.5">{user.email}</p>
            </div>
          </div>
        </section>

        {/* Seamless Curved Sheet (Matching FinTrack Light Geometric Pattern) */}
        <div className="-mt-5 relative z-20 flex-1 rounded-t-[26px] bg-[#F8FCFC] dark:bg-[#091314] fintrack-geo-pattern-light px-4 pt-4 pb-6 space-y-4">
          {success && (
            <div className="px-3.5 py-2.5 bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] text-xs font-bold rounded-2xl border border-[#CBE7E7] dark:border-[#1E4448] flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2">
              <Check className="w-3.5 h-3.5" /> Profil berhasil diperbarui!
            </div>
          )}

          {/* Group 1: Pengaturan Akun & Tampilan (Slim iOS-style Rows) */}
          <div className="space-y-1.5">
            <p className="px-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-[#7A9596] dark:text-[#6B8A8B]">
              Pengaturan
            </p>
            <div className="bg-white/95 dark:bg-[#101E20] rounded-[20px] border border-[#E4EFEF] dark:border-[#1B3134] shadow-[0_6px_22px_-12px_rgba(11,106,109,0.1)] overflow-hidden divide-y divide-[#EEF5F5] dark:divide-[#1B3134]">
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] active:bg-[#EDF6F6] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[10px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                    <Pencil className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
                      Edit Profil &amp; Foto
                    </p>
                    <p className="text-[10.5px] font-medium text-[#6B8586] dark:text-[#86A4A5] truncate mt-0.5">
                      Ubah nama lengkap atau foto profil
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8DA7A8] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setTheme(isDark ? "light" : "dark")}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[10px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#CCF669] flex items-center justify-center shrink-0">
                    {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
                      Mode Tampilan
                    </p>
                    <p className="text-[10.5px] font-medium text-[#6B8586] dark:text-[#86A4A5] mt-0.5">
                      {isDark ? "Mode Gelap (Dark)" : "Mode Terang (Light)"}
                    </p>
                  </div>
                </div>

                <div className="w-10 h-[22px] bg-[#C7DADA] dark:bg-[#0E787B] rounded-full relative transition-colors p-0.5 shrink-0">
                  <div
                    className={`w-[18px] h-[18px] bg-white dark:bg-[#091314] rounded-full shadow-sm transition-transform duration-[240ms] [transition-timing-function:var(--ft-ease-spring)] flex items-center justify-center ${
                      isDark ? "translate-x-[18px]" : "translate-x-0"
                    }`}
                  >
                    {isDark ? (
                      <Moon className="w-2.5 h-2.5 text-[#CCF669]" />
                    ) : (
                      <Sun className="w-2.5 h-2.5 text-[#0B6A6D]" />
                    )}
                  </div>
                </div>
              </button>

              <Link
                href="/dashboard/profile/bottom-nav"
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[10px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
                      Atur Menu Bawah
                    </p>
                    <p className="text-[10.5px] font-medium text-[#6B8586] dark:text-[#86A4A5] truncate mt-0.5">
                      Utama •{" "}
                      {bottomNavSlots
                        .map((k) => BOTTOM_NAV_OPTIONS.find((o) => o.key === k)?.shortLabel || k)
                        .join(" • ")}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8AA3A4] shrink-0" />
              </Link>

              <Link
                href="/dashboard/audit"
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[10px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] leading-tight">
                      Riwayat Audit
                    </p>
                    <p className="text-[10.5px] font-medium text-[#6B8586] dark:text-[#86A4A5] truncate mt-0.5">
                      Log aktivitas transaksi &amp; penyesuaian saldo
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8AA3A4] shrink-0" />
              </Link>
            </div>
          </div>

          {/* Group 2: Sesi Akun (Compact Single-Row Logout Button) */}
          <div className="space-y-1.5">
            <p className="px-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-[#7A9596] dark:text-[#6B8A8B]">
              Sesi
            </p>
            <button
              type="button"
              onClick={() => setShowLogout(true)}
              className="w-full px-3.5 py-2.5 rounded-[18px] bg-white/95 dark:bg-[#101E20] border border-rose-200/70 dark:border-rose-900/40 flex items-center justify-between gap-3 hover:bg-rose-50/70 dark:hover:bg-rose-950/25 text-left shadow-2xs ft-press cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-[10px] bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center shrink-0">
                  <LogOut className="w-3.5 h-3.5" />
                </div>
                <span className="text-[13px] font-extrabold text-rose-600 dark:text-rose-400">
                  Keluar dari Akun
                </span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            </button>
          </div>

          {/* Subtle App Footer */}
          <p className="pt-2 text-center text-[10px] font-bold text-[#8FA8A9] dark:text-[#4F6D6F] tracking-wide">
            FinTrack • v1.1
          </p>
        </div>
      </div>

      {/* ==================== DESKTOP PROFILE LAYOUT (Refined & Proportional) ==================== */}
      <div className="hidden md:block space-y-5 animate-fade-in px-4 max-w-xl mx-auto pb-10">
        <div className="text-center">
          <h2 className="text-2xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight">Profil Pengguna</h2>
          <p className="text-xs text-[#6B8586] dark:text-[#86A4A5] font-medium mt-0.5">Pengaturan akun &amp; tampilan FinTrack</p>
        </div>

        {success && (
          <div className="px-4 py-3 bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] text-xs font-bold rounded-2xl border border-[#CBE7E7] dark:border-[#1E4448] text-center flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2">
            <Check className="w-4 h-4" /> Profil berhasil diperbarui!
          </div>
        )}

        <GlassCard className="p-0 overflow-hidden shadow-[0_14px_38px_-14px_rgba(11,106,109,0.14)] relative">
          <div className="h-24 fintrack-teal-hero relative overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 fintrack-geo-pattern" />
          </div>

          <div className="px-7 pb-6 -mt-11 flex flex-col items-center gap-3 relative z-10">
            <div className="relative">
              <button
                type="button"
                onClick={() => image && setShowPhotoPreview(true)}
                disabled={!image}
                aria-label={image ? "Lihat foto profil" : undefined}
                className={`w-[84px] h-[84px] rounded-full bg-gradient-to-tr from-[#0B6A6D] to-[#158F8C] flex items-center justify-center text-white text-3xl font-black shadow-xl overflow-hidden border-[3px] border-white dark:border-[#101E20] ${image ? "cursor-pointer hover:scale-[1.03] active:scale-95 transition-transform" : "cursor-default"}`}
              >
                {image ? (
                  <img src={image} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <span>{user.name?.charAt(0).toUpperCase()}</span>
                )}
              </button>
            </div>

            <div className="text-center space-y-0.5">
              <h3 className="text-lg font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight">{user.name}</h3>
              <p className="text-xs font-medium text-[#6B8586] dark:text-[#86A4A5]">{user.email}</p>
            </div>

            <div className="w-full pt-2 mt-1 border-t border-[#EEF5F5] dark:border-[#1B3134] divide-y divide-[#EEF5F5] dark:divide-[#1B3134]">
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="w-full py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] rounded-xl transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-[10px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                    <Pencil className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-[13px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] leading-tight">Edit Profil &amp; Foto</p>
                    <p className="text-[10.5px] font-medium text-[#6B8586] dark:text-[#86A4A5]">Ubah nama lengkap atau foto profil</p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8DA7A8]" />
              </button>

              <Link
                href="/dashboard/profile/bottom-nav"
                className="w-full py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] rounded-xl transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[10px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold text-[#0F2324] dark:text-[#EAF3F3] leading-tight">Atur Menu Bawah HP</p>
                    <p className="text-[10.5px] font-medium text-[#6B8586] dark:text-[#86A4A5] truncate">
                      Utama •{" "}
                      {bottomNavSlots
                        .map((k) => BOTTOM_NAV_OPTIONS.find((o) => o.key === k)?.shortLabel || k)
                        .join(" • ")}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8DA7A8] shrink-0" />
              </Link>

              <button
                type="button"
                onClick={() => setShowLogout(true)}
                className="w-full py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-rose-50/70 dark:hover:bg-rose-950/25 rounded-xl transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-[10px] bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center shrink-0">
                    <LogOut className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[13px] font-extrabold text-rose-600 dark:text-rose-400">Keluar dari Akun</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-rose-300" />
              </button>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Hidden Inputs */}
      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
      <input type="file" ref={cameraInputRef} onChange={handleFileChange} accept="image/*" capture="environment" className="hidden" />

      {/* Portals */}
      {editModalMount.mounted && typeof document !== "undefined" && createPortal(editModalContent, document.body)}
      {photoPreviewMount.mounted && image && typeof document !== "undefined" && createPortal(
        <div
          className={`fixed inset-0 z-[100001] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-200 ${!photoPreviewMount.isExiting ? "opacity-100" : "opacity-0"}`}
          onClick={() => setShowPhotoPreview(false)}
        >
          <button
            type="button"
            onClick={() => setShowPhotoPreview(false)}
            aria-label="Tutup pratinjau foto"
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className={`relative max-w-[260px] w-full transition-all duration-200 ${!photoPreviewMount.isExiting ? "scale-100 opacity-100" : "scale-95 opacity-0"}`}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={image}
              alt={user.name}
              className="w-full aspect-square object-cover rounded-full shadow-2xl border-[3px] border-white/25"
            />
            <p className="mt-3 text-center text-sm font-bold text-white/90">{user.name}</p>
          </div>
        </div>,
        document.body
      )}

      {/* Logout Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showLogout}
        title="Konfirmasi Keluar"
        message="Apakah Anda yakin ingin keluar dari akun FinTrack?"
        confirmLabel="Keluar"
        onConfirm={handleLogout}
        onCancel={() => setShowLogout(false)}
      />
    </>
  );
}
