"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FolderOpen,
  Loader2,
  LogIn,
  Network,
  UserPlus,
} from "lucide-react";
import { loginAction, type AuthActionState } from "@/app/actions/auth";
import { DiagramBlockReveal } from "@/components/motion/slide-stage";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SchoolLogo } from "@/components/ui/school-logo";

interface LoginFormProps {
  registeredSuccess?: boolean;
  externalError?: string;
}

const initialState: AuthActionState = {};

const PLATFORM_STEPS = [
  { step: "01", title: "เข้าห้องเรียนและศึกษาบทเรียน ม.6", icon: BookOpen },
  { step: "02", title: "ส่งงานออนไลน์และทำแบบทดสอบ", icon: ClipboardCheck },
  { step: "03", title: "ติดตามเวลาเรียนและคะแนน 30-20-20-30", icon: BarChart3 },
];

export function LoginForm({ registeredSuccess, externalError }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  const errorMessage = state.error ?? externalError;

  return (
    <div className="diagram-box w-full max-w-5xl overflow-hidden bg-white">
      {/* Solid Royal Blue Editorial Top Bar */}
      <div aria-hidden="true" className="h-1.5 w-full bg-[#1E40AF]" />

      <div className="grid md:grid-cols-12">
        {/* LEFT COLUMN (md:col-span-5): Brand & 3-Step Platform Overview */}
        <aside className="flex flex-col justify-between border-b-[1.5px] border-[#2B2D2F] bg-[#ECEEEB]/45 p-6 md:col-span-5 md:border-r-[1.5px] md:border-b-0 md:p-7">
          <div className="space-y-6">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E40AF] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>กลับหน้าแรก</span>
            </Link>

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

            <DiagramBlockReveal delayMs={80} direction="up">
              <div className="min-w-0">
                <div className="folder-tab-notch">
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>ภาพรวมเส้นทางใช้งาน</span>
                </div>
                <div className="folder-accent-block space-y-2 p-4">
                  {PLATFORM_STEPS.map((item, idx) => {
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
                        {idx < PLATFORM_STEPS.length - 1 ? (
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

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#CBD5E1] pt-4">
            <Link
              href="/register"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white px-3 py-1 text-xs font-bold text-[#1E293B] hover:bg-[#ECEEEB]"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#1E40AF]" />
              <span>ลงทะเบียนใหม่</span>
            </Link>
            <Link
              href="/sitemap"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white px-3 py-1 text-xs font-bold text-[#1E293B] hover:bg-[#ECEEEB]"
            >
              <Network className="h-3.5 w-3.5 text-[#1E40AF]" />
              <span>แผนผังเว็บไซต์</span>
            </Link>
          </div>
        </aside>

        {/* RIGHT COLUMN (md:col-span-7): Login Form */}
        <section className="flex flex-col justify-center p-6 md:col-span-7 md:p-8">
          <DiagramBlockReveal delayMs={60} direction="left">
            <div className="mb-5 space-y-1 border-b-[1.5px] border-[#CBD5E1] pb-4">
              <span className="decision-block inline-flex px-2.5 py-0.5 font-geist text-[11px] uppercase tracking-wider">
                MEMBER SIGN IN
              </span>
              <h1 className="pt-1 text-2xl font-bold tracking-tight text-[#1E293B]">
                เข้าสู่ระบบ
              </h1>
              <p className="text-sm text-muted-foreground">
                เข้าสู่ระบบแพลตฟอร์มการเรียนรู้คณิตศาสตร์ ม.6
              </p>
            </div>

            <form action={formAction} className="space-y-4">
              {registeredSuccess && (
                <Alert variant="success">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    ลงทะเบียนสำเร็จ กรุณาเข้าสู่ระบบด้วยอีเมลและรหัสผ่านของคุณ
                  </span>
                </Alert>
              )}

              {errorMessage && (
                <Alert variant="destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </Alert>
              )}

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
                <Label htmlFor="password">รหัสผ่าน</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="กรอกรหัสผ่านของคุณ"
                  autoComplete="current-password"
                  required
                  disabled={isPending}
                />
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
                      <span>กำลังเข้าสู่ระบบ...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      <span>เข้าสู่ระบบ</span>
                    </>
                  )}
                </Button>

                <p className="text-center text-sm text-muted-foreground">
                  ยังไม่มีบัญชีผู้ใช้งาน?{" "}
                  <Link
                    href="/register"
                    className="font-bold text-[#1E40AF] underline-offset-4 hover:underline"
                  >
                    ลงทะเบียนใช้งาน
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
