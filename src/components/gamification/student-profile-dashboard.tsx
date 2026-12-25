"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  Shirt,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  UserPen,
} from "lucide-react";
import {
  AvatarStage,
  type AvatarEquippedItems,
} from "@/components/gamification/avatar-stage";
import { EditStudentProfileDialog } from "@/components/gamification/edit-student-profile-dialog";
import { ItemShopDialog } from "@/components/gamification/item-shop-dialog";
import { WardrobeDialog } from "@/components/gamification/wardrobe-dialog";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  StudentAvatarState,
  StudentProfileDashboardData,
} from "@/lib/gamification/profile-loader";
import { cn, formatThaiDate } from "@/lib/utils";
import type { GamifiedAttendanceStatus } from "@/types/database";

interface StudentProfileDashboardProps {
  data: StudentProfileDashboardData;
}

const ATTENDANCE_DOT_META: Record<
  GamifiedAttendanceStatus,
  { label: string; dotClass: string }
> = {
  present: {
    label: "มาเรียน",
    dotClass: "bg-emerald-500 ring-emerald-200",
  },
  late: {
    label: "มาสาย",
    dotClass: "bg-amber-400 ring-amber-200",
  },
  absent: {
    label: "ขาดเรียน",
    dotClass: "bg-rose-500 ring-rose-200",
  },
  leave: {
    label: "ลา",
    dotClass: "bg-sky-500 ring-sky-200",
  },
};

function formatShortThaiDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return dateStr;
    return new Date(y, m - 1, d).toLocaleDateString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function StudentProfileDashboard({
  data,
}: StudentProfileDashboardProps) {
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [studentProfile, setStudentProfile] = useState(data.student);
  const [avatar, setAvatar] = useState<StudentAvatarState>(data.avatar);
  const [pointBalance, setPointBalance] = useState<number>(data.pointBalance);
  const [ownedItemIds, setOwnedItemIds] = useState<string[]>(data.ownedItemIds);

  const itemById = useMemo(
    () => new Map(data.shopItems.map((item) => [item.id, item])),
    [data.shopItems]
  );

  const ownedItems = useMemo(() => {
    const set = new Set(ownedItemIds);
    return data.shopItems.filter((item) => set.has(item.id));
  }, [data.shopItems, ownedItemIds]);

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

  const attendancePct = data.academic.attendancePercent ?? 0;
  const formativePct =
    data.academic.formativeMax > 0
      ? clampPct((data.academic.formativeEarned / data.academic.formativeMax) * 100)
      : 0;
  const midtermPct =
    data.academic.midtermMax > 0
      ? clampPct((data.academic.midtermEarned / data.academic.midtermMax) * 100)
      : 0;

  const gradeRoomLabel =
    studentProfile.gradeLevel && studentProfile.roomNo
      ? `${studentProfile.gradeLevel}/${studentProfile.roomNo}`
      : studentProfile.gradeLevel ?? "-";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <span className="decision-block inline-flex items-center gap-1.5 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5 text-[#1E40AF]" />
            STUDENT PROFILE & ACADEMIC DASHBOARD
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B]">
            โปรไฟล์นักเรียนและผลการเรียน
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ตกแต่งตัวละครด้วยแต้มพิเศษจากการเข้าเรียน พร้อมติดตามความคืบหน้าการเรียนคณิตศาสตร์ ม.6
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="bg-white px-3 py-1 text-xs">
            ชั้น {gradeRoomLabel}
            {studentProfile.seatNo ? ` • เลขที่ ${studentProfile.seatNo}` : ""}
          </Badge>
          {studentProfile.studentNo ? (
            <Badge variant="secondary" className="font-mono text-xs">
              รหัส {studentProfile.studentNo}
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="border-amber-300 bg-amber-50 text-xs text-amber-800"
            >
              ยังไม่ระบุรหัสนักเรียน
            </Badge>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setEditProfileOpen(true)}
            className="border-[#1E40AF] bg-white font-semibold text-[#1E40AF] hover:bg-blue-50"
          >
            <UserPen className="h-4 w-4" />
            <span>แก้ไขข้อมูลส่วนตัว</span>
          </Button>
        </div>
      </div>

      {!studentProfile.studentNo ? (
        <Alert className="flex flex-col justify-between gap-3 border-amber-300 bg-amber-50 text-amber-950 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-semibold">
                ยังไม่มีรหัสนักเรียนในโปรไฟล์ของคุณ
              </p>
              <p className="text-xs text-amber-900/80">
                กรุณากรอกรหัสนักเรียนและตรวจสอบเลขที่ให้ถูกต้อง เพื่อให้ครูผู้สอนบันทึกคะแนนและออกรายงาน ปพ.5 ได้อย่างแม่นยำ
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setEditProfileOpen(true)}
            className="shrink-0 bg-amber-600 text-white hover:bg-amber-700"
          >
            <UserPen className="h-3.5 w-3.5" />
            <span>กรอกรหัสนักเรียน</span>
          </Button>
        </Alert>
      ) : null}

      {data.migrationMissing ? (
        <Alert variant="destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            ระบบแต้มพิเศษและร้านค้าไอเทมยังไม่พร้อมใช้งานในฐานข้อมูล (กรุณาแจ้งครูผู้ดูแลระบบรันไฟล์{" "}
            <code className="font-mono text-xs">
              supabase/migrations/20260501_gamified_student_profile.sql
            </code>{" "}
            ใน Supabase SQL Editor)
          </span>
        </Alert>
      ) : null}

      {/* Main 2-Column Layout (Stacks vertically on mobile) */}
      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        {/* LEFT COLUMN: Character & Wallet Card */}
        <div className="space-y-6">
          <Card className="overflow-hidden border-[1.5px] border-[#2B2D2F] bg-white">
            <CardHeader className="border-b bg-slate-50/70 pb-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="truncate text-lg text-[#1E293B]">
                    {studentProfile.fullName}
                  </CardTitle>
                  <CardDescription className="mt-0.5">
                    คลังไอเทม {ownedItemIds.length} / {data.shopItems.length} ชิ้น
                  </CardDescription>
                </div>
                <Badge variant="default" className="shrink-0 bg-[#1E40AF]">
                  {avatar.baseCharacter === "male" ? "นักเรียนชาย" : "นักเรียนหญิง"}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-5 pt-6">
              {/* Layered Avatar Stack */}
              <AvatarStage
                baseCharacter={avatar.baseCharacter}
                equipped={equipped}
                size="lg"
              />

              {/* Wallet Balance Box */}
              <div className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                      <Coins className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-amber-900">
                        แต้มพิเศษคงเหลือ
                      </p>
                      <p className="text-[11px] text-amber-800/80">
                        แยกจากคะแนนและเกรดจริง
                      </p>
                    </div>
                  </div>
                  <p className="font-geist text-2xl font-bold tabular-nums text-amber-900">
                    {pointBalance.toLocaleString("th-TH")}
                  </p>
                </div>
              </div>

              {/* Action Buttons: Wardrobe & Item Shop */}
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setWardrobeOpen(true)}
                  disabled={data.migrationMissing}
                  className="w-full border-[#2B2D2F] font-semibold"
                >
                  <Shirt className="h-4 w-4 text-[#1E40AF]" />
                  <span>ห้องแต่งตัว</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  disabled={data.migrationMissing}
                  className="w-full bg-[#1E40AF] font-semibold hover:bg-[#1D4ED8]"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>ร้านค้าไอเทม</span>
                </Button>
              </div>

              {/* Recent Point Transactions */}
              <div className="space-y-2 border-t pt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  ประวัติแต้มล่าสุด
                </p>
                {data.pointHistory.length === 0 ? (
                  <p className="rounded-lg border border-dashed py-4 text-center text-xs text-muted-foreground">
                    ยังไม่มีประวัติรับหรือใช้แต้มพิเศษ
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {data.pointHistory.slice(0, 5).map((tx) => {
                      const isPositive = tx.amount > 0;
                      return (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {tx.reason}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {formatThaiDate(tx.createdAt)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 font-geist font-bold tabular-nums",
                              isPositive ? "text-emerald-600" : "text-rose-600"
                            )}
                          >
                            {isPositive ? `+${tx.amount}` : tx.amount}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Academic Dashboard */}
        <div className="space-y-6">
          {/* 3 Summary Cards with Progress Bars */}
          <div className="grid gap-4 sm:grid-cols-3">
            {/* 1. Attendance % */}
            <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
              <CardContent className="space-y-3 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-muted-foreground">
                    การเข้าเรียน
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <CalendarCheck className="h-4 w-4" />
                  </span>
                </div>
                <div>
                  <p className="font-geist text-2xl font-bold tabular-nums text-[#1E293B]">
                    {data.academic.attendancePercent !== null
                      ? `${data.academic.attendancePercent}%`
                      : "-"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    บันทึกแล้ว {data.academic.attendanceTotal} คาบ
                  </p>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      attendancePct >= 80 ? "bg-emerald-500" : "bg-rose-500"
                    )}
                    style={{ width: `${clampPct(attendancePct)}%` }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* 2. Formative / Accumulated Score */}
            <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
              <CardContent className="space-y-3 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-muted-foreground">
                    คะแนนเก็บ
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1E40AF]">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                </div>
                <div>
                  <p className="font-geist text-2xl font-bold tabular-nums text-[#1E293B]">
                    {data.academic.formativeMax > 0
                      ? `${data.academic.formativeEarned}/${data.academic.formativeMax}`
                      : "-"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {data.academic.formativeMax > 0
                      ? `คิดเป็น ${formativePct}% ของคะแนนเก็บทั้งหมด`
                      : "ยังไม่มีช่องคะแนนเก็บ"}
                  </p>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#1E40AF] transition-all"
                    style={{ width: `${formativePct}%` }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* 3. Midterm Score */}
            <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
              <CardContent className="space-y-3 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-muted-foreground">
                    คะแนนกลางภาค
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                    <Award className="h-4 w-4" />
                  </span>
                </div>
                <div>
                  <p className="font-geist text-2xl font-bold tabular-nums text-[#1E293B]">
                    {data.academic.midtermMax > 0
                      ? `${data.academic.midtermEarned}/${data.academic.midtermMax}`
                      : "-"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {data.academic.midtermMax > 0
                      ? `คิดเป็น ${midtermPct}% ของคะแนนกลางภาค`
                      : "ยังไม่มีช่องคะแนนกลางภาค"}
                  </p>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${midtermPct}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Pending Assignments Card */}
          <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
            <CardHeader className="border-b bg-slate-50/70 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg text-[#1E293B]">
                    <ClipboardList className="h-5 w-5 text-[#1E40AF]" />
                    งานที่ยังไม่ส่ง
                  </CardTitle>
                  <CardDescription className="mt-0.5">
                    เรียงตามกำหนดส่งใกล้ที่สุดจากทุกห้องเรียนที่คุณเข้าร่วม
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    data.pendingAssignments.length > 0 ? "secondary" : "success"
                  }
                >
                  {data.pendingAssignments.length > 0
                    ? `ค้างส่ง ${data.pendingAssignments.length} งาน`
                    : "ส่งครบทั้งหมดแล้ว"}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              {data.pendingAssignments.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-8 text-center">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                  <p className="text-sm font-semibold text-foreground">
                    ยอดเยี่ยม! ไม่มีงานค้างส่งในขณะนี้
                  </p>
                  <p className="text-xs text-muted-foreground">
                    เมื่อครูมอบหมายงานใหม่ในห้องเรียน รายการจะปรากฏที่นี่โดยอัตโนมัติ
                  </p>
                </div>
              ) : (
                <div className="divide-y">
                  {data.pendingAssignments.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-semibold text-[#1E293B]">
                            {task.title}
                          </p>
                          {task.isOverdue ? (
                            <Badge variant="destructive" className="text-[11px]">
                              เลยกำหนดส่ง
                            </Badge>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>{task.classroomName}</span>
                          <span>คะแนนเต็ม {task.maxScore}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {task.dueAt
                              ? `กำหนดส่ง ${formatThaiDate(task.dueAt)}`
                              : "ไม่จำกัดกำหนดส่ง"}
                          </span>
                        </div>
                      </div>

                      <Link
                        href={`/student/classrooms/${task.classroomId}?tab=assignments`}
                        className="shrink-0"
                      >
                        <Button
                          size="sm"
                          className="w-full bg-[#1E40AF] hover:bg-[#1D4ED8] sm:w-auto"
                        >
                          <span>ไปทำ/ส่งงาน</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Attendance History Dots Card */}
          <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
            <CardHeader className="border-b bg-slate-50/70 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg text-[#1E293B]">
                    <CalendarCheck className="h-5 w-5 text-[#1E40AF]" />
                    ประวัติการเข้าเรียนรายคาบ
                  </CardTitle>
                  <CardDescription className="mt-0.5">
                    นำเมาส์วางบนแต่ละจุดเพื่อดูวันที่ คาบเรียน และสถานะการเข้าเรียน
                  </CardDescription>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    มา ({data.academic.attendancePresent})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    สาย ({data.academic.attendanceLate})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                    ขาด ({data.academic.attendanceAbsent})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                    ลา ({data.academic.attendanceLeave})
                  </span>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-5">
              {data.attendanceHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
                  ยังไม่มีบันทึกการเช็กชื่อเข้าเรียนในระบบ
                </div>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {data.attendanceHistory.map((item) => {
                    const meta = ATTENDANCE_DOT_META[item.status];
                    const dateLabel = formatShortThaiDate(item.date);
                    const tooltipText = `${dateLabel} • คาบ ${item.periodNo} • ${item.classroomName} (${meta.label})${item.topic ? ` — ${item.topic}` : ""}`;

                    return (
                      <div
                        key={item.id}
                        title={tooltipText}
                        className="group relative flex flex-col items-center"
                      >
                        <button
                          type="button"
                          aria-label={tooltipText}
                          className={cn(
                            "h-7 w-7 rounded-full ring-2 transition-transform hover:scale-110 focus:outline-none focus:ring-4",
                            meta.dotClass
                          )}
                        />
                        {/* Custom CSS Tooltip on hover/focus */}
                        <div className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-max max-w-[220px] -translate-x-1/2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-center text-[11px] leading-snug text-white shadow-md group-hover:block group-focus-within:block">
                          <p className="font-semibold">
                            {dateLabel} (คาบ {item.periodNo})
                          </p>
                          <p className="text-slate-200">
                            {meta.label} • {item.classroomName}
                          </p>
                          {item.topic ? (
                            <p className="mt-0.5 text-[10px] text-slate-300">
                              {item.topic}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Wardrobe Modal */}
      <WardrobeDialog
        open={wardrobeOpen}
        onOpenChange={setWardrobeOpen}
        avatar={avatar}
        ownedItems={ownedItems}
        onAvatarChange={setAvatar}
      />

      {/* Item Shop Modal */}
      <ItemShopDialog
        open={shopOpen}
        onOpenChange={setShopOpen}
        pointBalance={pointBalance}
        shopItems={data.shopItems}
        ownedItemIds={ownedItemIds}
        onPurchaseSuccess={(itemId, newBalance) => {
          setOwnedItemIds((prev) =>
            prev.includes(itemId) ? prev : [...prev, itemId]
          );
          setPointBalance(newBalance);
        }}
      />

      {/* Edit Student Profile Modal */}
      <EditStudentProfileDialog
        open={editProfileOpen}
        onOpenChange={setEditProfileOpen}
        student={studentProfile}
        onProfileUpdated={(updated) => {
          setStudentProfile((prev) => ({
            ...prev,
            fullName: updated.fullName,
            studentNo: updated.studentNo,
            seatNo: updated.seatNo,
          }));
        }}
      />
    </div>
  );
}
