"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  BookOpen,
  ChevronDown,
  ClipboardList,
  FileQuestion,
  FileText,
  FolderOpen,
  GraduationCap,
  LogOut,
  Menu,
  RotateCcw,
  School,
  Users,
  X,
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
  pendingGradingCount?: number;
  unresolvedMistakesCount?: number;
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
  pendingGradingCount = 0,
  unresolvedMistakesCount = 0,
}: DashboardHeaderProps) {
  const pathname = usePathname();
  const isTeacherOrAdmin = role === "teacher" || role === "admin";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const resourcesMenuRef = useRef<HTMLDivElement | null>(null);

  const resourceSubItems = useMemo(
    () =>
      isTeacherOrAdmin
        ? [
            {
              href: "/teacher/materials",
              label: "เอกสารประกอบการเรียน",
              description: "ชีทสรุป สไลด์ และแบบฝึกหัด",
              icon: FileText,
              active: pathname.startsWith("/teacher/materials"),
            },
            {
              href: "/teacher/enrichment-exams",
              label: "ข้อสอบเพิ่มประสบการณ์",
              description: "ข้อสอบแข่งขัน A-Level / สอวน. พร้อมเฉลย",
              icon: Award,
              active: pathname.startsWith("/teacher/enrichment-exams"),
            },
          ]
        : [
            {
              href: "/student/materials",
              label: "เอกสารประกอบการเรียน",
              description: "ชีทสรุปและเอกสารประกอบการเรียน",
              icon: FileText,
              active: pathname.startsWith("/student/materials"),
            },
            {
              href: "/student/enrichment-exams",
              label: "ข้อสอบเพิ่มประสบการณ์",
              description: "คลังข้อสอบเสริมทักษะและเฉลย",
              icon: Award,
              active: pathname.startsWith("/student/enrichment-exams"),
            },
          ],
    [isTeacherOrAdmin, pathname]
  );

  const isResourcesActive = resourceSubItems.some((sub) => sub.active);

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
              href: "/teacher/users",
              label: "จัดการผู้ใช้",
              icon: Users,
              active: pathname.startsWith("/teacher/users"),
              badgeCount: 0,
            },
          ]
        : [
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
          ],
    [isTeacherOrAdmin, pathname, pendingGradingCount, unresolvedMistakesCount]
  );

  // Sliding segmented-control active pill for desktop nav
  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });

  const updateIndicator = useCallback(() => {
    const activeKey = isResourcesActive
      ? "__resources__"
      : navItems.find((item) => item.active)?.href ?? null;
    const el = activeKey ? itemRefs.current[activeKey] : null;
    if (!el || !navRef.current) {
      setIndicator((prev) => ({ ...prev, visible: false }));
      return;
    }
    setIndicator({
      left: el.offsetLeft,
      width: el.offsetWidth,
      visible: true,
    });
  }, [isResourcesActive, navItems]);

  useEffect(() => {
    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [updateIndicator]);

  useEffect(() => {
    setMobileOpen(false);
    setResourcesOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!resourcesOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        resourcesMenuRef.current &&
        !resourcesMenuRef.current.contains(event.target as Node)
      ) {
        setResourcesOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setResourcesOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [resourcesOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/92 backdrop-blur-md">
      {/* Subtle warm terracotta-brown hairline accent */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#E6A073]/70 via-primary/80 to-[#8F4B22]/65"
      />

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <Link
            href={homeHref}
            className="group flex items-center gap-3 rounded-lg py-0.5 transition-opacity hover:opacity-90"
          >
            <SchoolLogo
              size="sm"
              className="transition-transform duration-200 group-hover:scale-[1.04]"
            />
            <div>
              <p className="text-sm font-bold tracking-tight text-foreground sm:text-base">
                คณิตศาสตร์ ม.6
              </p>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {schoolName}
              </p>
            </div>
          </Link>

          <nav
            ref={navRef}
            aria-label="เมนูหลัก"
            className="relative hidden items-center gap-0.5 rounded-xl border border-border/80 bg-secondary/75 p-1 lg:flex"
          >
            {indicator.visible ? (
              <span
                aria-hidden="true"
                style={{
                  transform: `translateX(${indicator.left - 4}px)`,
                  width: `${indicator.width}px`,
                }}
                className="pointer-events-none absolute left-1 top-1 bottom-1 rounded-lg border border-border/70 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.06)] transition-[transform,width] duration-250 ease-out"
              />
            ) : null}

            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  ref={(el) => {
                    itemRefs.current[item.href] = el;
                  }}
                  href={item.href}
                  className={cn(
                    "group relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm transition-colors duration-150 active:scale-[0.98]",
                    item.active
                      ? "font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 transition-colors duration-150",
                      item.active
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  <span>{item.label}</span>
                  {item.badgeCount > 0 ? (
                    <span className="ml-0.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold tabular-nums text-white">
                      {item.badgeCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}

            {/* Learning Resources Dropdown */}
            <div ref={resourcesMenuRef} className="relative z-20">
              <button
                ref={(el) => {
                  itemRefs.current["__resources__"] = el;
                }}
                type="button"
                aria-haspopup="menu"
                aria-expanded={resourcesOpen}
                onClick={() => setResourcesOpen((prev) => !prev)}
                className={cn(
                  "group relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm transition-colors duration-150 active:scale-[0.98]",
                  isResourcesActive
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground"
                )}
              >
                <FolderOpen
                  className={cn(
                    "h-4 w-4 transition-colors duration-150",
                    isResourcesActive
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                />
                <span>คลังเอกสาร</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-150",
                    resourcesOpen ? "rotate-180" : ""
                  )}
                />
              </button>

              {resourcesOpen ? (
                <div
                  role="menu"
                  aria-label="เมนูย่อยคลังเอกสาร"
                  className="absolute left-0 top-full mt-2 w-72 origin-top-left rounded-2xl border border-border bg-card p-1.5 shadow-[0_10px_28px_rgba(36,28,22,0.08)]"
                >
                  {resourceSubItems.map((sub) => {
                    const SubIcon = sub.icon;
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        role="menuitem"
                        onClick={() => setResourcesOpen(false)}
                        className={cn(
                          "flex items-start gap-2.5 rounded-lg px-3 py-2.5 transition-colors",
                          sub.active
                            ? "bg-accent text-accent-foreground"
                            : "text-foreground hover:bg-secondary/75"
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                            sub.active
                              ? "border-primary/25 bg-primary/10 text-primary"
                              : "border-border/80 bg-background text-muted-foreground"
                          )}
                        >
                          <SubIcon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold leading-snug">
                            {sub.label}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {sub.description}
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold leading-tight text-foreground">
              {fullName}
            </p>
            <Badge variant="secondary" className="mt-1 text-[11px]">
              {ROLE_LABELS[role]}
            </Badge>
          </div>

          <form action={logoutAction} className="hidden sm:block">
            <Button type="submit" variant="outline" size="sm">
              <LogOut className="h-4 w-4" />
              <span>ออกจากระบบ</span>
            </Button>
          </form>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "ปิดเมนูหลัก" : "เปิดเมนูหลัก"}
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-border bg-card px-4 py-3 shadow-sm lg:hidden">
          <div className="mb-3 flex items-center justify-between border-b border-border/70 pb-2.5 sm:hidden">
            <div>
              <p className="text-sm font-semibold text-foreground">{fullName}</p>
              <p className="text-xs text-muted-foreground">{schoolName}</p>
            </div>
            <Badge variant="secondary">{ROLE_LABELS[role]}</Badge>
          </div>

          <nav aria-label="เมนูมือถือ" className="grid gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    item.active
                      ? "bg-accent font-semibold text-accent-foreground"
                      : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-primary" />
                    {item.label}
                  </span>
                  {item.badgeCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold tabular-nums text-white">
                      {item.badgeCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}

            <div className="mt-1.5 border-t border-border/70 pt-2">
              <p className="flex items-center gap-2 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <FolderOpen className="h-3.5 w-3.5 text-primary" />
                คลังเอกสาร
              </p>
              <div className="mt-1 grid gap-1">
                {resourceSubItems.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        sub.active
                          ? "bg-accent font-semibold text-accent-foreground"
                          : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                      )}
                    >
                      <SubIcon className="h-4 w-4 text-primary" />
                      <span>{sub.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </nav>

          <form
            action={logoutAction}
            className="mt-3 border-t border-border/70 pt-2.5 sm:hidden"
          >
            <Button type="submit" variant="outline" className="w-full justify-center">
              <LogOut className="h-4 w-4" />
              ออกจากระบบ
            </Button>
          </form>
        </div>
      ) : null}
    </header>
  );
}
