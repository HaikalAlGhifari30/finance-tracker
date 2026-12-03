import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Users, User, ChevronDown } from "lucide-react";
import { getMemberColor } from "@/lib/format";

interface Member {
  id: string;
  name: string;
  isOwner: boolean;
  isActive: boolean;
}

interface MemberFilterProps {
  members: Member[];
  className?: string;
  hideAll?: boolean;
  value?: string;
  onChange?: (id: string) => void;
}

export function MemberFilter({ members, className = "", hideAll = false, value, onChange }: MemberFilterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentMember = value !== undefined ? value : (searchParams.get("member") || (hideAll ? (members[0]?.id || "") : "all"));
  const [isOpen, setIsOpen] = useState(false);

  const handleMemberChange = (id: string) => {
    if (onChange) {
      onChange(id);
    } else {
      const params = new URLSearchParams(searchParams.toString());
      if (id === "all") {
        params.delete("member");
      } else {
        params.set("member", id);
      }
      router.push(`${pathname}?${params.toString()}`);
    }
    setIsOpen(false);
  };

  const currentLabel = currentMember === "all" ? "Semua" : (members.find(m => m.id === currentMember)?.name || "Pilih Anggota");

  return (
    <div className={`relative ${className} z-30`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-[18px] bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] shadow-xs hover:bg-[#F3F8F8] dark:hover:bg-[#16292B] transition-all text-xs font-extrabold text-[#0F2324] dark:text-[#EAF3F3] min-w-0 justify-between cursor-pointer"
      >
        <div className="flex items-center gap-1.5 md:gap-2 min-w-0 overflow-hidden">
          {currentMember === "all" ? <Users className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8] shrink-0" /> : <User className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8] shrink-0" />}
          <span className="truncate">{currentLabel}</span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-[#7A9596] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
          <div className="absolute top-full left-0 mt-2 w-56 bg-white dark:bg-[#101E20] rounded-2xl shadow-2xl border border-[#E4EFEF] dark:border-[#1B3134] py-2 z-50 animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-2 mb-1 border-b border-[#EDF5F5] dark:border-[#1B3134]">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#7A9596]">Pilih Anggota</span>
            </div>
            
            {!hideAll && (
              <button
                onClick={() => handleMemberChange("all")}
                className={`w-full flex items-center gap-3 px-5 py-3 text-xs font-bold transition-colors cursor-pointer ${currentMember === 'all' ? 'bg-[#EBF6F6] text-[#0B6A6D] dark:bg-[#143032] dark:text-[#55E3A8]' : 'text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]'}`}
              >
                <Users className={`w-4 h-4 ${currentMember === 'all' ? 'text-[#0B6A6D] dark:text-[#55E3A8]' : 'text-[#7A9596]'}`} />
                Semua Anggota
              </button>
            )}
            
            {members.map((member) => {
              const color = getMemberColor(member.id, members);
              const isSelected = currentMember === member.id;
              return (
                <button
                  key={member.id}
                  onClick={() => handleMemberChange(member.id)}
                  className={`w-full flex items-center gap-3 px-5 py-3 text-xs font-bold transition-colors cursor-pointer ${isSelected ? `${color.bg} ${color.text}` : 'text-[#4F6B6C] dark:text-[#98B4B5] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B]'}`}
                >
                  <div className={`w-2.5 h-2.5 rounded-full ${color.dot}`} />
                  {member.name}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
