"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  FileSearch,
  Image as ImageIcon,
  ImageOff,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Search,
  Sparkles,
  User,
  XCircle,
} from "lucide-react";
import {
  AvatarStage,
  type AvatarEquippedItems,
} from "@/components/gamification/avatar-stage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  SHOP_CATEGORY_META,
  SHOP_CATEGORY_ORDER,
  SHOP_RARITY_META,
} from "@/lib/gamification/constants";
import type { ShopItemModel } from "@/lib/gamification/profile-loader";
import type {
  AdminShopCatalogItem,
  AdminShopCatalogSummary,
} from "@/lib/gamification/shop-catalog-loader";
import { cn } from "@/lib/utils";
import type {
  AvatarBaseCharacter,
  ShopItemCategory,
  ShopItemRarity,
} from "@/types/database";

interface AdminShopCatalogProps {
  items: AdminShopCatalogItem[];
  summary: AdminShopCatalogSummary;
}

const RARITY_ORDER: ShopItemRarity[] = ["common", "rare", "epic"];

function buildSingleItemPreview(
  item: AdminShopCatalogItem
): AvatarEquippedItems {
  const model: ShopItemModel = {
    id: item.id,
    code: item.code,
    name: item.name,
    description: item.description,
    category: item.category,
    rarity: item.rarity,
    price: item.price,
    imageUrl: item.imageUrl,
    frontImageUrl: item.frontImageUrl,
    sortOrder: item.sortOrder,
  };

  return {
    bg: item.category === "bg" ? model : null,
    mount: item.category === "mount" ? model : null,
    outfit: item.category === "outfit" ? model : null,
    hat: item.category === "hat" ? model : null,
    accessory: item.category === "accessory" ? model : null,
    pet: item.category === "pet" ? model : null,
  };
}

function SingleAssetBox({
  src,
  alt,
  layerBadge,
  compact = false,
}: {
  src: string;
  alt: string;
  layerBadge?: string;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:12px_12px] bg-slate-50",
        compact ? "h-16 w-16 rounded-lg" : "h-40 w-full"
      )}
    >
      {layerBadge && !compact ? (
        <span className="absolute top-2 left-2 z-10 rounded-md border border-slate-300 bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 shadow-xs">
          {layerBadge}
        </span>
      ) : null}

      {failed ? (
        <div
          className={cn(
            "flex h-full w-full flex-col items-center justify-center gap-1 bg-rose-50/90 text-center text-rose-800",
            compact ? "p-1" : "p-3"
          )}
          title={`ไม่พบไฟล์ภาพ: ${src}`}
        >
          <ImageOff
            className={cn(
              "shrink-0 text-rose-500",
              compact ? "h-4 w-4" : "h-6 w-6"
            )}
          />
          {compact ? (
            <span className="text-[9px] font-semibold leading-tight">
              ไม่พบไฟล์
            </span>
          ) : (
            <>
              <span className="text-xs font-semibold">ไม่พบไฟล์ภาพ</span>
              <code className="max-w-full break-all rounded bg-white/90 px-1.5 py-0.5 font-mono text-[10px] text-rose-700 ring-1 ring-rose-200">
                {src}
              </code>
            </>
          )}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          className={cn(
            "h-full w-full object-contain select-none",
            compact ? "p-1" : "p-2"
          )}
        />
      )}
    </div>
  );
}

