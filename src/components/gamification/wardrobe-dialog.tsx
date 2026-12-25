"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Shirt, Sparkles, User, X } from "lucide-react";
import {
  equipAvatarItemAction,
  updateAvatarBaseAction,
} from "@/app/actions/gamification";
import {
  AvatarStage,
  type AvatarEquippedItems,
} from "@/components/gamification/avatar-stage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import {
  SHOP_CATEGORY_META,
  SHOP_CATEGORY_ORDER,
  SHOP_RARITY_META,
} from "@/lib/gamification/constants";
import type {
  ShopItemModel,
  StudentAvatarState,
} from "@/lib/gamification/profile-loader";
import { cn } from "@/lib/utils";
import type { AvatarBaseCharacter, ShopItemCategory } from "@/types/database";

interface WardrobeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  avatar: StudentAvatarState;
  ownedItems: ShopItemModel[];
  onAvatarChange: (next: StudentAvatarState) => void;
}

function getEquippedIdForCategory(
  avatar: StudentAvatarState,
  category: ShopItemCategory
): string | null {
  switch (category) {
    case "bg":
      return avatar.bgItemId;
    case "mount":
      return avatar.mountItemId;
    case "outfit":
      return avatar.outfitItemId;
    case "hat":
      return avatar.hatItemId;
    case "accessory":
      return avatar.accessoryItemId;
    case "pet":
      return avatar.petItemId;
  }
}

function setEquippedIdForCategory(
  avatar: StudentAvatarState,
  category: ShopItemCategory,
  itemId: string | null
): StudentAvatarState {
  switch (category) {
    case "bg":
      return { ...avatar, bgItemId: itemId };
    case "mount":
      return { ...avatar, mountItemId: itemId };
    case "outfit":
      return { ...avatar, outfitItemId: itemId };
    case "hat":
      return { ...avatar, hatItemId: itemId };
    case "accessory":
      return { ...avatar, accessoryItemId: itemId };
    case "pet":
      return { ...avatar, petItemId: itemId };
  }
}

