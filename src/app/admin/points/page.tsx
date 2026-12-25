import { AlertTriangle, Coins } from "lucide-react";
import {
  getAttendanceBackfillSummary,
  getPointSettings,
} from "@/app/actions/point-settings";
import { AdminPointSettingsForm } from "@/components/gamification/admin-point-settings-form";
import { Toaster } from "@/components/ui/toaster";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "ตั้งค่าแต้ม (Points) | ผู้ดูแลระบบ",
};

export default async function AdminPointsPage() {
  const [{ settings, migrationPending }, backfillSummary] = await Promise.all([
    getPointSettings(),
    getAttendanceBackfillSummary(),
  ]);

  return (
    <div className="min-w-0 space-y-6 pb-12">
      {/* Header */}
      <div className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <div className="decision-block inline-flex items-center gap-2 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
            <Coins className="h-3.5 w-3.5 text-[#E8C684]" />
            ADMIN ONLY • POINT SETTINGS
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B]">
            ตั้งค่าแต้มพิเศษ (Points)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            กำหนดอัตราการแจกแต้มพิเศษอัตโนมัติจากการเช็กชื่อรายคาบ และปรับแต้มย้อนหลังให้ข้อมูลเช็กชื่อเดิม
          </p>
        </div>
      </div>

      {migrationPending ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              ยังไม่ได้รันไฟล์ SQL Migration สำหรับตาราง{" "}
              <code className="font-mono text-[13px]">
                public.gamification_point_settings
              </code>
            </p>
            <p className="mt-1">
              กรุณานำไฟล์{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[13px]">
                supabase/migrations/20260502_gamification_point_settings.sql
              </code>{" "}
              ไปรันใน Supabase SQL Editor ก่อนบันทึกการตั้งค่า
            </p>
          </div>
        </div>
      ) : null}

      <AdminPointSettingsForm
        initialSettings={settings}
        initialBackfill={backfillSummary}
        migrationPending={migrationPending}
      />
      <Toaster />
    </div>
  );
}
