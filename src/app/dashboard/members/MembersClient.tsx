"use client";

import { useState } from "react";
import { User, Plus, Edit2, Trash2, Shield, Loader2, Users } from "lucide-react";
import { addMember, updateMember, deactivateMember } from "@/app/actions/members";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { toast } from "sonner";

interface Member {
  id: string;
  name: string;
  isOwner: boolean;
  isActive: boolean;
}

export function MembersClient({ initialMembers }: { initialMembers: Member[] }) {
  const [members, setMembers] = useState(initialMembers);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [memberToDelete, setMemberToDelete] = useState<Member | null>(null);

  const sortedMembers = [...members].sort((a, b) => {
    if (a.isOwner) return -1;
    if (b.isOwner) return 1;
    return a.name.localeCompare(b.name);
  });

  const openAddModal = () => {
    setEditingMember(null);
    setName("");
    setError("");
    setIsModalOpen(true);
  };

  const openEditModal = (member: Member) => {
    setEditingMember(member);
    setName(member.name);
    setError("");
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Silakan isi nama panggilan terlebih dahulu");
      return;
    }

    setLoading(true);
    setError("");

    try {
      if (editingMember) {
        const res = await updateMember(editingMember.id, name);
        if (res.error) throw new Error(res.error);
        
        setMembers(members.map(m => m.id === editingMember.id ? { ...m, name } : m));
        toast.success("Nama anggota berhasil diperbarui");
      } else {
        const res = await addMember(name);
        if (res.error) throw new Error(res.error);
        
        // Optimistic add (will be refreshed on next load anyway)
        setMembers([...members, { id: crypto.randomUUID(), name, isOwner: false, isActive: true }]);
        toast.success("Anggota baru berhasil ditambahkan");
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!memberToDelete) return;
    try {
      const res = await deactivateMember(memberToDelete.id);
      if (res.error) throw new Error(res.error);
      
      setMembers(members.filter(m => m.id !== memberToDelete.id));
      toast.success("Anggota berhasil dihapus");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setMemberToDelete(null);
    }
  };

  return (
    <div className="space-y-5 md:space-y-7 animate-fade-in text-left pb-10">
      {/* Clean Desktop Header (No redundant mobile banner) */}
      <div className="hidden md:flex items-center justify-between gap-4 pb-3 border-b border-[#E4EFEF] dark:border-[#1B3134]">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight leading-tight">
            Anggota Keluarga
          </h1>
          <p className="text-xs md:text-sm font-medium text-[#6B8586] dark:text-[#86A4A5] mt-1">
            Kelola anggota keluarga dan alokasi akun FinTrack Anda.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white hover:opacity-95 px-5 py-3 rounded-2xl font-extrabold text-sm transition-all shadow-lg shadow-teal-900/20 active:scale-95 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Tambah Anggota
        </button>
      </div>

      {/* Mobile Primary Action Row */}
      <div className="flex md:hidden items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-[#101E20] border border-[#E4EFEF] dark:border-[#1B3134] text-xs font-extrabold text-[#0F2324] dark:text-[#EAF3F3]">
          <Users className="w-4 h-4 text-[#0B6A6D] dark:text-[#55E3A8]" />
          <span>{members.length} Anggota Aktif</span>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] text-white hover:opacity-95 px-4 py-2.5 rounded-2xl font-extrabold text-xs transition-all shadow-md shadow-teal-900/20 active:scale-95 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Tambah Anggota
        </button>
      </div>

      <div className="bg-white dark:bg-[#101E20] rounded-[26px] border border-[#E4EFEF] dark:border-[#1B3134] shadow-[0_8px_28px_-12px_rgba(11,106,109,0.08)] overflow-hidden">
        <div className="p-5 md:p-7 flex items-center justify-between gap-4 border-b border-[#EDF5F5] dark:border-[#1B3134]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#E9F7F5] dark:bg-[#132E30] flex items-center justify-center">
              <Users className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
            </div>
            <div>
              <h3 className="font-black text-[#0F2324] dark:text-[#EAF3F3]">Daftar Anggota</h3>
              <p className="text-xs font-medium text-[#6B8586] dark:text-[#86A4A5]">Terdapat {members.length} anggota aktif</p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-[#EEF5F5] dark:divide-[#1B3134]">
          {sortedMembers.map((member) => (
            <div key={member.id} className={`p-5 md:px-7 flex items-center justify-between group transition-colors ${member.isOwner ? 'bg-[#F3FAFA] dark:bg-[#122628] hover:bg-[#EAF6F6] dark:hover:bg-[#163032]' : 'hover:bg-[#F7FBFB] dark:hover:bg-[#152628]'}`}>
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${member.isOwner ? 'bg-[#E1F3F3] dark:bg-[#163638]' : 'bg-[#EEF4F4] dark:bg-[#182B2D]'}`}>
                  {member.isOwner ? <Shield className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" /> : <User className="w-5 h-5 text-[#6B8586] dark:text-[#86A4A5]" />}
                </div>
                <div>
                  <h4 className="font-bold text-[#0F2324] dark:text-[#EAF3F3] flex items-center gap-2">
                    {member.name}
                    {member.isOwner && (
                      <span className="inline-flex items-center gap-1 text-[10px] bg-[#E6F5F5] text-[#0B6A6D] dark:bg-[#163638] dark:text-[#55E3A8] px-2.5 py-0.5 rounded-full font-extrabold uppercase tracking-wider">
                        <Shield className="w-3 h-3" /> Pemilik
                      </span>
                    )}
                  </h4>
                </div>
              </div>
              
              <div className="flex items-center gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => openEditModal(member)}
                  className="p-2 text-[#0B6A6D] dark:text-[#55E3A8] hover:bg-[#E9F7F5] dark:hover:bg-[#163032] rounded-xl transition-colors cursor-pointer"
                  title="Edit Nama"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                {!member.isOwner && (
                  <button
                    onClick={() => setMemberToDelete(member)}
                    className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-colors"
                    title="Hapus"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="fixed inset-0 bg-[#051819]/60 backdrop-blur-md" onClick={() => setIsModalOpen(false)} />
          <div className="relative w-full max-w-md bg-white dark:bg-[#101E20] rounded-[28px] border border-[#E4EFEF] dark:border-[#1B3134] shadow-2xl overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] overflow-y-auto custom-scrollbar">
            <h3 className="text-lg font-black text-[#0F2324] dark:text-[#EAF3F3] mb-1">
              {editingMember ? "Edit Anggota" : "Tambah Anggota"}
            </h3>
            <p className="text-xs font-medium text-[#6B8586] dark:text-[#86A4A5] mb-5">
              Masukkan nama panggilan untuk anggota ini.
            </p>

            <form noValidate onSubmit={handleSave} className="space-y-4">
              {error && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-semibold">
                  {error}
                </div>
              )}
              
              <div>
                <label className="block text-[11px] font-extrabold text-[#5C7677] dark:text-[#86A4A5] uppercase tracking-wider mb-1.5 ml-0.5">
                  Nama Panggilan
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Haikal"
                  required
                  className="w-full px-4 py-3 rounded-2xl border border-[#DCEAEA] dark:border-[#1E3639] bg-[#F4F8F8] dark:bg-[#0B1718] text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3] focus:outline-none focus:ring-2 focus:ring-[#0B6A6D]/20 focus:border-[#0B6A6D] dark:focus:border-[#55E3A8] transition-all"
                />
              </div>

              <div className="flex gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-[#5C7677] dark:text-[#8DA9AA] bg-white dark:bg-[#142527] border border-[#DCEAEA] dark:border-[#1E3639] hover:bg-[#F3F8F8] dark:hover:bg-[#1A2F31] rounded-2xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loading || !name.trim()}
                  className="flex-[1.5] px-4 py-3 text-xs font-black uppercase tracking-wider text-white bg-gradient-to-r from-[#0B6A6D] to-[#158F8C] hover:opacity-95 rounded-2xl transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-teal-900/20 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loading ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog 
        isOpen={memberToDelete !== null}
        onCancel={() => setMemberToDelete(null)}
        onConfirm={confirmDelete}
        title="Hapus Anggota"
        message={memberToDelete ? `Apakah Anda yakin ingin menghapus anggota ${memberToDelete.name}?` : ""}
        confirmLabel="Ya, Hapus"
      />
    </div>
  );
}
