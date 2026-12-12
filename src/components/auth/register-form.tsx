"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  BookUser,
  ClipboardCheck,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  Loader2,
  UserPlus,
} from "lucide-react";
import { registerAction, type AuthActionState } from "@/app/actions/auth";
import { DiagramBlockReveal } from "@/components/motion/slide-stage";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SchoolLogo } from "@/components/ui/school-logo";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const initialState: AuthActionState = {};

const STUDENT_STEPS = [
  { step: "01", title: "เข้าห้องเรียนและบทเรียน ม.6", icon: BookOpen },
  { step: "02", title: "ทำแบบฝึกหัดและแบบทดสอบ", icon: ClipboardCheck },
  { step: "03", title: "ตรวจคะแนนและวิเคราะห์ผลรายตัว", icon: BarChart3 },
];

const TEACHER_STEPS = [
  { step: "01", title: "สร้างห้องเรียนและสื่อการสอน", icon: BookOpen },
  { step: "02", title: "ออกข้อสอบและตรวจให้คะแนน", icon: ClipboardCheck },
  { step: "03", title: "สรุปและส่งออกสมุดคะแนน ปพ.5", icon: FileSpreadsheet },
];

export function RegisterForm() {
  const [role, setRole] = useState<"teacher" | "student">("student");
  const [state, formAction, isPending] = useActionState(
    registerAction,
    initialState
  );

  const flowSteps = role === "teacher" ? TEACHER_STEPS : STUDENT_STEPS;

  return (
    <div className="diagram-box w-full max-w-5xl overflow-hidden bg-white">
      {/* Solid Royal Blue Editorial Top Bar */}
      <div aria-hidden="true" className="h-1.5 w-full bg-[#1E40AF]" />

      <div className="grid md:grid-cols-12">
        {/* LEFT COLUMN (md:col-span-5): Brand & Dynamic Role Flowchart */}
        <aside className="flex flex-col justify-between border-b-[1.5px] border-[#2B2D2F] bg-[#ECEEEB]/45 p-6 md:col-span-5 md:border-r-[1.5px] md:border-b-0 md:p-7">
          <div className="space-y-6">
            {/* Back to Home Link */}
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E40AF] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>กลับหน้าแรก</span>
            </Link>

            {/* Unified Brand Header */}
            <DiagramBlockReveal delayMs={0} direction="up">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/skt-math-logo-mark.png"
                      alt="SKT Math Academic Logo"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <SchoolLogo size="sm" />
                  <span className="decision-block px-2.5 py-0.5 font-geist text-[11px]">
                    ภาคเรียนที่ 2 / 2569
                  </span>
                </div>

                <div>
                  <p className="font-geist text-lg font-bold tracking-tight text-[#1E293B]">
                    SKT Math Academic
                  </p>
                  <p className="text-sm font-semibold text-muted-foreground">
                    โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
                  </p>
                </div>
              </div>
            </DiagramBlockReveal>

            {/* Dynamic Role Flowchart inside Folder Accent Block */}
            <DiagramBlockReveal
              delayMs={80}
              direction="up"
              replayKey={role === "teacher" ? 2 : 1}
            >
              <div className="min-w-0">
                <div className="folder-tab-notch">
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>
                    เส้นทางใช้งาน • {role === "teacher" ? "ครูผู้สอน" : "นักเรียน"}
                  </span>
                </div>
                <div className="folder-accent-block space-y-2 p-4">
                  {flowSteps.map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.step}>
                        <div className="diagram-box flex items-center gap-3 px-3 py-2.5">
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B2D2F] bg-white text-[#1E40AF]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <span className="font-geist text-[11px] font-bold text-[#1E40AF]">
                              STEP {item.step}
                            </span>
                            <p className="text-sm font-bold leading-snug text-[#1E293B]">
                              {item.title}
                            </p>
                          </div>
                        </div>
                        {idx < flowSteps.length - 1 ? (
                          <div
                            aria-hidden="true"
                            className="flex justify-center py-0.5"
                          >
                            <div className="h-4 border-l-2 border-dotted border-[#1E40AF]" />
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </DiagramBlockReveal>
          </div>

          <div className="mt-6 border-t border-[#CBD5E1] pt-4 text-xs font-medium text-muted-foreground">
            กลุ่มสาระการเรียนรู้คณิตศาสตร์ ม.6 • ระบบห้องเรียนและวัดผลออนไลน์
          </div>
        </aside>

        {/* RIGHT COLUMN (md:col-span-7): Registration Form */}
        <section className="p-6 md:col-span-7 md:p-8">
          <DiagramBlockReveal delayMs={60} direction="left">
            <div className="mb-5 space-y-1 border-b-[1.5px] border-[#CBD5E1] pb-4">
              <span className="decision-block inline-flex px-2.5 py-0.5 font-geist text-[11px] uppercase tracking-wider">
                NEW ACCOUNT
              </span>
              <h1 className="pt-1 text-2xl font-bold tracking-tight text-[#1E293B]">
                ลงทะเบียนผู้ใช้งานใหม่
              </h1>
              <p className="text-sm text-muted-foreground">
                เลือกบทบาทและกรอกข้อมูลเพื่อเริ่มใช้งานแพลตฟอร์ม
              </p>
            </div>

            <form action={formAction} className="space-y-4">
              <input type="hidden" name="role" value={role} />

              {state.error && (
                <Alert variant="destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{state.error}</span>
                </Alert>
              )}

              <div className="space-y-2">
                <Label className="font-bold text-[#1E293B]">บทบาทผู้ใช้งาน</Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole("student")}
                    disabled={isPending}
                    className={cn(
                      "flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-[3px] border-[1.5px] px-3 py-2.5 text-sm font-bold transition-colors",
                      role === "student"
                        ? "border-[#2B2D2F] bg-[#2B2D2F] text-white"
                        : "border-[#CBD5E1] bg-white text-[#1E293B] hover:border-[#2B2D2F] hover:bg-[#ECEEEB]/60"
                    )}
                  >
                    <GraduationCap
                      className={cn(
                        "h-5 w-5",
                        role === "student" ? "text-[#E8C684]" : "text-[#1E40AF]"
                      )}
                    />
                    <span>นักเรียน</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("teacher")}
                    disabled={isPending}
                    className={cn(
                      "flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-[3px] border-[1.5px] px-3 py-2.5 text-sm font-bold transition-colors",
                      role === "teacher"
                        ? "border-[#2B2D2F] bg-[#2B2D2F] text-white"
                        : "border-[#CBD5E1] bg-white text-[#1E293B] hover:border-[#2B2D2F] hover:bg-[#ECEEEB]/60"
                    )}
                  >
                    <BookUser
                      className={cn(
                        "h-5 w-5",
                        role === "teacher" ? "text-[#E8C684]" : "text-[#1E40AF]"
                      )}
                    />
                    <span>ครูผู้สอน</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fullName">ชื่อ-นามสกุล</Label>
                <Input
                  id="fullName"
                  name="fullName"
                  type="text"
                  placeholder={
                    role === "teacher"
                      ? "เช่น ครูสมชาย ใจดี"
                      : "เช่น นางสาวกานดา รักเรียน"
                  }
                  required
                  disabled={isPending}
                />
              </div>

              {role === "student" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="gradeLevel">ชั้น</Label>
                      <Select
                        id="gradeLevel"
                        name="gradeLevel"
                        defaultValue="ม.6"
                        disabled={isPending}
                      >
                        <option value="ม.1">ม.1</option>
                        <option value="ม.2">ม.2</option>
                        <option value="ม.3">ม.3</option>
                        <option value="ม.4">ม.4</option>
                        <option value="ม.5">ม.5</option>
                        <option value="ม.6">ม.6</option>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="roomNo">ห้อง (ถ้ามี)</Label>
                      <Input
                        id="roomNo"
                        name="roomNo"
                        type="text"
                        placeholder="เช่น 1 หรือ 2"
                        disabled={isPending}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="studentNo">เลขประจำตัวนักเรียน (ถ้ามี)</Label>
                      <Input
                        id="studentNo"
                        name="studentNo"
                        type="text"
                        placeholder="เช่น 65001"
                        disabled={isPending}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="classroomSeatNo">เลขที่ (ถ้ามี)</Label>
                      <Input
                        id="classroomSeatNo"
                        name="classroomSeatNo"
                        type="number"
                        min={1}
                        max={100}
                        placeholder="เช่น 12"
                        disabled={isPending}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="email">อีเมล</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="name@school.ac.th"
                    autoComplete="email"
                    required
                    disabled={isPending}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">รหัสผ่าน (≥ 8 ตัวอักษร)</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="ตั้งรหัสผ่านอย่างน้อย 8 ตัวอักษร"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    disabled={isPending}
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <Button
                  type="submit"
                  className="min-h-[46px] w-full text-sm"
                  disabled={isPending}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>กำลังสร้างบัญชี...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>
                        ลงทะเบียนเป็น{role === "teacher" ? "ครูผู้สอน" : "นักเรียน"}
                      </span>
                    </>
                  )}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  มีบัญชีอยู่แล้ว?{" "}
                  <Link
                    href="/login"
                    className="font-bold text-[#1E40AF] underline-offset-4 hover:underline"
                  >
                    เข้าสู่ระบบ
                  </Link>
                </p>
              </div>
            </form>
          </DiagramBlockReveal>
        </section>
      </div>
    </div>
  );
}
