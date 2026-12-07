"use server";

import { db } from "@/db";
import { categories } from "@/db/schema";
import { getCachedSession } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { eq, and, ne, sql } from "drizzle-orm";

function revalidateCategoryPaths() {
  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard/expenses");
  revalidatePath("/dashboard/income");
  revalidatePath("/dashboard/budget");
  revalidatePath("/dashboard/bills");
  revalidatePath("/dashboard");
}

export async function addCategory(name: string, type: string = "EXPENSE") {
  const session = await getCachedSession();
  if (!session?.user) return { error: "Unauthorized" };

  const trimmed = name.trim();
  if (!trimmed) return { error: "Nama kategori wajib diisi" };

  try {
    const existing = await db
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.userId, session.user.id),
          eq(categories.type, type),
          sql`lower(${categories.name}) = lower(${trimmed})`
        )
      )
      .execute();

    if (existing.length > 0) {
      return { error: "Kategori sudah ada" };
    }

    const newCategory = {
      id: crypto.randomUUID(),
      name: trimmed,
      userId: session.user.id,
      type,
    };

    await db.insert(categories).values(newCategory);

    revalidateCategoryPaths();
    return { success: true, category: newCategory };
  } catch {
    return { error: "Gagal menambahkan kategori" };
  }
}

export async function updateCategory(id: string, name: string) {
  const session = await getCachedSession();
  if (!session?.user) return { error: "Unauthorized" };

  const trimmed = name.trim();
  if (!trimmed) return { error: "Nama kategori wajib diisi" };

  try {
    const [target] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, session.user.id)))
      .limit(1)
      .execute();

    if (!target) return { error: "Kategori tidak ditemukan" };

    const duplicate = await db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          eq(categories.userId, session.user.id),
          eq(categories.type, target.type),
          ne(categories.id, id),
          sql`lower(${categories.name}) = lower(${trimmed})`
        )
      )
      .limit(1)
      .execute();

    if (duplicate.length > 0) {
      return { error: "Nama kategori sudah digunakan" };
    }

    await db
      .update(categories)
      .set({ name: trimmed })
      .where(and(eq(categories.id, id), eq(categories.userId, session.user.id)));

    revalidateCategoryPaths();
    return { success: true };
  } catch {
    return { error: "Gagal memperbarui kategori" };
  }
}

export async function deleteCategory(id: string) {
  const session = await getCachedSession();
  if (!session?.user) return { error: "Unauthorized" };

  try {
    await db
      .delete(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, session.user.id)));

    revalidateCategoryPaths();
    return { success: true };
  } catch {
    return { error: "Gagal menghapus kategori" };
  }
}
