import Link from "next/link";
import { AlertTriangle, ExternalLink, Users } from "lucide-react";
import { AdminTeamManager } from "@/components/team/admin-team-manager";
import { Button } from "@/components/ui/button";
import { getAdminTeamData } from "@/lib/team/team-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "จัดการคณะผู้จัดทำ | ผู้ดูแลระบบ",
};

export default async function AdminTeamPage() {
  const { content, migrationPending } = await getAdminTeamData();

  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-6 pb-12">
      {/* Header */}
      <div className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <div className="decision-block inline-flex items-center gap-2 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
            <Users className="h-3.5 w-3.5 text-[#E8C684]" />
            <span>ADMIN ONLY • TEAM CMS</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B]">
            จัดการข้อมูลหน้า &ldquo;คณะผู้จัดทำ&rdquo;
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            แก้ไขวิดีโอ Motion Graphic สารจากคณะผู้จัดทำ แนวคิดการพัฒนา 3 ข้อ และรายชื่อทำเนียบคณะผู้จัดทำ/ครูที่ปรึกษา
          </p>
        </div>

        <Link href="/team">
          <Button variant="outline" className="min-h-[44px] gap-2 text-sm">
            <span>ดูหน้าสาธารณะ (/team)</span>
            <ExternalLink className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {migrationPending ? (
        <div className="flex items-start gap-3 rounded-[3px] border-[1.5px] border-amber-500 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">
              ยังไม่ได้รันไฟล์ SQL Migration สำหรับหน้า &ldquo;คณะผู้จัดทำ&rdquo;
            </p>
            <p className="mt-1">
              กรุณานำไฟล์{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[13px]">
                supabase/migrations/20260429_team_page.sql
              </code>{" "}
              ไปรันใน Supabase SQL Editor ก่อนกดบันทึกข้อมูล (หน้าสาธารณะ{" "}
              <code className="font-mono">/team</code> ยังสามารถแสดงข้อมูลตั้งต้นได้ตามปกติ)
            </p>
          </div>
        </div>
      ) : null}

      <AdminTeamManager initialContent={content} />
    </div>
  );
}
