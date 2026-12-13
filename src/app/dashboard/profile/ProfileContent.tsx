"use client";

import { useState, useTransition, useRef } from "react";
import { GlassCard } from "@/components/ui/GlassCard";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { Loader2, Camera, LogOut, User, Check, X, Image as ImageIcon, Smartphone, Moon, Sun, ArrowLeft, ChevronRight, Pencil, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { createPortal } from "react-dom";
import { useTheme } from "@/components/ThemeProvider";
import { BOTTOM_NAV_OPTIONS, normalizeBottomNavSlots } from "@/lib/bottom-nav";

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
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  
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
        const compressed = await compressImage(file, 160, 160, 0.6);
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

  const editModalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-300" onClick={() => setShowEditModal(false)} />
      
      <div className="relative w-full max-w-md bg-white dark:bg-[#101E20] rounded-[32px] shadow-2xl overflow-hidden border border-[#E4EFEF] dark:border-[#1B3134] animate-in zoom-in-95 duration-300">
        <div className="px-8 py-6 border-b border-gray-50 dark:border-gray-800 flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/30">
          <h3 className="font-bold text-gray-900 dark:text-white">Edit Profil</h3>
          <button onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-8 space-y-6">
          {/* Avatar Edit Section */}
          <div className="flex flex-col items-center gap-4">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[#0B6A6D] to-[#158F8C] flex items-center justify-center text-white text-3xl font-bold shadow-lg overflow-hidden border-4 border-white dark:border-gray-800">
                {previewImage || image ? (
                  <img src={previewImage || image} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <span>{name.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <button 
                onClick={() => setShowPhotoOptions(true)}
                className="absolute bottom-0 right-0 p-2 bg-emerald-600 text-white rounded-full shadow-lg border-2 border-white dark:border-gray-800 hover:bg-emerald-700"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-widest cursor-pointer hover:underline" onClick={() => setShowPhotoOptions(true)}>
              Ubah Foto
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-widest px-1">Nama Lengkap</label>
              <div className="relative">
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3.5 rounded-2xl border border-[#E4EFEF] dark:border-[#1B3134] bg-gray-50 dark:bg-gray-900/50 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all font-medium"
                  placeholder="Masukkan nama lengkap"
                />
                <User className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button 
              onClick={() => {
                setShowEditModal(false);
                setPreviewImage(null);
                setName(user.name || "");
              }}
              className="flex-1 px-4 py-4 rounded-2xl border-2 border-gray-50 dark:border-gray-800 font-bold text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              Batal
            </button>
            <button 
              onClick={handleUpdate}
              disabled={isPending}
              className="flex-[1.5] bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-bold py-4 rounded-2xl shadow-lg shadow-emerald-500/20 disabled:opacity-70 flex items-center justify-center"
            >
              {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : "Simpan"}
            </button>
          </div>
        </div>
      </div>

      {/* Photo Options Modal (Nested) */}
      {showPhotoOptions && (
        <div className="fixed inset-0 z-[10000] flex items-end justify-center sm:items-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowPhotoOptions(false)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl p-6 animate-in slide-in-from-bottom duration-300">
            <div className="w-12 h-1 bg-gray-200 dark:bg-gray-800 rounded-full mx-auto mb-6 sm:hidden" />
            <h3 className="text-center font-bold text-gray-800 dark:text-white mb-6">Pilih Sumber Foto</h3>
            
            <div className="space-y-3">
              <button 
                onClick={triggerGallery}
                className="w-full flex items-center gap-4 p-4 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors border border-[#E4EFEF] dark:border-[#1B3134]"
              >
                <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 rounded-xl text-emerald-600">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-gray-800 dark:text-white text-sm">Pilih dari Galeri</p>
                  <p className="text-xs text-gray-500">Gunakan foto yang sudah ada</p>
                </div>
              </button>

              <button 
                onClick={triggerCamera}
                className="w-full flex items-center gap-4 p-4 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors border border-[#E4EFEF] dark:border-[#1B3134]"
              >
                <div className="p-3 bg-blue-50 dark:bg-blue-900/30 rounded-xl text-blue-600">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-gray-800 dark:text-white text-sm">Ambil dari Kamera</p>
                  <p className="text-xs text-gray-500">Ambil foto baru sekarang</p>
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
      {/* ==================== MOBILE PROFILE LAYOUT (Single Unified Deep Teal Hero) ==================== */}
      <div className="md:hidden animate-fade-in text-left">
        {/* Full-Bleed Deep Teal Geometric Profile Hero */}
        <section className="fintrack-teal-hero text-white overflow-hidden pt-[calc(env(safe-area-inset-top,0px)+14px)] pb-12 px-4">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 fintrack-geo-pattern" />

          <div className="relative z-10">
            {/* Top Bar: Back + Title on Left */}
            <div className="flex items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <Link
                  href="/dashboard"
                  aria-label="Kembali ke Utama"
                  className="w-10 h-10 rounded-full bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-white active:scale-95 transition-transform"
                >
                  <ArrowLeft className="w-5 h-5" />
                </Link>
                <div>
                  <h1 className="text-base font-black text-white leading-tight">Profil Saya</h1>
                  <p className="text-[11px] font-medium text-white/75">Pengaturan akun & tampilan</p>
                </div>
              </div>
            </div>

            {/* Single Centered Avatar + Identity */}
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <div className="w-24 h-24 rounded-full bg-white/20 ring-4 ring-white/30 flex items-center justify-center text-white text-3xl font-black shadow-xl overflow-hidden">
                  {image ? (
                    <img src={image} alt={user.name} className="w-full h-full object-cover rounded-full" />
                  ) : (
                    <span>{user.name?.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditModal(true)}
                  aria-label="Edit foto dan profil"
                  className="absolute bottom-0 right-0 w-8 h-8 rounded-full fintrack-glow-btn text-[#07484A] flex items-center justify-center active:scale-90 transition-transform"
                >
                  <Camera className="w-4 h-4 stroke-[2.4px]" />
                </button>
              </div>

              <h2 className="mt-3.5 text-xl font-black text-white tracking-tight">
                {user.name}
              </h2>
              <p className="text-xs font-medium text-white/80 mt-0.5">{user.email}</p>
            </div>
          </div>
        </section>

        {/* Curved Sheet Content */}
        <div className="-mt-6 relative z-20 rounded-t-[30px] bg-[#F3F6F6] dark:bg-[#091314] px-4 pt-5 space-y-3.5">
          {success && (
            <div className="p-3.5 bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] text-xs font-bold rounded-2xl border border-[#CBE7E7] dark:border-[#1E4448] flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2">
              <Check className="w-4 h-4" /> Profil berhasil diperbarui!
            </div>
          )}

          {/* Menu Pengaturan Akun */}
          <div className="bg-white dark:bg-[#101E20] rounded-[24px] border border-[#E6EFEF] dark:border-[#1B3134] shadow-[0_8px_28px_-12px_rgba(11,106,109,0.08)] overflow-hidden divide-y divide-[#EEF5F5] dark:divide-[#1B3134]">
            <button
              type="button"
              onClick={() => setShowEditModal(true)}
              className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] transition-colors text-left active:bg-[#EDF6F6]"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-[14px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                  <Pencil className="w-[18px] h-[18px]" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#0F2324] dark:text-[#EAF3F3]">Edit Profil & Foto</p>
                  <p className="text-[11px] font-medium text-[#6B8586] dark:text-[#86A4A5]">Ubah nama lengkap atau foto profil</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8DA7A8] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] transition-colors text-left"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-[14px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#CCF669] flex items-center justify-center shrink-0">
                  {isDark ? <Moon className="w-[18px] h-[18px]" /> : <Sun className="w-[18px] h-[18px]" />}
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#0F2324] dark:text-[#EAF3F3]">Mode Tampilan</p>
                  <p className="text-[11px] font-medium text-[#6B8586] dark:text-[#86A4A5]">
                    {isDark ? "Mode Gelap (Dark)" : "Mode Terang (Light)"}
                  </p>
                </div>
              </div>

              <div className="w-12 h-6 bg-[#C7DADA] dark:bg-[#0E787B] rounded-full relative transition-colors p-0.5 shrink-0">
                <div
                  className={`w-5 h-5 bg-white dark:bg-[#091314] rounded-full shadow-md transition-transform duration-300 flex items-center justify-center ${
                    isDark ? "translate-x-[24px]" : "translate-x-0"
                  }`}
                >
                  {isDark ? (
                    <Moon className="w-3 h-3 text-[#CCF669]" />
                  ) : (
                    <Sun className="w-3 h-3 text-[#0B6A6D]" />
                  )}
                </div>
              </div>
            </button>

            <Link
              href="/dashboard/profile/bottom-nav"
              className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[#F6FAFA] dark:hover:bg-[#152628] transition-colors text-left"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-[14px] bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-[18px] h-[18px]" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#0F2324] dark:text-[#EAF3F3]">Atur Menu Bawah</p>
                  <p className="text-[11px] font-medium text-[#6B8586] dark:text-[#86A4A5] truncate">
                    Utama •{" "}
                    {bottomNavSlots
                      .map((k) => BOTTOM_NAV_OPTIONS.find((o) => o.key === k)?.shortLabel || k)
                      .join(" • ")}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8AA3A4] shrink-0" />
            </Link>
          </div>

          {/* Tombol Keluar */}
          <button
            type="button"
            onClick={() => setShowLogout(true)}
            className="w-full p-4 rounded-[22px] bg-white dark:bg-[#101E20] border border-rose-100 dark:border-rose-900/35 flex items-center justify-between gap-3 hover:bg-rose-50/70 dark:hover:bg-rose-950/25 transition-colors text-left shadow-xs active:scale-[0.99]"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-[14px] bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center shrink-0">
                <LogOut className="w-[18px] h-[18px]" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-rose-600 dark:text-rose-400">Keluar dari Akun</p>
                <p className="text-[11px] font-medium text-rose-400 dark:text-rose-500/80">Akhiri sesi login di perangkat ini</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-rose-300 shrink-0" />
          </button>
        </div>
      </div>

      {/* ==================== DESKTOP PROFILE LAYOUT ==================== */}
      <div className="hidden md:block space-y-8 animate-fade-in px-4 max-w-2xl mx-auto pb-10">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight">Profil Pengguna</h2>
          <p className="text-sm text-[#6B8586] dark:text-[#86A4A5] font-medium mt-1">Informasi personal akun Anda</p>
        </div>

        {success && (
          <div className="p-4 bg-[#E9F7F5] dark:bg-[#132E30] text-[#0B6A6D] dark:text-[#55E3A8] text-sm font-bold rounded-2xl border border-[#CBE7E7] dark:border-[#1E4448] text-center flex items-center justify-center gap-2 mb-4 animate-in fade-in slide-in-from-top-2">
            <Check className="w-4 h-4" /> Profil berhasil diperbarui!
          </div>
        )}

        <GlassCard className="p-0 overflow-hidden shadow-[0_14px_38px_-14px_rgba(11,106,109,0.16)] relative group">
          <div className="h-32 fintrack-teal-hero relative overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 fintrack-geo-pattern" />
          </div>

          <div className="px-10 pb-10 -mt-16 flex flex-col items-center gap-6 relative z-10">
            <div className="w-32 h-32 rounded-full bg-gradient-to-tr from-[#0B6A6D] to-[#158F8C] flex items-center justify-center text-white text-4xl font-black shadow-2xl overflow-hidden border-4 border-white dark:border-[#101E20] group-hover:scale-105 transition-transform duration-500">
              {image ? (
                <img src={image} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <span>{user.name?.charAt(0).toUpperCase()}</span>
              )}
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-2xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight">{user.name}</h3>
              <div className="flex items-center justify-center gap-2 text-[#6B8586] dark:text-[#86A4A5]">
                <User className="w-3.5 h-3.5" />
                <p className="text-sm font-medium">{user.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setShowEditModal(true)}
                className="bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 text-white font-black text-sm uppercase tracking-widest px-8 py-3.5 rounded-2xl shadow-lg shadow-teal-900/20 transition-all active:scale-95 cursor-pointer"
              >
                Edit Profil
              </button>
              <Link
                href="/dashboard/profile/bottom-nav"
                className="inline-flex items-center gap-2 bg-[#EBF6F6] dark:bg-[#152D30] hover:bg-[#DCF0F0] dark:hover:bg-[#1B3A3E] text-[#0B6A6D] dark:text-[#55E3A8] font-black text-xs uppercase tracking-wider px-5 py-3.5 rounded-2xl transition-all active:scale-95 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Atur Menu Bawah HP</span>
              </Link>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Hidden Inputs */}
      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
      <input type="file" ref={cameraInputRef} onChange={handleFileChange} accept="image/*" capture="environment" className="hidden" />

      {/* Portals */}
      {showEditModal && createPortal(editModalContent, document.body)}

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