export function WardrobeDialog({
  open,
  onOpenChange,
  avatar,
  ownedItems,
  onAvatarChange,
}: WardrobeDialogProps) {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<ShopItemCategory>("bg");
  const [isPending, startTransition] = useTransition();

  const itemById = useMemo(
    () => new Map(ownedItems.map((item) => [item.id, item])),
    [ownedItems]
  );

  const equipped: AvatarEquippedItems = useMemo(
    () => ({
      bg: avatar.bgItemId ? itemById.get(avatar.bgItemId) ?? null : null,
      mount: avatar.mountItemId
        ? itemById.get(avatar.mountItemId) ?? null
        : null,
      outfit: avatar.outfitItemId
        ? itemById.get(avatar.outfitItemId) ?? null
        : null,
      hat: avatar.hatItemId ? itemById.get(avatar.hatItemId) ?? null : null,
      accessory: avatar.accessoryItemId
        ? itemById.get(avatar.accessoryItemId) ?? null
        : null,
      pet: avatar.petItemId ? itemById.get(avatar.petItemId) ?? null : null,
    }),
    [avatar, itemById]
  );

  const categoryItems = useMemo(
    () => ownedItems.filter((item) => item.category === activeCategory),
    [ownedItems, activeCategory]
  );

  const currentEquippedId = getEquippedIdForCategory(avatar, activeCategory);

  function handleChangeBase(nextBase: AvatarBaseCharacter) {
    if (avatar.baseCharacter === nextBase || isPending) return;
    const prevAvatar = avatar;
    onAvatarChange({ ...avatar, baseCharacter: nextBase });

    startTransition(async () => {
      const res = await updateAvatarBaseAction(nextBase);
      if (res.error) {
        onAvatarChange(prevAvatar);
        toast.error(res.error);
        return;
      }
      toast.success(res.success ?? "เปลี่ยนตัวละครเรียบร้อยแล้ว");
      router.refresh();
    });
  }

  function handleEquip(category: ShopItemCategory, itemId: string | null) {
    if (isPending) return;
    const prevAvatar = avatar;
    onAvatarChange(setEquippedIdForCategory(avatar, category, itemId));

    startTransition(async () => {
      const res = await equipAvatarItemAction(category, itemId);
      if (res.error) {
        onAvatarChange(prevAvatar);
        toast.error(res.error);
        return;
      }
      toast.success(res.success ?? "อัปเดตการแต่งตัวเรียบร้อยแล้ว");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} maxWidthClassName="max-w-3xl">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-xl">
          <Shirt className="h-5 w-5 text-[#1E40AF]" />
          ห้องแต่งตัว (Wardrobe)
        </DialogTitle>
        <DialogDescription>
          เลือกตัวละครพื้นฐานและสวมใส่ไอเทมที่คุณมีในคลัง พร้อมดูตัวอย่างแบบเรียลไทม์
        </DialogDescription>
      </DialogHeader>

      <div className="mt-5 grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        {/* Live Preview Column */}
        <div className="flex flex-col items-center gap-4">
          <AvatarStage
            baseCharacter={avatar.baseCharacter}
            equipped={equipped}
            size="md"
          />

          <div className="w-full space-y-2">
            <p className="text-center text-xs font-semibold text-muted-foreground">
              ตัวละครพื้นฐาน
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant={avatar.baseCharacter === "male" ? "default" : "outline"}
                disabled={isPending}
                onClick={() => handleChangeBase("male")}
              >
                <User className="h-3.5 w-3.5" />
                <span>นักเรียนชาย</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={
                  avatar.baseCharacter === "female" ? "default" : "outline"
                }
                disabled={isPending}
                onClick={() => handleChangeBase("female")}
              >
                <User className="h-3.5 w-3.5" />
                <span>นักเรียนหญิง</span>
              </Button>
            </div>
            {equipped.mount ? (
              <p className="text-center text-[11px] text-[#1E40AF]">
                กำลังขี่ {equipped.mount.name} (สลับเป็นท่านั่งอัตโนมัติ)
              </p>
            ) : null}
          </div>
        </div>

        {/* Category Tabs & Owned Items */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap gap-1.5">
            {SHOP_CATEGORY_ORDER.map((cat) => {
              const count = ownedItems.filter((i) => i.category === cat).length;
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                    isActive
                      ? "border-[#1E40AF] bg-[#1E40AF] text-white"
                      : "border-border bg-white text-foreground hover:bg-muted"
                  )}
                >
                  <span>{SHOP_CATEGORY_META[cat].shortLabel}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px]",
                      isActive ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-foreground">
                {SHOP_CATEGORY_META[activeCategory].label}
              </p>
              <p className="text-xs text-muted-foreground">
                {SHOP_CATEGORY_META[activeCategory].description}
              </p>
            </div>

            {currentEquippedId ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => handleEquip(activeCategory, null)}
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
                <span>ถอดออก</span>
              </Button>
            ) : null}
          </div>

          {categoryItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-center">
              <Sparkles className="h-6 w-6 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">
                ยังไม่มีไอเทมหมวด{SHOP_CATEGORY_META[activeCategory].label}ในคลัง
              </p>
              <p className="text-xs text-muted-foreground">
                สะสมแต้มพิเศษจากการเข้าเรียนและกิจกรรมเพื่อแลกได้ที่ร้านค้าไอเทม
              </p>
            </div>
          ) : (
            <div className="grid max-h-[320px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {categoryItems.map((item) => {
                const isEquipped = currentEquippedId === item.id;
                const rarityMeta = SHOP_RARITY_META[item.rarity];
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition",
                      isEquipped
                        ? "border-[#1E40AF] bg-blue-50/50 ring-1 ring-[#1E40AF]"
                        : "border-border bg-white hover:border-slate-300"
                    )}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground">
                          {item.name}
                        </p>
                        <Badge
                          variant="outline"
                          className={cn("shrink-0 text-[10px]", rarityMeta.badgeClass)}
                        >
                          {rarityMeta.label}
                        </Badge>
                      </div>
                      {item.description ? (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={isEquipped ? "secondary" : "default"}
                      disabled={isPending}
                      onClick={() =>
                        handleEquip(activeCategory, isEquipped ? null : item.id)
                      }
                      className="w-full"
                    >
                      {isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isEquipped ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>กำลังสวมใส่ (กดเพื่อถอด)</span>
                        </>
                      ) : (
                        <span>สวมใส่</span>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
