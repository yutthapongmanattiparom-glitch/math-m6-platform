import Link from "next/link";
import { AlertTriangle, ExternalLink, Settings } from "lucide-react";
import { AdminToolsManager } from "@/components/tools/admin-tools-manager";
import { Button } from "@/components/ui/button";
import { getAdminTools } from "@/lib/tools/tools-loader";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "จัดการเครื่องมืออื่นๆ | ผู้ดูแลระบบ",
};

export default async function AdminToolsPage() {
  const { tools, migrationPending } = await getAdminTools();

  return (
    <div className="min-w-0 space-y-6 pb-12">
      {/* Header */}
      <div className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <div className="decision-block inline-flex items-center gap-2 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
            <Settings className="h-3.5 w-3.5 text-[#E8C684]" />
            ADMIN ONLY • TOOLS CMS
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B]">
            จัดการรายการ &ldquo;เครื่องมืออื่นๆ&rdquo;
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            เพิ่ม แก้ไข ลบ จัดลำดับ และอัปเดตสถานะความพร้อมของเครื่องมือเสริมหรือโปรเจกต์ในอนาคต
          </p>
        </div>

        <Link href="/tools">
          <Button variant="outline" className="min-h-[44px] gap-2 text-sm">
            <span>ดูหน้าเครื่องมืออื่นๆ (/tools)</span>
            <ExternalLink className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {migrationPending ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              ยังไม่ได้รันไฟล์ SQL Migration สำหรับเมนู &ldquo;เครื่องมืออื่นๆ&rdquo;
            </p>
            <p className="mt-1">
              กรุณานำไฟล์{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[13px]">
                supabase/migrations/20260428_math_additional_tools.sql
              </code>{" "}
              ไปรันใน Supabase SQL Editor ก่อนบันทึกข้อมูล
            </p>
          </div>
        </div>
      ) : null}

      <AdminToolsManager initialTools={tools} />
    </div>
  );
}
