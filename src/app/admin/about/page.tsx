import Link from "next/link";
import { AlertTriangle, ExternalLink, Settings } from "lucide-react";
import { AdminAboutManager } from "@/components/about/admin-about-manager";
import { Button } from "@/components/ui/button";
import { getAdminAboutData } from "@/lib/about/about-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "จัดการหน้าเกี่ยวกับเรา | ผู้ดูแลระบบ",
};

export default async function AdminAboutPage() {
  const { settings, teachers, faqs, migrationPending } =
    await getAdminAboutData();

  return (
    <div className="min-w-0 space-y-6 pb-12">
      {/* Header */}
      <div className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <div className="decision-block inline-flex items-center gap-2 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
            <Settings className="h-3.5 w-3.5 text-[#E8C684]" />
            ADMIN ONLY • ABOUT CMS
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B]">
            จัดการข้อมูลหน้า &ldquo;เกี่ยวกับเรา&rdquo;
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            แก้ไขข้อความแนะนำกลุ่มสาระฯ ทำเนียบครูผู้สอน ช่องทางติดต่อ และคำถามที่พบบ่อย ข้อมูลที่บันทึกจะอัปเดตบนหน้าสาธารณะทันที
          </p>
        </div>

        <Link href="/about">
          <Button variant="outline" className="min-h-[44px] gap-2 text-sm">
            <span>ดูหน้าสาธารณะ (/about)</span>
            <ExternalLink className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {migrationPending ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              ยังไม่ได้รันไฟล์ SQL Migration สำหรับหน้า &ldquo;เกี่ยวกับเรา&rdquo;
            </p>
            <p className="mt-1">
              กรุณานำไฟล์{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[13px]">
                supabase/migrations/20260426_about_page.sql
              </code>{" "}
              ไปรันใน Supabase SQL Editor ก่อนบันทึกข้อมูล
            </p>
          </div>
        </div>
      ) : null}

      <AdminAboutManager
        initialSettings={settings}
        initialTeachers={teachers}
        initialFaqs={faqs}
      />
    </div>
  );
}
