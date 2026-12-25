"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarRange,
  ChevronDown,
  ClipboardList,
  Coins,
  FileQuestion,
  FileText,
  FolderOpen,
  GraduationCap,
  Info,
  LogOut,
  Menu,
  Network,
  RotateCcw,
  School,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCog,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { PageSlideTransition } from "@/components/motion/slide-stage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SchoolLogo } from "@/components/ui/school-logo";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/database";

export interface DashboardShellProps {
  fullName: string;
  role: UserRole;
  schoolName: string;
  homeHref: string;
  pendingGradingCount?: number;
  unresolvedMistakesCount?: number;
  children?: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "ผู้ดูแลระบบ",
  teacher: "ครูผู้สอน",
  student: "นักเรียน",
};

function getInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "ผ";
  return Array.from(trimmed)[0] ?? "ผ";
}

export function DashboardHeader({
  fullName,
  role,
  schoolName,
  homeHref,
  pendingGradingCount = 0,
  unresolvedMistakesCount = 0,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const isTeacherOrAdmin = role === "teacher" || role === "admin";
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = useMemo(
    () =>
      isTeacherOrAdmin
        ? [
            {
              href: "/teacher/dashboard",
              label: "ห้องเรียน",
              icon: School,
              active:
                pathname.startsWith("/teacher/dashboard") ||
                pathname.startsWith("/teacher/classrooms"),
              badgeCount: 0,
            },
            {
              href: "/teacher/teaching-hub",
              label: "บริหารจัดการงานสอน",
              icon: CalendarRange,
              active: pathname.startsWith("/teacher/teaching-hub"),
              badgeCount: 0,
            },
            {
              href: "/teacher/lessons",
              label: "บทเรียน",
              icon: BookOpen,
              active: pathname.startsWith("/teacher/lessons"),
              badgeCount: 0,
            },
            {
              href: "/teacher/questions",
              label: "คลังข้อสอบ",
              icon: FileQuestion,
              active: pathname.startsWith("/teacher/questions"),
              badgeCount: 0,
            },
            {
              href: "/teacher/assessments",
              label: "แบบทดสอบ",
              icon: ClipboardList,
              active: pathname.startsWith("/teacher/assessments"),
              badgeCount: pendingGradingCount,
            },
            {
              href: "/teacher/analytics",
              label: "วิเคราะห์ผล",
              icon: BarChart3,
              active: pathname.startsWith("/teacher/analytics"),
              badgeCount: 0,
            },
            {
              href: "/tools",
              label: "เครื่องมืออื่นๆ",
              icon: Wrench,
              active:
                role === "admin"
                  ? pathname === "/tools"
                  : pathname === "/tools" || pathname.startsWith("/admin/tools"),
              badgeCount: 0,
            },
            {
              href: "/teacher/users",
              label: "จัดการผู้ใช้",
              icon: Users,
              active: pathname.startsWith("/teacher/users"),
              badgeCount: 0,
            },
            {
              href: "/about",
              label: "เกี่ยวกับเรา",
              icon: Info,
              active:
                role === "admin"
                  ? pathname === "/about"
                  : pathname === "/about" || pathname.startsWith("/admin/about"),
              badgeCount: 0,
            },
            {
              href: "/team",
              label: "คณะผู้จัดทำ",
              icon: Award,
              active:
                role === "admin"
                  ? pathname === "/team"
                  : pathname === "/team" || pathname.startsWith("/admin/team"),
              badgeCount: 0,
            },
            {
              href: "/sitemap",
              label: "แผนผังเว็บไซต์",
              icon: Network,
              active: pathname === "/sitemap",
              badgeCount: 0,
            },
          ]
        : [
            {
              href: "/student/profile",
              label: "โปรไฟล์และตัวละคร",
              icon: Sparkles,
              active: pathname.startsWith("/student/profile"),
              badgeCount: 0,
            },
            {
              href: "/student/dashboard",
              label: "ห้องเรียน",
              icon: School,
              active: pathname.startsWith("/student/dashboard"),
              badgeCount: 0,
            },
            {
              href: "/student/lessons",
              label: "บทเรียน",
              icon: BookOpen,
              active: pathname.startsWith("/student/lessons"),
              badgeCount: 0,
            },
            {
              href: "/student/assessments",
              label: "แบบทดสอบ",
              icon: ClipboardList,
              active: pathname.startsWith("/student/assessments"),
              badgeCount: 0,
            },
            {
              href: "/student/practice",
              label: "ซ้อมสอบ A-Level",
              icon: GraduationCap,
              active: pathname.startsWith("/student/practice"),
              badgeCount: 0,
            },
            {
              href: "/student/mistakes",
              label: "ทบทวนข้อผิด",
              icon: RotateCcw,
              active: pathname.startsWith("/student/mistakes"),
              badgeCount: unresolvedMistakesCount,
            },
            {
              href: "/tools",
              label: "เครื่องมืออื่นๆ",
              icon: Wrench,
              active: pathname === "/tools",
              badgeCount: 0,
            },
            {
              href: "/about",
              label: "เกี่ยวกับเรา",
              icon: Info,
              active: pathname === "/about",
              badgeCount: 0,
            },
            {
              href: "/team",
              label: "คณะผู้จัดทำ",
              icon: Award,
              active: pathname === "/team",
              badgeCount: 0,
            },
            {
              href: "/sitemap",
              label: "แผนผังเว็บไซต์",
              icon: Network,
              active: pathname === "/sitemap",
              badgeCount: 0,
            },
          ],
    [isTeacherOrAdmin, role, pathname, pendingGradingCount, unresolvedMistakesCount]
  );

  const adminNavItems = useMemo(
    () =>
      role === "admin"
        ? [
            {
              href: "/admin/about",
              label: "จัดการหน้าเกี่ยวกับเรา",
              icon: Settings,
              active: pathname.startsWith("/admin/about"),
            },
            {
              href: "/admin/team",
              label: "จัดการคณะผู้จัดทำ",
              icon: UserCog,
              active: pathname.startsWith("/admin/team"),
            },
            {
              href: "/admin/tools",
              label: "จัดการเครื่องมืออื่นๆ",
              icon: ShieldCheck,
              active: pathname.startsWith("/admin/tools"),
            },
            {
              href: "/admin/shop",
              label: "ร้านค้าไอเทม (Catalog)",
              icon: ShoppingBag,
              active: pathname.startsWith("/admin/shop"),
            },
            {
              href: "/admin/points",
              label: "ตั้งค่าแต้ม (Points)",
              icon: Coins,
              active: pathname.startsWith("/admin/points"),
            },
          ]
        : [],
    [role, pathname]
  );

  const resourceSubItems = useMemo(
    () =>
      isTeacherOrAdmin
        ? [
            {
              href: "/teacher/materials",
              label: "เอกสารประกอบการเรียน",
              icon: FileText,
              active: pathname.startsWith("/teacher/materials"),
            },
            {
              href: "/teacher/enrichment-exams",
              label: "ข้อสอบเพิ่มประสบการณ์",
              icon: Award,
              active: pathname.startsWith("/teacher/enrichment-exams"),
            },
          ]
        : [
            {
              href: "/student/materials",
              label: "เอกสารประกอบการเรียน",
              icon: FileText,
              active: pathname.startsWith("/student/materials"),
            },
            {
              href: "/student/enrichment-exams",
              label: "ข้อสอบเพิ่มประสบการณ์",
              icon: Award,
              active: pathname.startsWith("/student/enrichment-exams"),
            },
          ],
    [isTeacherOrAdmin, pathname]
  );

  const isResourcesActive = resourceSubItems.some((sub) => sub.active);
  const [resourcesOpen, setResourcesOpen] = useState(isResourcesActive);

  useEffect(() => {
    if (isResourcesActive) {
      setResourcesOpen(true);
    }
  }, [isResourcesActive]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  const avatarInitial = getInitial(fullName);

  const sidebarNavContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* School Brand Header */}
        <div className="flex items-center justify-between border-b border-border/80 px-4 py-4">
          <Link
            href={homeHref}
            className="group flex min-w-0 items-center gap-3 rounded-xl transition-opacity hover:opacity-90"
          >
            <SchoolLogo
              size="sm"
              className="shrink-0 transition-transform duration-150 group-hover:scale-[1.03]"
            />
            <div className="min-w-0">
              <p className="truncate text-base font-bold tracking-tight text-foreground">
                คณิตศาสตร์ ม.6
              </p>
              <p className="truncate text-xs leading-snug text-muted-foreground">
                {schoolName}
              </p>
            </div>
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="ปิดแถบเมนู"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Vertical Navigation Links */}
        <nav
          aria-label="เมนูนำทางหลัก"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        >
          <p className="px-3 pb-1.5 text-xs font-semibold tracking-wide text-muted-foreground">
            {isTeacherOrAdmin ? "เมนูสำหรับผู้สอน" : "เมนูสำหรับนักเรียน"}
          </p>

          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={cn(
                  "group flex items-center justify-between rounded-[3px] border-[1.5px] px-3 py-2.5 text-[15px] transition duration-150 ease-out",
                  item.active
                    ? "border-[#2B2D2F] bg-[#2B2D2F] font-semibold text-white"
                    : "border-transparent font-medium text-muted-foreground hover:border-[#CBD5E1] hover:bg-[#ECEEEB]/80 hover:text-foreground"
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon
                    className={cn(
                      "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                      item.active
                        ? "text-[#E8C684]"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.badgeCount > 0 ? (
                  <span className="ml-2 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-bold tabular-nums text-white">
                    {item.badgeCount}
                  </span>
                ) : null}
              </Link>
            );
          })}

          {/* Learning Resources Collapsible Dropdown Group */}
          <div className="pt-1">
            <button
              type="button"
              aria-expanded={resourcesOpen}
              onClick={() => setResourcesOpen((prev) => !prev)}
              className={cn(
                "group flex w-full items-center justify-between rounded-[3px] border-[1.5px] px-3 py-2.5 text-[15px] transition duration-150 ease-out",
                isResourcesActive
                  ? "border-[#1E40AF] bg-[#1E40AF] font-semibold text-white"
                  : "border-transparent font-medium text-muted-foreground hover:border-[#CBD5E1] hover:bg-[#ECEEEB]/80 hover:text-foreground"
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <FolderOpen
                  className={cn(
                    "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                    isResourcesActive
                      ? "text-[#E8C684]"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                />
                <span className="truncate">คลังเอกสาร</span>
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-150",
                  resourcesOpen ? "rotate-180" : ""
                )}
              />
            </button>

            {resourcesOpen ? (
              <div className="mt-1 ml-4 space-y-1 border-l border-border pl-2.5">
                {resourceSubItems.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      aria-current={sub.active ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-[3px] border-[1.5px] px-2.5 py-2 text-sm transition duration-150 ease-out",
                        sub.active
                          ? "border-[#2B2D2F] bg-[#2B2D2F] font-semibold text-white"
                          : "border-transparent font-medium text-muted-foreground hover:border-[#CBD5E1] hover:bg-[#ECEEEB]/80 hover:text-foreground"
                      )}
                    >
                      <SubIcon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors duration-150",
                          sub.active
                            ? "text-[#E8C684]"
                            : "text-muted-foreground group-hover:text-foreground"
                        )}
                      />
                      <span className="truncate">{sub.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Dedicated Admin CMS Group (shown alongside Teacher menus for admin role) */}
          {adminNavItems.length > 0 ? (
            <div className="mt-3 border-t border-border/80 pt-3">
              <p className="px-3 pb-1.5 text-xs font-semibold tracking-wide text-[#1E40AF]">
                เมนูผู้ดูแลระบบ
              </p>
              <div className="space-y-1">
                {adminNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={item.active ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-[3px] border-[1.5px] px-3 py-2 text-[14px] transition duration-150 ease-out",
                        item.active
                          ? "border-[#1E40AF] bg-[#1E40AF] font-semibold text-white"
                          : "border-transparent font-medium text-muted-foreground hover:border-[#CBD5E1] hover:bg-[#ECEEEB]/80 hover:text-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-[17px] w-[17px] shrink-0 transition-colors duration-150",
                          item.active
                            ? "text-[#E8C684]"
                            : "text-[#1E40AF] group-hover:text-[#1E40AF]"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
        </nav>
      </div>

      {/* User Profile & Logout Footer */}
      <div className="border-t border-border/80 bg-card p-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
            {avatarInitial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">
              {fullName}
            </p>
            <Badge variant="secondary" className="mt-0.5 text-xs">
              {ROLE_LABELS[role]}
            </Badge>
          </div>
        </div>

        <form action={logoutAction} className="mt-3">
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="w-full justify-center text-sm"
          >
            <LogOut className="h-4 w-4" />
            <span>ออกจากระบบ</span>
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen editorial-canvas lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      {/* Persistent Desktop Vertical Sidebar */}
      <aside className="hidden border-r-[1.5px] border-[#2B2D2F] bg-card lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarNavContent}
      </aside>

      {/* Right Column: Mobile Top Bar + Main Content */}
      <div className="flex min-w-0 flex-col overflow-x-auto">
        {/* Responsive Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <Link
            href={homeHref}
            className="flex min-w-0 items-center gap-2.5"
          >
            <SchoolLogo size="sm" className="shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-base font-bold tracking-tight text-foreground">
                คณิตศาสตร์ ม.6
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {schoolName}
              </p>
            </div>
          </Link>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            aria-label="เปิดเมนูนำทาง"
          >
            <Menu className="h-4 w-4" />
          </Button>
        </header>

        {/* Responsive Mobile Slide-Over Drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            />
            <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-lg">
              {sidebarNavContent}
            </aside>
          </div>
        ) : null}

        {/* Main Workspace Content (equal left/right margins beside sidebar, full balanced width + horizontal scroll safety) */}
        <main className="w-full min-w-0 flex-1 overflow-x-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          <PageSlideTransition className="w-full min-w-0 max-w-none">
            {children}
          </PageSlideTransition>
        </main>
      </div>
    </div>
  );
}
