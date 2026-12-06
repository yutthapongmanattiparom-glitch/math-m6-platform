"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  FileQuestion,
  LogOut,
  RotateCcw,
  School,
  Users,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SchoolLogo } from "@/components/ui/school-logo";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/database";

interface DashboardHeaderProps {
  fullName: string;
  role: UserRole;
  schoolName: string;
  homeHref: string;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "ผู้ดูแลระบบ",
  teacher: "ครูผู้สอน",
  student: "นักเรียน",
};

export function DashboardHeader({
  fullName,
  role,
  schoolName,
  homeHref,
}: DashboardHeaderProps) {
  const pathname = usePathname();
  const isTeacherOrAdmin = role === "teacher" || role === "admin";

  const navItems = isTeacherOrAdmin
    ? [
        {
          href: "/teacher/dashboard",
          label: "ห้องเรียน",
          icon: School,
          active:
            pathname.startsWith("/teacher/dashboard") ||
            pathname.startsWith("/teacher/classrooms"),
        },
        {
          href: "/teacher/lessons",
          label: "บทเรียน",
          icon: BookOpen,
          active: pathname.startsWith("/teacher/lessons"),
        },
        {
          href: "/teacher/questions",
          label: "คลังข้อสอบ",
          icon: FileQuestion,
          active: pathname.startsWith("/teacher/questions"),
        },
        {
          href: "/teacher/assessments",
          label: "แบบทดสอบ",
          icon: ClipboardList,
          active: pathname.startsWith("/teacher/assessments"),
        },
        {
          href: "/teacher/users",
          label: "จัดการผู้ใช้",
          icon: Users,
          active: pathname.startsWith("/teacher/users"),
        },
      ]
    : [
        {
          href: "/student/dashboard",
          label: "ห้องเรียน",
          icon: School,
          active: pathname.startsWith("/student/dashboard"),
        },
        {
          href: "/student/lessons",
          label: "บทเรียน",
          icon: BookOpen,
          active: pathname.startsWith("/student/lessons"),
        },
        {
          href: "/student/assessments",
          label: "แบบทดสอบ",
          icon: ClipboardList,
          active: pathname.startsWith("/student/assessments"),
        },
        {
          href: "/student/mistakes",
          label: "ทบทวนข้อผิด",
          icon: RotateCcw,
          active: pathname.startsWith("/student/mistakes"),
        },
      ];

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href={homeHref} className="flex items-center gap-3">
            <SchoolLogo size="sm" />
            <div>
              <p className="text-sm font-semibold text-foreground sm:text-base">
                คณิตศาสตร์ ม.6
              </p>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {schoolName}
              </p>
            </div>
          </Link>

          <nav aria-label="เมนูหลัก" className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    item.active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-foreground">{fullName}</p>
            <Badge variant="secondary" className="mt-0.5 text-[11px]">
              {ROLE_LABELS[role]}
            </Badge>
          </div>
          <form action={logoutAction}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">ออกจากระบบ</span>
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
