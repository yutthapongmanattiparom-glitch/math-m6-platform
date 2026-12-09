import React from "react";
import {
  ArrowLeftRight,
  BookOpen,
  FileUp,
  MessageSquareText,
  Sparkles,
} from "lucide-react";

export function BoardPhase2Placeholder() {
  return (
    <div className="min-w-0 rounded-2xl border border-dashed border-border bg-card p-8 text-center shadow-2xs sm:p-12">
      <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#1E40AF]/25 bg-[#EFF6FF] px-4 py-1.5 text-sm font-semibold text-[#1E40AF]">
        <Sparkles className="h-4 w-4" />
        เตรียมเปิดใช้งานในเฟส 2
      </div>

      <h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
        บอร์ดสนทนาและฝากคาบสอน (ทีมครูคณิตศาสตร์ ม.6)
      </h2>
      <p className="mx-auto mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">
        พื้นที่สื่อสารภายในเฉพาะครูและผู้ดูแลระบบ สำหรับประกาศขอฝากสอน/แลกคาบ
        ส่งต่องานและสื่อการสอน พร้อมเชื่อมบทเรียนในระบบและไฟล์แนบผ่าน Google Drive Bridge
        โดยซิงก์คาบสอนแทนเข้าปฏิทินของครูผู้รับแทนอัตโนมัติ
      </p>

      <div className="mx-auto mt-8 grid max-w-3xl gap-4 text-left sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-background/70 p-4">
          <ArrowLeftRight className="h-5 w-5 text-[#1E40AF]" />
          <p className="mt-2.5 text-[15px] font-bold text-foreground">
            ฝากคาบ / แลกคาบ
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            ระบุวัน คาบ ห้อง และกดรับสอนแทนได้ในคลิกเดียว พร้อมเชื่อมกับตารางคาบว่างของทีม
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/70 p-4">
          <BookOpen className="h-5 w-5 text-[#1E40AF]" />
          <p className="mt-2.5 text-[15px] font-bold text-foreground">
            แนบบทเรียนและไฟล์ Drive
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            ผูกบทเรียนในแพลตฟอร์มหรือแนบไฟล์ใบงาน PDF/สไลด์ให้ครูผู้สอนแทนเปิดใช้ทันที
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/70 p-4">
          <div className="flex items-center gap-1.5 text-[#1E40AF]">
            <MessageSquareText className="h-5 w-5" />
            <FileUp className="h-4 w-4" />
          </div>
          <p className="mt-2.5 text-[15px] font-bold text-foreground">
            คอมเมนต์ส่งต่องาน
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            อัปเดตสถานะการสอนแทนและฝากโน้ตกลับถึงครูเจ้าของวิชาได้อย่างครบถ้วน
          </p>
        </div>
      </div>

      <p className="mt-6 text-[13px] font-medium text-muted-foreground">
        โครงสร้างฐานข้อมูล (<code className="rounded bg-secondary px-1.5 py-0.5">teacher_board_posts</code> และ{" "}
        <code className="rounded bg-secondary px-1.5 py-0.5">teacher_board_comments</code>) พร้อม RLS ได้ถูกเตรียมไว้ใน Migration เฟส 1 เรียบร้อยแล้ว
      </p>
    </div>
  );
}