function ItemDirectPreview({
  item,
  compact = false,
}: {
  item: AdminShopCatalogItem;
  compact?: boolean;
}) {
  const [layerTab, setLayerTab] = useState<"compare" | "back" | "front">(
    "compare"
  );

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <SingleAssetBox
          key={`compact-back-${item.imageUrl}`}
          src={item.imageUrl}
          alt={item.name}
          compact
        />
        {item.frontImageUrl ? (
          <SingleAssetBox
            key={`compact-front-${item.frontImageUrl}`}
            src={item.frontImageUrl}
            alt={`${item.name} (เลเยอร์หน้า)`}
            compact
          />
        ) : null}
      </div>
    );
  }

  if (!item.frontImageUrl) {
    return (
      <SingleAssetBox
        key={`single-${item.imageUrl}`}
        src={item.imageUrl}
        alt={item.name}
      />
    );
  }

  return (
    <div className="space-y-2">
      {/* Layer comparison tabs for 2-layer mount items */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-600">
          ไอเทม 2 เลเยอร์ (หลัง/หน้า)
        </span>
        <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setLayerTab("compare")}
            className={cn(
              "rounded px-2 py-0.5 font-semibold transition",
              layerTab === "compare"
                ? "bg-[#1E40AF] text-white"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            เทียบคู่
          </button>
          <button
            type="button"
            onClick={() => setLayerTab("back")}
            className={cn(
              "rounded px-2 py-0.5 font-semibold transition",
              layerTab === "back"
                ? "bg-[#1E40AF] text-white"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            หลัง
          </button>
          <button
            type="button"
            onClick={() => setLayerTab("front")}
            className={cn(
              "rounded px-2 py-0.5 font-semibold transition",
              layerTab === "front"
                ? "bg-[#1E40AF] text-white"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            หน้า
          </button>
        </div>
      </div>

      {layerTab === "compare" ? (
        <div className="grid grid-cols-2 gap-2">
          <SingleAssetBox
            key={`cmp-back-${item.imageUrl}`}
            src={item.imageUrl}
            alt={`${item.name} (เลเยอร์หลัง)`}
            layerBadge="หลัง"
          />
          <SingleAssetBox
            key={`cmp-front-${item.frontImageUrl}`}
            src={item.frontImageUrl}
            alt={`${item.name} (เลเยอร์หน้า)`}
            layerBadge="หน้า"
          />
        </div>
      ) : layerTab === "back" ? (
        <SingleAssetBox
          key={`tab-back-${item.imageUrl}`}
          src={item.imageUrl}
          alt={`${item.name} (เลเยอร์หลัง)`}
          layerBadge="เลเยอร์หลัง (image_url)"
        />
      ) : (
        <SingleAssetBox
          key={`tab-front-${item.frontImageUrl}`}
          src={item.frontImageUrl}
          alt={`${item.name} (เลเยอร์หน้า)`}
          layerBadge="เลเยอร์หน้า (front_image_url)"
        />
      )}
    </div>
  );
}

export function AdminShopCatalog({ items, summary }: AdminShopCatalogProps) {
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | ShopItemCategory
  >("all");
  const [rarityFilter, setRarityFilter] = useState<"all" | ShopItemRarity>(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [previewMode, setPreviewMode] = useState<"item" | "avatar">("item");
  const [previewBase, setPreviewBase] = useState<AvatarBaseCharacter>("male");

  // Asset audit state (check loaded / missing / front_image_url)
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditMap, setAuditMap] = useState<
    Record<
      string,
      {
        imageOk: boolean;
        hasFront: boolean;
        frontDistinct: boolean;
        frontOk: boolean;
      }
    >
  >({});

  async function probeImage(url: string): Promise<boolean> {
    try {
      const res = await fetch(url, { method: "HEAD", cache: "no-store" });
      if (res.ok) return true;
      // Fallback to GET if server disallows HEAD
      const resGet = await fetch(url, { method: "GET", cache: "no-store" });
      return resGet.ok;
    } catch {
      return false;
    }
  }

  async function handleRunAssetAudit() {
    setIsAuditing(true);
    const entries = await Promise.all(
      items.map(async (item) => {
        const hasFront = Boolean(
          item.frontImageUrl && item.frontImageUrl.trim().length > 0
        );
        const frontDistinct = Boolean(
          hasFront &&
            item.frontImageUrl!.trim() !== item.imageUrl.trim()
        );
        const [imageOk, frontOk] = await Promise.all([
          probeImage(item.imageUrl),
          hasFront && item.frontImageUrl
            ? probeImage(item.frontImageUrl)
            : Promise.resolve(true),
        ]);
        return [
          item.id,
          { imageOk, hasFront, frontDistinct, frontOk },
        ] as const;
      })
    );
    setAuditMap(Object.fromEntries(entries));
    setIsAuditing(false);
  }

  const auditSummary = useMemo(() => {
    const values = Object.values(auditMap);
    if (values.length === 0) return null;
    let okCount = 0;
    let missingCount = 0;
    let withFrontCount = 0;
    let duplicateFrontCount = 0;
    for (const v of values) {
      if (v.imageOk && (!v.hasFront || v.frontOk)) okCount += 1;
      else missingCount += 1;
      if (v.hasFront) withFrontCount += 1;
      if (v.hasFront && !v.frontDistinct) duplicateFrontCount += 1;
    }
    return { okCount, missingCount, withFrontCount, duplicateFrontCount };
  }, [auditMap]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (rarityFilter !== "all" && item.rarity !== rarityFilter) {
        return false;
      }
      if (statusFilter === "active" && !item.isActive) return false;
      if (statusFilter === "inactive" && item.isActive) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, rarityFilter, statusFilter, search]);

  return (
    <div className="space-y-6">
      {/* Summary Metrics */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Total & Active/Inactive */}
        <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-bold uppercase tracking-wide">
              ไอเทมทั้งหมดในระบบ
            </CardDescription>
            <CardTitle className="font-geist text-3xl font-bold tabular-nums text-[#1E293B]">
              {summary.total}
              <span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">
                รายการ
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 pt-1 text-xs">
            <Badge variant="success" className="gap-1">
              <CheckCircle2 className="h-3 w-3" />
              เปิดขาย {summary.activeCount}
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <XCircle className="h-3 w-3" />
              ปิดขาย {summary.inactiveCount}
            </Badge>
          </CardContent>
        </Card>

        {/* By Category */}
        <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-bold uppercase tracking-wide">
              จำนวนแยกตามหมวดหมู่
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5 pt-1">
            {SHOP_CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  setCategoryFilter((prev) => (prev === cat ? "all" : cat))
                }
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition",
                  categoryFilter === cat
                    ? "border-[#1E40AF] bg-[#1E40AF] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                )}
              >
                <span>{SHOP_CATEGORY_META[cat].shortLabel}</span>
                <span className="font-geist tabular-nums opacity-80">
                  {summary.byCategory[cat]}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>

        {/* By Rarity */}
        <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-bold uppercase tracking-wide">
              จำนวนแยกตามระดับความหายาก
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 pt-1">
            {RARITY_ORDER.map((rarity) => {
              const meta = SHOP_RARITY_META[rarity];
              return (
                <button
                  key={rarity}
                  type="button"
                  onClick={() =>
                    setRarityFilter((prev) =>
                      prev === rarity ? "all" : rarity
                    )
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold transition",
                    meta.badgeClass,
                    rarityFilter === rarity
                      ? "ring-2 ring-[#1E40AF] ring-offset-1"
                      : "opacity-90 hover:opacity-100"
                  )}
                >
                  <span>{meta.label}</span>
                  <span className="font-geist tabular-nums">
                    {summary.byRarity[rarity]}
                  </span>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Filter & View Controls */}
      <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
        <CardHeader className="border-b bg-slate-50/70 pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-base text-[#1E293B]">
                รายการไอเทม ({filteredItems.length} จาก {summary.total} รายการ)
              </CardTitle>
              <CardDescription className="text-xs">
                มุมมองอ่านอย่างเดียว (Read-Only) สำหรับตรวจสอบไฟล์รูปใน{" "}
                <code className="font-mono">public/avatars/</code> ราคาแต้ม และสถานะการเปิดขาย
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Asset Audit Trigger */}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isAuditing || items.length === 0}
                onClick={() => void handleRunAssetAudit()}
                className="h-8 border-[#1E40AF] bg-white text-xs font-semibold text-[#1E40AF] hover:bg-blue-50"
              >
                {isAuditing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>กำลังเช็กไฟล์...</span>
                  </>
                ) : (
                  <>
                    <FileSearch className="h-3.5 w-3.5" />
                    <span>เช็กสถานะไฟล์</span>
                  </>
                )}
              </Button>

              {/* Preview Mode Toggle: Raw Item Asset vs AvatarStage */}
              <div className="inline-flex rounded-lg border border-border bg-white p-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant={previewMode === "item" ? "default" : "ghost"}
                  onClick={() => setPreviewMode("item")}
                  className="h-7 px-2.5 text-xs"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>รูปไอเทมเดี่ยว</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={previewMode === "avatar" ? "default" : "ghost"}
                  onClick={() => setPreviewMode("avatar")}
                  className="h-7 px-2.5 text-xs"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>ทดลองซ้อนเลเยอร์ (AvatarStage)</span>
                </Button>
              </div>

              {/* Base Character Toggle (only shown when testing AvatarStage) */}
              {previewMode === "avatar" ? (
                <div className="inline-flex rounded-lg border border-border bg-white p-0.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={previewBase === "male" ? "default" : "ghost"}
                    onClick={() => setPreviewBase("male")}
                    className="h-7 px-2.5 text-xs"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>ชาย</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={previewBase === "female" ? "default" : "ghost"}
                    onClick={() => setPreviewBase("female")}
                    className="h-7 px-2.5 text-xs"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>หญิง</span>
                  </Button>
                </div>
              ) : null}

              {/* Cards vs Table View */}
              <div className="inline-flex rounded-lg border border-border bg-white p-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "cards" ? "default" : "ghost"}
                  onClick={() => setViewMode("cards")}
                  className="h-7 px-2.5 text-xs"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>การ์ด</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={viewMode === "table" ? "default" : "ghost"}
                  onClick={() => setViewMode("table")}
                  className="h-7 px-2.5 text-xs"
                >
                  <List className="h-3.5 w-3.5" />
                  <span>ตาราง</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อไอเทม หรือ code..."
                className="bg-white pl-8 text-sm"
              />
            </div>

            <Select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as "all" | ShopItemCategory)
              }
              aria-label="กรองตามหมวดหมู่"
            >
              <option value="all">ทุกหมวดหมู่ ({summary.total})</option>
              {SHOP_CATEGORY_ORDER.map((cat) => (
                <option key={cat} value={cat}>
                  {SHOP_CATEGORY_META[cat].label} ({summary.byCategory[cat]})
                </option>
              ))}
            </Select>

            <Select
              value={rarityFilter}
              onChange={(e) =>
                setRarityFilter(e.target.value as "all" | ShopItemRarity)
              }
              aria-label="กรองตามระดับความหายาก"
            >
              <option value="all">ทุกระดับความหายาก</option>
              {RARITY_ORDER.map((rarity) => (
                <option key={rarity} value={rarity}>
                  {SHOP_RARITY_META[rarity].label} ({summary.byRarity[rarity]})
                </option>
              ))}
            </Select>

            <Select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "all" | "active" | "inactive"
                )
              }
              aria-label="กรองตามสถานะเปิดขาย"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="active">เปิดขาย ({summary.activeCount})</option>
              <option value="inactive">ปิดขาย ({summary.inactiveCount})</option>
            </Select>
          </div>

          {auditSummary ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
              <span className="font-bold text-slate-700">ผลตรวจไฟล์ภาพ:</span>
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                โหลดสำเร็จ {auditSummary.okCount}
              </Badge>
              <Badge
                variant={auditSummary.missingCount > 0 ? "destructive" : "secondary"}
                className="gap-1"
              >
                <ImageOff className="h-3 w-3" />
                ขาดไฟล์ {auditSummary.missingCount}
              </Badge>
              <Badge variant="outline" className="gap-1 border-blue-200 bg-blue-50 text-[#1E40AF]">
                <Layers className="h-3 w-3" />
                มี front_image_url {auditSummary.withFrontCount}
              </Badge>
              {auditSummary.duplicateFrontCount > 0 ? (
                <Badge variant="outline" className="gap-1 border-amber-300 bg-amber-50 text-amber-800">
                  <AlertTriangle className="h-3 w-3" />
                  front_image_url ซ้ำกับ image_url ({auditSummary.duplicateFrontCount})
                </Badge>
              ) : null}
            </div>
          ) : null}
        </CardHeader>

        <CardContent className="pt-5">
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-12 text-center">
              <Sparkles className="h-7 w-7 text-muted-foreground" />
              <p className="text-sm font-semibold text-foreground">
                ไม่พบรายการไอเทมที่ตรงกับเงื่อนไขการค้นหา
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCategoryFilter("all");
                  setRarityFilter("all");
                  setStatusFilter("all");
                  setSearch("");
                }}
              >
                ล้างตัวกรองทั้งหมด
              </Button>
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((item) => {
                const rarityMeta = SHOP_RARITY_META[item.rarity];
                const categoryMeta = SHOP_CATEGORY_META[item.category];
                const audit = auditMap[item.id];
                const hasDuplicateFront = Boolean(
                  item.frontImageUrl &&
                    item.frontImageUrl.trim() === item.imageUrl.trim()
                );
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 transition",
                      rarityMeta.borderClass,
                      !item.isActive && "bg-slate-50/80 opacity-80"
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="text-[11px]">
                            {categoryMeta.shortLabel}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[11px] font-bold",
                              rarityMeta.badgeClass
                            )}
                          >
                            {rarityMeta.label}
                          </Badge>
                          {audit ? (
                            audit.imageOk && (!audit.hasFront || audit.frontOk) ? (
                              <Badge variant="success" className="text-[10px]">
                                ไฟล์พร้อม
                              </Badge>
                            ) : (
                              <Badge variant="destructive" className="text-[10px]">
                                ขาดไฟล์
                              </Badge>
                            )
                          ) : null}
                        </div>

                        <Badge
                          variant={item.isActive ? "success" : "secondary"}
                          className="text-[11px]"
                        >
                          {item.isActive ? "เปิดขาย" : "ปิดขาย"}
                        </Badge>
                      </div>

                      {previewMode === "item" ? (
                        <ItemDirectPreview item={item} />
                      ) : (
                        <AvatarStage
                          baseCharacter={previewBase}
                          equipped={buildSingleItemPreview(item)}
                          size="sm"
                        />
                      )}

                      {hasDuplicateFront ? (
                        <div className="flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>
                            <code>front_image_url</code> ซ้ำกับ <code>image_url</code> — ระบบจะไม่ซ้อนเลเยอร์หน้าทับตัวละคร
                          </span>
                        </div>
                      ) : null}

                      {item.category === "bg" || item.category === "mount" ? (
                        <div className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50/60 px-2.5 py-1.5 text-[11px] text-amber-900">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>
                            {item.category === "bg"
                              ? "ตรวจสอบไฟล์ฉากหลัง: ควรเป็นภาพฉากเปล่า ไม่มีตัวละครติดมาในไฟล์"
                              : item.frontImageUrl && !hasDuplicateFront
                                ? "ตรวจสอบไฟล์พาหนะ 2 เลเยอร์: ควรเป็นพื้นหลังโปร่งใส ไม่มีตัวละครติดมาในไฟล์"
                                : "พาหนะนี้มีเฉพาะเลเยอร์หลัง (z-10) — ตรวจสอบว่าไม่มีตัวละครติดมาในภาพ"}
                          </span>
                        </div>
                      ) : null}

                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-[#1E293B]">
                            {item.name}
                          </p>
                          <span className="inline-flex shrink-0 items-center gap-1 font-geist text-sm font-bold tabular-nums text-amber-700">
                            <Coins className="h-3.5 w-3.5 text-amber-500" />
                            {item.price}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-[#1E40AF]">
                          {item.code}
                        </p>
                        {item.description ? (
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {item.description}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="space-y-1 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2 font-mono text-[11px] text-slate-600">
                      <p className="truncate" title={item.imageUrl}>
                        <span className="font-sans font-semibold text-slate-500">
                          image:{" "}
                        </span>
                        {item.imageUrl}
                      </p>
                      {item.frontImageUrl ? (
                        <p className="truncate" title={item.frontImageUrl}>
                          <span className="font-sans font-semibold text-slate-500">
                            front:{" "}
                          </span>
                          {item.frontImageUrl}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-36">พรีวิว</TableHead>
                    <TableHead>ชื่อไอเทม / Code</TableHead>
                    <TableHead className="w-28">หมวดหมู่</TableHead>
                    <TableHead className="w-24">ระดับ</TableHead>
                    <TableHead className="w-24 text-right">ราคา</TableHead>
                    <TableHead>Asset Paths</TableHead>
                    <TableHead className="w-24 text-right">สถานะ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => {
                    const rarityMeta = SHOP_RARITY_META[item.rarity];
                    const categoryMeta = SHOP_CATEGORY_META[item.category];
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          {previewMode === "item" ? (
                            <ItemDirectPreview item={item} compact />
                          ) : (
                            <AvatarStage
                              baseCharacter={previewBase}
                              equipped={buildSingleItemPreview(item)}
                              size="sm"
                              className="mx-0 h-16 w-16 rounded-lg shadow-none"
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="font-semibold text-[#1E293B]">
                            {item.name}
                          </p>
                          <p className="font-mono text-xs text-[#1E40AF]">
                            {item.code}
                          </p>
                          {item.description ? (
                            <p className="mt-0.5 max-w-xs text-xs text-muted-foreground">
                              {item.description}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-xs">
                            {categoryMeta.shortLabel}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs font-bold",
                              rarityMeta.badgeClass
                            )}
                          >
                            {rarityMeta.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-geist font-bold tabular-nums text-amber-700">
                          {item.price}
                        </TableCell>
                        <TableCell className="max-w-xs font-mono text-[11px] text-muted-foreground">
                          <p className="truncate" title={item.imageUrl}>
                            {item.imageUrl}
                          </p>
                          {item.frontImageUrl ? (
                            <p
                              className="truncate text-slate-500"
                              title={item.frontImageUrl}
                            >
                              front: {item.frontImageUrl}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={item.isActive ? "success" : "secondary"}
                          >
                            {item.isActive ? "เปิดขาย" : "ปิดขาย"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
