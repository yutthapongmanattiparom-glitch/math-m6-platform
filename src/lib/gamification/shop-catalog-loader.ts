import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { ShopItemCategory, ShopItemRarity } from "@/types/database";

export interface AdminShopCatalogItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: ShopItemCategory;
  rarity: ShopItemRarity;
  price: number;
  imageUrl: string;
  frontImageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface AdminShopCatalogSummary {
  total: number;
  activeCount: number;
  inactiveCount: number;
  byCategory: Record<ShopItemCategory, number>;
  byRarity: Record<ShopItemRarity, number>;
}

export interface AdminShopCatalogData {
  items: AdminShopCatalogItem[];
  summary: AdminShopCatalogSummary;
  migrationPending: boolean;
}

export async function loadAdminShopCatalog(): Promise<AdminShopCatalogData> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("shop_items")
    .select("*")
    .order("category", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("price", { ascending: true });

  const migrationPending = Boolean(
    error && (error.code === "42P01" || error.code === "PGRST205")
  );

  const items: AdminShopCatalogItem[] = (data ?? []).map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    category: row.category,
    rarity: row.rarity,
    price: row.price,
    imageUrl: row.image_url,
    frontImageUrl: row.front_image_url,
    isActive: row.is_active,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  }));

  const byCategory: Record<ShopItemCategory, number> = {
    bg: 0,
    mount: 0,
    outfit: 0,
    hat: 0,
    accessory: 0,
    pet: 0,
  };
  const byRarity: Record<ShopItemRarity, number> = {
    common: 0,
    rare: 0,
    epic: 0,
  };

  let activeCount = 0;
  let inactiveCount = 0;

  for (const item of items) {
    byCategory[item.category] += 1;
    byRarity[item.rarity] += 1;
    if (item.isActive) activeCount += 1;
    else inactiveCount += 1;
  }

  return {
    items,
    summary: {
      total: items.length,
      activeCount,
      inactiveCount,
      byCategory,
      byRarity,
    },
    migrationPending,
  };
}
