"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarRange,
  ClipboardCheck,
  FolderOpen,
  GraduationCap,
  Home,
  Info,
  LayoutDashboard,
  LogIn,
  Network,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import {
  DiagramBlockReveal,
  DottedConnector,
} from "@/components/motion/slide-stage";

const PUBLIC_NODES = [
  { href: "/", label: "หน้าแรก", path: "/", icon: Home },
  { href: "/about", label: "เกี่ยวกับเรา", path: "/about", icon: Info },
  { href: "/team", label: "คณะผู้จัดทำ", path: "/team", icon: Users },
  { href: "/tools", label: "เครื่องมืออื่นๆ", path: "/tools", icon: Wrench },
  { href: "/sitemap", label: "แผนผังเว็บไซต์", path: "/sitemap", icon: Network },
  { href: "/login", label: "เข้าสู่ระบบ", path: "/login", icon: LogIn },
];

const STUDENT_NODES = [
  {
    href: "/student/dashboard",
    label: "แดชบอร์ดนักเรียน",
    path: "/student/dashboard",
    icon: LayoutDashboard,
  },
  {
    href: "/student/lessons",
    label: "ห้องเรียน & บทเรียน ม.6",
    path: "/student/lessons",
    icon: BookOpen,
  },
  {
    href: "/student/assessments",
    label: "แบบฝึกหัด / สอบออนไลน์",
    path: "/student/assessments",
    icon: ClipboardCheck,
  },
  {
    href: "/student/practice",
    label: "ซ้อมสอบ A-Level & ผลการเรียน",
    path: "/student/practice",
    icon: GraduationCap,
  },
];

const TEACHER_ADMIN_NODES = [
  {
    href: "/teacher/teaching-hub",
    label: "บริหารจัดการงานสอน",
    path: "/teacher/teaching-hub",
    icon: CalendarRange,
  },
  {
    href: "/teacher/analytics",
    label: "วิเคราะห์ผลการเรียน",
    path: "/teacher/analytics",
    icon: BarChart3,
  },
  {
    href: "/admin/tools",
    label: "จัดการเครื่องมืออื่นๆ (Admin)",
    path: "/admin/tools",
    icon: Wrench,
  },
  {
    href: "/admin/about",
    label: "จัดการข้อมูลเกี่ยวกับเรา (Admin)",
    path: "/admin/about",
    icon: Settings,
  },
  {
    href: "/admin/team",
    label: "จัดการคณะผู้จัดทำ (Admin)",
    path: "/admin/team",
    icon: Users,
  },
];

