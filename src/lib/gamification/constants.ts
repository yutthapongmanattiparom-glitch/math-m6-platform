import type {
  AvatarBaseCharacter,
  ShopItemCategory,
  ShopItemRarity,
} from "@/types/database";

export const SHOP_CATEGORY_ORDER: ShopItemCategory[] = [
  "bg",
  "mount",
  "outfit",
  "hat",
  "accessory",
  "pet",
];

export const SHOP_CATEGORY_META: Record<
  ShopItemCategory,
  { label: string; shortLabel: string; description: string }
> = {
  bg: {
    label: "พื้นหลัง",
    shortLabel: "พื้นหลัง",
    description: "ฉากหลังกรอบโปรไฟล์",
  },
  mount: {
    label: "พาหนะ / สัตว์ขี่",
    shortLabel: "พาหนะ",
    description: "สวมใส่แล้วตัวละครจะเปลี่ยนเป็นท่านั่งอัตโนมัติ",
  },
  outfit: {
    label: "ชุดแต่งกาย",
    shortLabel: "ชุด",
    description: "เสื้อผ้าและชุดพิเศษ",
  },
  hat: {
    label: "หมวก / ศีรษะ",
    shortLabel: "หมวก",
    description: "หมวกและมงกุฎ",
  },
  accessory: {
    label: "เครื่องประดับ",
    shortLabel: "อุปกรณ์",
    description: "แว่นตา หูฟัง และปีกพิเศษ",
  },
  pet: {
    label: "สัตว์เลี้ยงคู่ใจ",
    shortLabel: "สัตว์เลี้ยง",
    description: "เพื่อนร่วมเรียนเคียงข้างตัวละคร",
  },
};

export const SHOP_RARITY_META: Record<
  ShopItemRarity,
  { label: string; badgeClass: string; borderClass: string }
> = {
  common: {
    label: "Common",
    badgeClass: "border-slate-300 bg-slate-100 text-slate-700",
    borderClass: "border-slate-200",
  },
  rare: {
    label: "Rare",
    badgeClass: "border-blue-300 bg-blue-50 text-[#1E40AF]",
    borderClass: "border-blue-300",
  },
  epic: {
    label: "Epic",
    badgeClass: "border-amber-400 bg-amber-50 text-amber-800",
    borderClass: "border-amber-400",
  },
};

export function getBaseCharacterImagePath(
  baseCharacter: AvatarBaseCharacter,
  isMounted: boolean
): string {
  const pose = isMounted ? "sit" : "stand";
  return `/avatars/base/${baseCharacter}_${pose}.png`;
}

export type AvatarLayerSlot =
  | "bg"
  | "mount_back"
  | "mount_front"
  | "pet"
  | "base"
  | "outfit"
  | "accessory"
  | "hat";

export interface AvatarLayerTransform {
  offsetX: number; // percentage of stage width (-50..50)
  offsetY: number; // percentage of stage height (-50..50)
  scale: number; // multiplier (e.g. 1 = 100%)
}

export const AVATAR_CATEGORY_TRANSFORMS: Record<
  AvatarLayerSlot,
  { stand: AvatarLayerTransform; mounted: AvatarLayerTransform }
> = {
  bg: {
    stand: { offsetX: 0, offsetY: 0, scale: 1 },
    mounted: { offsetX: 0, offsetY: 0, scale: 1 },
  },
  mount_back: {
    stand: { offsetX: 0, offsetY: 14, scale: 0.94 },
    mounted: { offsetX: 0, offsetY: 14, scale: 0.94 },
  },
  mount_front: {
    stand: { offsetX: 0, offsetY: 14, scale: 0.94 },
    mounted: { offsetX: 0, offsetY: 14, scale: 0.94 },
  },
  pet: {
    stand: { offsetX: 28, offsetY: 26, scale: 0.36 },
    mounted: { offsetX: 30, offsetY: 24, scale: 0.34 },
  },
  base: {
    stand: { offsetX: 0, offsetY: 4, scale: 0.88 },
    mounted: { offsetX: 0, offsetY: -6, scale: 0.78 },
  },
  outfit: {
    stand: { offsetX: 0, offsetY: 10, scale: 0.54 },
    mounted: { offsetX: 0, offsetY: 0, scale: 0.48 },
  },
  accessory: {
    stand: { offsetX: 0, offsetY: -18, scale: 0.42 },
    mounted: { offsetX: 0, offsetY: -25, scale: 0.37 },
  },
  hat: {
    stand: { offsetX: 0, offsetY: -34, scale: 0.44 },
    mounted: { offsetX: 0, offsetY: -39, scale: 0.39 },
  },
};

