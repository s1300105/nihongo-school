"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { SHOP, type ShopItem } from "@/lib/game";

export async function buy(_: unknown, formData: FormData): Promise<{ ok: boolean; message: string }> {
  const s = await requireSession();
  const item = String(formData.get("item")) as ShopItem;
  if (!SHOP.some((x) => x.id === item)) return { ok: false, message: "No such item." };
  const { error } = await s.supabase.rpc("buy", { p_item: item });
  if (error) return { ok: false, message: error.message.includes("not enough") ? "Not enough cucumbers yet." : error.message.includes("two") ? "You already hold two." : "Could not buy it." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Done!" };
}
