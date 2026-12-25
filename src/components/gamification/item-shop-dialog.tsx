"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Coins, Loader2, ShoppingBag, Sparkles } from "lucide-react";
import { purchaseShopItemAction } from "@/app/actions/gamification";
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
import type { ShopItemModel } from "@/lib/gamification/profile-loader";
import { cn } from "@/lib/utils";
import type { ShopItemCategory } from "@/types/database";

interface ItemShopDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pointBalance: number;
  shopItems: ShopItemModel[];
  ownedItemIds: string[];
  onPurchaseSuccess: (itemId: string, newBalance: number) => void;
}

export function ItemShopDialog({
  open,
  onOpenChange,
  pointBalance,
  shopItems,
  ownedItemIds,
  onPurchaseSuccess,
}: ItemShopDialogProps) {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<ShopItemCategory>("bg");
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const ownedSet = useMemo(() => new Set(ownedItemIds), [ownedItemIds]);

  const categoryItems = useMemo(
    () => shopItems.filter((item) => item.category === activeCategory),
    [shopItems, activeCategory]
  );

  function handleBuy(item: ShopItemModel) {
    if (isPending || ownedSet.has(item.id) || pointBalance < item.price) return;
    setPurchasingId(item.id);

    startTransition(async () => {
      const res = await purchaseShopItemAction(item.id);
      setPurchasingId(null);

      if (res.error) {
        toast.error(res.error);
        return;
      }

      const nextBalance =
        typeof res.newBalance === "number"
          ? res.newBalance
          : Math.max(0, pointBalance - item.price);
      onPurchaseSuccess(item.id, nextBalance);
      toast.success(res.success ?? `แลก "${item.name}" เรียบร้อยแล้ว`);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} maxWidthClassName="max-w-3xl">
      <DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
          <div>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <ShoppingBag className="h-5 w-5 text-[#1E40AF]" />
              ร้านค้าไอเทม (Item Shop)
            </DialogTitle>
            <DialogDescription className="mt-1">
              ใช้แต้มพิเศษจากการเข้าเรียนและกิจกรรมแลกของแต่งตัว (ไม่กระทบคะแนนและเกรดจริง)
            </DialogDescription>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-amber-900">
            <Coins className="h-4 w-4 text-amber-600" />
            <span className="text-xs font-semibold">แต้มคงเหลือ</span>
            <span className="font-geist text-base font-bold tabular-nums">
              {pointBalance.toLocaleString("th-TH")}
            </span>
          </div>
        </div>
      </DialogHeader>

      <div className="mt-5 space-y-4">
        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {SHOP_CATEGORY_ORDER.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
                  isActive
                    ? "border-[#1E40AF] bg-[#1E40AF] text-white"
                    : "border-border bg-white text-foreground hover:bg-muted"
                )}
              >
                {SHOP_CATEGORY_META[cat].label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          {SHOP_CATEGORY_META[activeCategory].description}
        </p>

        {categoryItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-center">
            <Sparkles className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              ยังไม่มีรายการไอเทมในหมวดนี้
            </p>
          </div>
        ) : (
          <div className="grid max-h-[380px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {categoryItems.map((item) => {
              const isOwned = ownedSet.has(item.id);
              const canAfford = pointBalance >= item.price;
              const isBuyingThis = purchasingId === item.id;
              const rarityMeta = SHOP_RARITY_META[item.rarity];

              return (
                <div
                  key={item.id}
                  className={cn(
                    "flex flex-col justify-between gap-3 rounded-xl border bg-white p-3.5 transition",
                    rarityMeta.borderClass,
                    isOwned ? "bg-slate-50/70" : "hover:shadow-sm"
                  )}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <Badge
                        variant="outline"
                        className={cn("text-[10px] font-bold", rarityMeta.badgeClass)}
                      >
                        {rarityMeta.label}
                      </Badge>
                      <span className="inline-flex items-center gap-1 font-geist text-sm font-bold tabular-nums text-amber-700">
                        <Coins className="h-3.5 w-3.5 text-amber-500" />
                        {item.price}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {item.name}
                      </p>
                      {item.description ? (
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {isOwned ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled
                      className="w-full"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>มีในคลังแล้ว</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canAfford || isPending}
                      onClick={() => handleBuy(item)}
                      className="w-full"
                    >
                      {isBuyingThis ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>กำลังแลก...</span>
                        </>
                      ) : canAfford ? (
                        <>
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>แลก {item.price} แต้ม</span>
                        </>
                      ) : (
                        <span>แต้มไม่พอ (ขาด {item.price - pointBalance})</span>
                      )}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Dialog>
  );
}
