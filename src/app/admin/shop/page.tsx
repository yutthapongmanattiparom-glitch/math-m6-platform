import { AlertTriangle, ShoppingBag } from "lucide-react";
import { AdminShopCatalog } from "@/components/gamification/admin-shop-catalog";
import { loadAdminShopCatalog } from "@/lib/gamification/shop-catalog-loader";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "ร้านค้าไอเทม (Catalog) | ผู้ดูแลระบบ",
};

export default async function AdminShopPage() {
  const { items, summary, migrationPending } = await loadAdminShopCatalog();

  return (
    <div className="min-w-0 space-y-6 pb-12">
      {/* Editorial Header */}
      <div className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <div className="decision-block inline-flex items-center gap-2 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
            <ShoppingBag className="h-3.5 w-3.5 text-[#E8C684]" />
            ADMIN ONLY • SHOP CATALOG
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B]">
            ร้านค้าไอเทม (Catalog)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ตรวจสอบรายการไอเทมแต่งตัวทั้งหมดในระบบ แยกตามหมวดหมู่ ระดับความหายาก ราคาแต้ม และเส้นทางไฟล์ภาพใน{" "}
            <code className="font-mono text-xs">public/avatars/</code>
          </p>
        </div>
      </div>

      {migrationPending ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              ยังไม่ได้รันไฟล์ SQL Migration สำหรับระบบ Gamified Student Profile & Shop
            </p>
            <p className="mt-1">
              กรุณานำไฟล์{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[13px]">
                supabase/migrations/20260501_gamified_student_profile.sql
              </code>{" "}
              ไปรันใน Supabase SQL Editor เพื่อสร้างตาราง{" "}
              <code className="font-mono text-[13px]">public.shop_items</code> และข้อมูลไอเทมเริ่มต้น
            </p>
          </div>
        </div>
      ) : null}

      <AdminShopCatalog items={items} summary={summary} />
    </div>
  );
}
