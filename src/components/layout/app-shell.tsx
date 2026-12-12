"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Info,
  LogIn,
  Menu,
  Network,
  UserPlus,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { PageSlideTransition } from "@/components/motion/slide-stage";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/database";

export interface AppShellUser {
  fullName: string;
  role: UserRole;
  homeHref: string;
}

interface AppShellProps {
  user?: AppShellUser | null;
  schoolName?: string;
  forceMode?: "landing" | "sidebar";
  children: React.ReactNode;
}

const PUBLIC_NAV_ITEMS = [
  { href: "/", label: "หน้าแรก", icon: Home },
  { href: "/about", label: "เกี่ยวกับเรา", icon: Info },
  { href: "/team", label: "คณะผู้จัดทำ", icon: Users },
  { href: "/tools", label: "เครื่องมืออื่นๆ", icon: Wrench },
  { href: "/sitemap", label: "แผนผังเว็บไซต์", icon: Network },
];

export function AppShell({
  user = null,
  schoolName = "โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  forceMode,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLandingMode =
    forceMode === "landing" ||
    (forceMode !== "sidebar" && pathname === "/");

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // MODE 1: Landing Page (pathname === "/") -> Top Navigation Bar, Full-Width
  if (isLandingMode) {
    return (
      <div className="min-h-screen editorial-canvas text-foreground">
        <header className="sticky top-0 z-30 border-b-[1.5px] border-[#2B2D2F] bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="flex min-w-0 items-center gap-3 transition-opacity hover:opacity-90"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/skt-math-logo-mark.png"
                  alt="SKT Math Academic Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="font-geist truncate text-base font-bold tracking-tight text-[#1E293B]">
                  SKT Math Academic
                </p>
                <p className="truncate text-[13px] font-medium text-muted-foreground">
                  {schoolName}
                </p>
              </div>
            </Link>

            {/* Horizontal Primary Links */}
            <nav
              aria-label="เมนูนำทางหลัก"
              className="hidden items-center gap-1.5 md:flex"
            >
              {PUBLIC_NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-[3px] px-3 py-1.5 text-sm font-semibold transition-colors",
                      active
                        ? "bg-[#2B2D2F] text-white"
                        : "text-[#1E293B] hover:bg-[#ECEEEB]"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Auth / Profile Actions */}
            <div className="flex shrink-0 items-center gap-2">
              {user ? (
                <Link
                  href={user.homeHref}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-[3px] border-[1.5px] border-[#1E40AF] bg-[#1E40AF] px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8]"
                >
                  <span className="truncate max-w-[140px]">{user.fullName}</span>
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white px-3.5 py-1.5 text-sm font-bold text-[#1E293B] transition-colors hover:bg-[#ECEEEB]"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>เข้าสู่ระบบ</span>
                  </Link>
                  <Link
                    href="/register"
                    className="hidden min-h-[40px] items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#1E40AF] bg-[#1E40AF] px-3.5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8] sm:inline-flex"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>ลงทะเบียน</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>

        <PageSlideTransition>{children}</PageSlideTransition>
      </div>
    );
  }

  // MODE 2: Non-landing pages (pathname !== "/") -> Left Editorial Sidebar (236px)
  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand Box */}
        <div className="flex items-center justify-between border-b-[1.5px] border-[#2B2D2F] px-4 py-4">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3 transition-opacity hover:opacity-90"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/skt-math-logo-mark.png"
                alt="SKT Math Academic Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="font-geist truncate text-[15px] font-bold tracking-tight text-[#1E293B]">
                SKT Math Academic
              </p>
              <p className="truncate text-[12px] font-medium text-muted-foreground">
                {schoolName}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="ปิดแถบเมนู"
            className="rounded-[3px] border border-[#2B2D2F] p-1.5 text-[#1E293B] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Editorial Diagram Nav Links */}
        <nav
          aria-label="เมนูนำทางหลัก"
          className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4"
        >
          <p className="px-2 pb-1.5 font-geist text-[12px] font-bold uppercase tracking-wider text-muted-foreground">
            Navigation
          </p>

          {PUBLIC_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[42px] items-center gap-3 rounded-[3px] border-[1.5px] px-3 py-2 text-sm font-semibold transition-colors",
                  active
                    ? "border-[#2B2D2F] bg-[#2B2D2F] text-white"
                    : "border-transparent text-[#1E293B] hover:border-[#CBD5E1] hover:bg-[#ECEEEB]/70"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-[#E8C684]" : "text-[#1E40AF]"
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Auth Box */}
      <div className="border-t-[1.5px] border-[#2B2D2F] p-3.5">
        {user ? (
          <Link
            href={user.homeHref}
            className="flex min-h-[42px] w-full items-center justify-center rounded-[3px] border-[1.5px] border-[#1E40AF] bg-[#1E40AF] px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8]"
          >
            กลับสู่แดชบอร์ด ({user.fullName})
          </Link>
        ) : (
          <div className="space-y-2">
            <Link
              href="/login"
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[3px] border-[1.5px] border-[#1E40AF] bg-[#1E40AF] px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8]"
            >
              <LogIn className="h-4 w-4" />
              เข้าสู่ระบบ
            </Link>
            <Link
              href="/register"
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white px-3 py-2 text-sm font-bold text-[#1E293B] transition-colors hover:bg-[#ECEEEB]"
            >
              <UserPlus className="h-4 w-4" />
              ลงทะเบียนใช้งาน
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen editorial-canvas lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      {/* Desktop Left Sidebar (236px) */}
      <aside className="hidden border-r-[1.5px] border-[#2B2D2F] bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarBody}
      </aside>

      {/* Right Content Area */}
      <div className="flex min-w-0 flex-col overflow-x-auto">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b-[1.5px] border-[#2B2D2F] bg-white px-4 py-3 lg:hidden">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white p-0.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/skt-math-logo-mark.png"
                alt="SKT Math Academic Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="font-geist truncate text-base font-bold text-[#1E293B]">
              SKT Math Academic
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="เปิดแถบเมนู"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white text-[#1E293B]"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-10 h-full w-[260px] border-r-[1.5px] border-[#2B2D2F] bg-white">
              {sidebarBody}
            </div>
          </div>
        ) : null}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <PageSlideTransition>{children}</PageSlideTransition>
        </main>
      </div>
    </div>
  );
}