/**
 * Optional per-item transform overrides keyed by `shop_items.code`
 * (or image filename stem without extension) for fine-tuning alignment.
 */
export const AVATAR_ITEM_TRANSFORM_OVERRIDES: Record<
  string,
  Partial<{
    stand: Partial<AvatarLayerTransform>;
    mounted: Partial<AvatarLayerTransform>;
  }>
> = {
  // Hats
  gold_crown: {
    stand: { offsetY: -35, scale: 0.38 },
    mounted: { offsetY: -40, scale: 0.34 },
  },
  hat_crown_pi: {
    stand: { offsetY: -35, scale: 0.38 },
    mounted: { offsetY: -40, scale: 0.34 },
  },
  math_wizard: {
    stand: { offsetY: -36, scale: 0.48 },
    mounted: { offsetY: -41, scale: 0.42 },
  },
  // Accessories
  glasses_round: {
    stand: { offsetY: -17, scale: 0.34 },
    mounted: { offsetY: -24, scale: 0.3 },
  },
  acc_glasses_round: {
    stand: { offsetY: -17, scale: 0.34 },
    mounted: { offsetY: -24, scale: 0.3 },
  },
  headphones: {
    stand: { offsetY: -20, scale: 0.44 },
    mounted: { offsetY: -27, scale: 0.39 },
  },
  acc_headphones: {
    stand: { offsetY: -20, scale: 0.44 },
    mounted: { offsetY: -27, scale: 0.39 },
  },
  // Outfits
  pastel_hoodie: {
    stand: { offsetY: 11, scale: 0.56 },
    mounted: { offsetY: 1, scale: 0.49 },
  },
  // Pets
  orange_cat: {
    stand: { offsetX: 29, offsetY: 27, scale: 0.36 },
    mounted: { offsetX: 31, offsetY: 25, scale: 0.33 },
  },
  // Mounts
  e_scooter: {
    mounted: { offsetY: 16, scale: 0.9 },
  },
  vintage_bike: {
    mounted: { offsetY: 15, scale: 0.94 },
  },
  pastel_vespa: {
    mounted: { offsetY: 15, scale: 0.95 },
  },
  blue_superbike: {
    mounted: { offsetY: 15, scale: 0.96 },
  },
  red_sportbike: {
    mounted: { offsetY: 15, scale: 0.96 },
  },
  giant_corgi: {
    mounted: { offsetY: 14, scale: 0.96 },
  },
  unicorn: {
    mounted: { offsetY: 12, scale: 0.98 },
  },
  sky_dragon: {
    mounted: { offsetY: 10, scale: 1.0 },
  },
};

function extractFileStem(imageUrl?: string | null): string | null {
  if (!imageUrl) return null;
  const filename = imageUrl.split("/").pop();
  if (!filename) return null;
  return filename.replace(/\.[^.]+$/, "");
}

export function getAvatarLayerTransform(
  slot: AvatarLayerSlot,
  isMounted: boolean,
  itemCode?: string | null,
  imageUrl?: string | null
): AvatarLayerTransform {
  const poseKey = isMounted ? "mounted" : "stand";
  const base = AVATAR_CATEGORY_TRANSFORMS[slot][poseKey];
  const stem = extractFileStem(imageUrl);
  const override =
    (itemCode ? AVATAR_ITEM_TRANSFORM_OVERRIDES[itemCode]?.[poseKey] : undefined) ??
    (stem ? AVATAR_ITEM_TRANSFORM_OVERRIDES[stem]?.[poseKey] : undefined);

  if (!override) return base;
  return {
    offsetX: override.offsetX ?? base.offsetX,
    offsetY: override.offsetY ?? base.offsetY,
    scale: override.scale ?? base.scale,
  };
}

export function formatAvatarTransformStyle(
  transform: AvatarLayerTransform
): string {
  return `translate(${transform.offsetX}%, ${transform.offsetY}%) scale(${transform.scale})`;
}
