"use server";

import { db } from "@/db";
import { user } from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { DEFAULT_BOTTOM_NAV_SLOTS, normalizeBottomNavSlots } from "@/lib/bottom-nav";

const DEFAULT_MENU_ORDER = [
  "accounts",
  "income",
  "expenses",
  "bills",
  "budget",
  "savings",
  "gold",
  "members",
  "categories",
  "debts",
  "reports",
] as const;

const VALID_MENU_SET = new Set<string>(DEFAULT_MENU_ORDER);

function sanitizeMenuOrder(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_MENU_ORDER];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && VALID_MENU_SET.has(item) && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  for (const key of DEFAULT_MENU_ORDER) {
    if (!seen.has(key)) {
      result.push(key);
    }
  }
  return result;
}

export async function updateUserMenuOrder(order: string[] | null) {
  const session = await getCachedSession();
  if (!session?.user?.id) {
    return { success: false, error: "Sesi tidak valid. Silakan login ulang." };
  }

  try {
    if (order === null) {
      await db
        .update(user)
        .set({ menuOrder: null, updatedAt: new Date() })
        .where(eq(user.id, session.user.id));
      revalidatePath("/dashboard");
      return { success: true, menuOrder: [...DEFAULT_MENU_ORDER] };
    }

    const sanitized = sanitizeMenuOrder(order);
    await db
      .update(user)
      .set({ menuOrder: JSON.stringify(sanitized), updatedAt: new Date() })
      .where(eq(user.id, session.user.id));

    revalidatePath("/dashboard");
    return { success: true, menuOrder: sanitized };
  } catch (error) {
    console.error("Error updating menu order:", error);
    return { success: false, error: "Gagal menyimpan pengaturan menu." };
  }
}

export async function updateUserBottomNavOrder(slots: string[] | null) {
  const session = await getCachedSession();
  if (!session?.user?.id) {
    return { success: false, error: "Sesi tidak valid. Silakan login ulang." };
  }

  try {
    if (slots === null) {
      await db
        .update(user)
        .set({ bottomNavOrder: null, updatedAt: new Date() })
        .where(eq(user.id, session.user.id));
      revalidatePath("/dashboard", "layout");
      revalidatePath("/dashboard/profile");
      return { success: true, slots: [...DEFAULT_BOTTOM_NAV_SLOTS] };
    }

    const sanitized = normalizeBottomNavSlots(slots);
    await db
      .update(user)
      .set({ bottomNavOrder: JSON.stringify(sanitized), updatedAt: new Date() })
      .where(eq(user.id, session.user.id));

    revalidatePath("/dashboard", "layout");
    revalidatePath("/dashboard/profile");
    return { success: true, slots: sanitized };
  } catch (error) {
    console.error("Error updating bottom nav order:", error);
    return { success: false, error: "Gagal menyimpan pengaturan menu bawah." };
  }
}
