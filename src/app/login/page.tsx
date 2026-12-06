"use client";

import { useSearchParams } from "next/navigation";
import LoginForm from "./LoginForm";

export default function LoginPage() {
  const searchParams = useSearchParams();
  const isRegisterMode = searchParams.get("mode") === "register";

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-[#F3F6F6] dark:bg-[#091314] px-4 py-10 sm:py-0">
      
      {/* Premium organic background glows */}
      <div className="absolute top-[-20%] left-[-10%] w-[120%] h-[60%] bg-[radial-gradient(circle,rgba(11,106,109,0.08)_0%,transparent_75%)] dark:bg-[radial-gradient(circle,rgba(16,185,129,0.06)_0%,transparent_75%)] blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[80%] h-[50%] bg-[radial-gradient(circle,rgba(18,134,132,0.06)_0%,transparent_75%)] dark:bg-[radial-gradient(circle,rgba(20,184,166,0.04)_0%,transparent_75%)] blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-sm bg-white dark:bg-[#101E20]/90 border border-[#E4EFEF] dark:border-[#1B3134] backdrop-blur-xl p-8 sm:p-10 rounded-[32px] shadow-[0_16px_40px_rgba(11,106,109,0.08)] dark:shadow-[0_24px_50px_rgba(0,0,0,0.35)]">
        <div className="mb-8 flex flex-col items-center">
          <div className="flex items-center gap-3">
            <div 
              className="w-10 h-10 rounded-[12px] overflow-hidden border border-[#DCEAEA] dark:border-emerald-500/10 shadow-sm dark:shadow-[0_0_15px_rgba(16,185,129,0.12),0_4px_12px_rgba(0,0,0,0.5)]"
            >
              <img src="/logo.png" alt="FinTrack Logo" className="w-full h-full object-cover" />
            </div>
            <h1 className="text-xl font-black text-[#0F2324] dark:text-white tracking-tight leading-none">FinTrack</h1>
          </div>
          <p className="text-[9px] font-bold tracking-[0.25em] text-[#0B6A6D] dark:text-emerald-400/80 uppercase mt-3.5 text-center">
            Amankan masa depan
          </p>
        </div>
        <LoginForm initialMode={isRegisterMode} />
      </div>
    </div>
  );
}