export function SiteMapDiagram() {
  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-2 pb-12">
      {/* Page Title Strip */}
      <DiagramBlockReveal delayMs={0} direction="up">
        <div className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <span className="decision-block inline-flex items-center gap-2 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
              <Network className="h-3.5 w-3.5 text-[#E8C684]" />
              SITE MAP • ภาคเรียนที่ 2 / 2569
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B] sm:text-3xl">
              แผนผังเว็บไซต์ (Site Map)
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              โครงสร้างเส้นทางใช้งานทั้งหมดของแพลตฟอร์มคณิตศาสตร์ ม.6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
            </p>
          </div>

          <Link
            href="/login"
            className="decision-block-royal inline-flex min-h-[42px] items-center gap-2 px-4 py-2 text-sm transition-colors hover:bg-[#1D4ED8]"
          >
            <LogIn className="h-4 w-4" />
            <span>เข้าสู่ระบบ</span>
          </Link>
        </div>
      </DiagramBlockReveal>

      <DottedConnector direction="down" />

      {/* =====================================================================
       * TIER 1: Root Entry Node (SKT Math Academic)
       * ===================================================================== */}
      <DiagramBlockReveal delayMs={60} direction="up">
        <div className="mx-auto max-w-xl">
          <div className="folder-tab-notch">
            <FolderOpen className="h-3.5 w-3.5" />
            <span>ชั้นที่ 1 • จุดเริ่มต้น</span>
          </div>
          <Link
            href="/"
            className="folder-accent-block group flex items-center justify-between gap-4 p-5 transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#1E293B]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/skt-math-logo-mark.png"
                  alt="SKT Math Academic Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="font-geist text-lg font-bold text-[#1E293B]">
                  SKT Math Academic
                </p>
                <p className="text-xs font-semibold text-[#1E293B]/80">
                  โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี • /
                </p>
              </div>
            </div>
            <span className="decision-block inline-flex items-center gap-1 px-3 py-1.5 font-geist text-xs group-hover:bg-[#1E40AF]">
              <span>OPEN</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      </DiagramBlockReveal>

      <DottedConnector direction="down" />

      {/* =====================================================================
       * TIER 2: Public Pages (Instant Access)
       * ===================================================================== */}
      <DiagramBlockReveal delayMs={120} direction="up">
        <section className="diagram-box p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#CBD5E1] pb-3">
            <span className="decision-block px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
              ชั้นที่ 2 • หน้าสาธารณะ (เข้าใช้งานได้ทันที)
            </span>
            <span className="font-geist text-xs font-bold text-[#1E40AF]">
              6 PUBLIC ROUTES
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PUBLIC_NODES.map((node) => {
              const Icon = node.icon;
              return (
                <Link
                  key={node.href}
                  href={node.href}
                  className="group diagram-box flex min-w-0 flex-col justify-between p-4 transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#1E293B]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B2D2F] bg-white text-[#1E40AF]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#1E40AF]" />
                  </div>
                  <div className="mt-3">
                    <p className="text-sm font-bold text-[#1E293B]">
                      {node.label}
                    </p>
                    <p className="font-geist text-xs font-medium text-muted-foreground">
                      {node.path}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </DiagramBlockReveal>

      <DottedConnector direction="down" />

      {/* =====================================================================
       * TIER 3: Authenticated Role-Based Workspaces (12-Column Split)
       * ===================================================================== */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Branch A: Student */}
        <DiagramBlockReveal
          delayMs={180}
          direction="up"
          className="lg:col-span-6"
        >
          <section className="diagram-box-royal flex h-full flex-col justify-between p-5 sm:p-6">
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#CBD5E1] pb-3">
                <span className="decision-block inline-flex items-center gap-1.5 px-3 py-1 text-xs">
                  <GraduationCap className="h-3.5 w-3.5 text-[#E8C684]" />
                  <span>ชั้นที่ 3A • สายนักเรียน (Student)</span>
                </span>
                <span className="font-geist text-xs font-bold text-[#1E40AF]">
                  AUTH REQUIRED
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {STUDENT_NODES.map((node) => {
                  const Icon = node.icon;
                  return (
                    <Link
                      key={node.href}
                      href={node.href}
                      className="group diagram-box flex items-start gap-3 p-3.5 transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#1E293B]"
                    >
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B2D2F] bg-[#ECEEEB]/60 text-[#1E40AF]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1E293B] group-hover:text-[#1E40AF]">
                          {node.label}
                        </p>
                        <p className="font-geist truncate text-xs text-muted-foreground">
                          {node.path}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex justify-end border-t border-[#CBD5E1] pt-3">
              <Link
                href="/student/dashboard"
                className="decision-block-royal inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-xs hover:bg-[#1D4ED8]"
              >
                <span>ไปพื้นที่นักเรียน</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </DiagramBlockReveal>

        {/* Branch B: Teacher & Admin */}
        <DiagramBlockReveal
          delayMs={240}
          direction="up"
          className="lg:col-span-6"
        >
          <section className="diagram-box flex h-full flex-col justify-between p-5 sm:p-6">
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#CBD5E1] pb-3">
                <span className="decision-block inline-flex items-center gap-1.5 px-3 py-1 text-xs">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#E8C684]" />
                  <span>ชั้นที่ 3B • สายครู &amp; ผู้ดูแลระบบ (Teacher / Admin)</span>
                </span>
                <span className="font-geist text-xs font-bold text-[#2B2D2F]">
                  ROLE GUARDED
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {TEACHER_ADMIN_NODES.map((node) => {
                  const Icon = node.icon;
                  return (
                    <Link
                      key={node.href}
                      href={node.href}
                      className="group diagram-box flex items-start gap-3 p-3.5 transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#1E293B]"
                    >
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B2D2F] bg-[#E8C684]/45 text-[#1E293B]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1E293B] group-hover:text-[#1E40AF]">
                          {node.label}
                        </p>
                        <p className="font-geist truncate text-xs text-muted-foreground">
                          {node.path}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex justify-end border-t border-[#CBD5E1] pt-3">
              <Link
                href="/teacher/dashboard"
                className="decision-block inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-xs hover:bg-[#1E40AF]"
              >
                <span>ไปพื้นที่ครูและผู้ดูแลระบบ</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </DiagramBlockReveal>
      </div>
    </div>
  );
}
