"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Filter, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { getAuditLogs, type AuditLogItem } from "@/app/actions/audit";
import { parseAuditMetadata } from "@/lib/audit-log-utils";

interface AuditClientPageProps {
  initialData: {
    items: AuditLogItem[];
    total: number;
    page: number;
    totalPages: number;
  };
}

const ACTION_BADGE_MAP: Record<string, { label: string; className: string }> = {
  CREATE: {
    label: "Tambah",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
  },
  UPDATE: {
    label: "Ubah",
    className: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/20",
  },
  DELETE: {
    label: "Hapus",
    className: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20",
  },
  ADJUST: {
    label: "Penyesuaian",
    className: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
  },
};

const ENTITY_LABEL_MAP: Record<string, string> = {
  TRANSACTION: "Transaksi",
  ACCOUNT: "Rekening",
  BILL: "Tagihan",
  DEBT: "Hutang/Piutang",
  GOLD: "Emas",
  BUDGET: "Budget",
  GOAL: "Tabungan",
};

export default function AuditClientPage({ initialData }: AuditClientPageProps) {
  const [data, setData] = useState(initialData);
  const [entityType, setEntityType] = useState("ALL");
  const [action, setAction] = useState("ALL");
  const [isPending, startTransition] = useTransition();

  const fetchPage = (nextPage: number, nextEntity = entityType, nextAction = action) => {
    startTransition(async () => {
      const res = await getAuditLogs({
        entityType: nextEntity,
        action: nextAction,
        page: nextPage,
        limit: 20,
      });
      setData(res);
    });
  };

  const handleEntityChange = (val: string) => {
    setEntityType(val);
    fetchPage(1, val, action);
  };

  const handleActionChange = (val: string) => {
    setAction(val);
    fetchPage(1, entityType, val);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pb-24 pt-2 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/profile"
            className="w-9 h-9 rounded-xl bg-white dark:bg-[#112022] border border-[#E2EEEE] dark:border-[#1D3235] flex items-center justify-center text-[#0F2324] dark:text-[#EAF3F3] hover:bg-[#F3F8F8] dark:hover:bg-[#16292B] transition-colors"
            aria-label="Kembali ke Profil"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#0F2324] dark:text-[#EAF3F3] tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0B6A6D] dark:text-[#55E3A8]" />
              Riwayat Audit
            </h1>
            <p className="text-xs text-[#6B8586] dark:text-[#86A4A5]">
              Catatan aktivitas seluruh modul keuangan ({data.total} entri)
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-[#112022] border border-[#E2EEEE] dark:border-[#1D3235] rounded-2xl p-3.5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#5C7677] dark:text-[#86A4A5]">
          <Filter className="w-3.5 h-3.5" />
          Filter:
        </div>
        <select
          value={entityType}
          onChange={(e) => handleEntityChange(e.target.value)}
          className="text-xs font-semibold bg-[#F6FAFA] dark:bg-[#16292B] border border-[#DCEAEA] dark:border-[#223B3E] rounded-xl px-3 py-1.5 text-[#0F2324] dark:text-[#EAF3F3] outline-none"
        >
          <option value="ALL">Semua Modul</option>
          <option value="TRANSACTION">Transaksi</option>
          <option value="ACCOUNT">Rekening</option>
          <option value="BILL">Tagihan &amp; Cicilan</option>
          <option value="DEBT">Hutang &amp; Piutang</option>
          <option value="GOLD">Aset Emas</option>
          <option value="BUDGET">Budget</option>
          <option value="GOAL">Tabungan</option>
        </select>

        <select
          value={action}
          onChange={(e) => handleActionChange(e.target.value)}
          className="text-xs font-semibold bg-[#F6FAFA] dark:bg-[#16292B] border border-[#DCEAEA] dark:border-[#223B3E] rounded-xl px-3 py-1.5 text-[#0F2324] dark:text-[#EAF3F3] outline-none"
        >
          <option value="ALL">Semua Aksi</option>
          <option value="CREATE">Tambah</option>
          <option value="UPDATE">Ubah</option>
          <option value="DELETE">Hapus</option>
          <option value="ADJUST">Penyesuaian Saldo</option>
        </select>

        {isPending && (
          <Loader2 className="w-4 h-4 animate-spin text-[#0B6A6D] dark:text-[#55E3A8] ml-auto" />
        )}
      </div>

      {/* Audit List */}
      <div className="bg-white dark:bg-[#112022] border border-[#E2EEEE] dark:border-[#1D3235] rounded-2xl divide-y divide-[#EDF4F4] dark:divide-[#1A2E30] overflow-hidden">
        {data.items.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6B8586] dark:text-[#86A4A5]">
            Belum ada catatan audit. Setiap penambahan, perubahan, penghapusan, atau penyesuaian saldo akan otomatis tercatat di sini.
          </div>
        ) : (
          data.items.map((item) => {
            const badge = ACTION_BADGE_MAP[item.action] ?? {
              label: item.action,
              className: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700",
            };
            const entityLabel = ENTITY_LABEL_MAP[item.entityType] ?? item.entityType;
            const meta = parseAuditMetadata(item.metadata);
            const formattedDate = new Date(item.createdAt).toLocaleString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div key={item.id} className="p-4 flex flex-col gap-1.5 hover:bg-[#FAFDFD] dark:hover:bg-[#142527] transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${badge.className}`}>
                      {badge.label}
                    </span>
                    <span className="text-[11px] font-bold text-[#5C7677] dark:text-[#86A4A5]">
                      {entityLabel}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#7A9596] dark:text-[#6B8A8B] tabular-nums">
                    {formattedDate}
                  </span>
                </div>

                <p className="text-xs sm:text-sm font-bold text-[#0F2324] dark:text-[#EAF3F3]">
                  {item.summary}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6B8586] dark:text-[#86A4A5]">
                  {item.actorName && <span>Oleh: {item.actorName}</span>}
                  {meta && typeof meta.note === "string" && meta.note && (
                    <span>Catatan: {meta.note}</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {data.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs font-semibold text-[#5C7677] dark:text-[#86A4A5]">
          <span>
            Halaman {data.page} dari {data.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={data.page <= 1 || isPending}
              onClick={() => fetchPage(data.page - 1)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#112022] border border-[#E2EEEE] dark:border-[#1D3235] disabled:opacity-40 flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={data.page >= data.totalPages || isPending}
              onClick={() => fetchPage(data.page + 1)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#112022] border border-[#E2EEEE] dark:border-[#1D3235] disabled:opacity-40 flex items-center gap-1"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
