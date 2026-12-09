import Link from "next/link";
import {
  BookOpen,
  Building2,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Settings,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { AboutFaqAccordion } from "@/components/about/about-faq-accordion";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { MathContent } from "@/components/math/math-content";
import { Button } from "@/components/ui/button";
import { SchoolLogo } from "@/components/ui/school-logo";
import {
  getPublicAboutData,
  getSafeExternalUrl,
  getTeacherAvatarSrc,
  getTeacherInitials,
} from "@/lib/about/about-data";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "เกี่ยวกับเรา | คณิตศาสตร์ ม.6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  description:
    "ข้อมูลกลุ่มสาระการเรียนรู้คณิตศาสตร์ ทำเนียบครูผู้สอน เกณฑ์การวัดผล 30-20-20-30 ช่องทางติดต่อ และคำถามที่พบบ่อย โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
};

const GRADING_PILLARS = [
  { label: "เก็บก่อนกลางภาค", score: "30", unit: "คะแนน" },
  { label: "สอบกลางภาค", score: "20", unit: "คะแนน" },
  { label: "เก็บหลังกลางภาค", score: "20", unit: "คะแนน" },
  { label: "สอบปลายภาค", score: "30", unit: "คะแนน" },
];

export default async function AboutPage() {
  const supabase = await createClient();
  const [
    aboutData,
    {
      data: { user },
    },
  ] = await Promise.all([getPublicAboutData(), supabase.auth.getUser()]);

  let viewerProfile: {
    fullName: string;
    role: UserRole;
    schoolName: string;
    homeHref: string;
  } | null = null;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, role, school_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profile) {
      const { data: school } = await supabase
        .from("schools")
        .select("name")
        .eq("id", profile.school_id)
        .maybeSingle();

      viewerProfile = {
        fullName: profile.full_name,
        role: profile.role,
        schoolName: school?.name ?? aboutData.settings.school_name,
        homeHref:
          profile.role === "student" ? "/student/dashboard" : "/teacher/dashboard",
      };
    }
  }

  const { settings, teachers, faqs } = aboutData;
  const isAdmin = viewerProfile?.role === "admin";

  const safeWebsiteUrl = getSafeExternalUrl(settings.website_url);
  const safeFacebookUrl = getSafeExternalUrl(settings.facebook_url);
  const safeMapsUrl = getSafeExternalUrl(settings.google_maps_url);
  const safeLineUrl = getSafeExternalUrl(settings.line_id_or_url);

  const hasContactInfo = Boolean(
    settings.office_location ||
      settings.office_hours ||
      settings.phone ||
      settings.email ||
      safeWebsiteUrl ||
      safeFacebookUrl ||
      settings.line_id_or_url ||
      safeMapsUrl
  );

  const pageBody = (
    <div className="min-w-0 space-y-10 pb-12">
      {/* Section 1: Department Intro, Mission & Grading 30-20-20-30 */}
      <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="border-b border-border bg-gradient-to-br from-[#EFF6FF] via-card to-card px-6 py-8 sm:px-8 sm:py-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <SchoolLogo size="lg" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1E40AF]">
                  {settings.department_name}
                </p>
                <p className="text-base font-bold text-foreground sm:text-lg">
                  {settings.school_name}
                </p>
              </div>
            </div>

            {isAdmin ? (
              <Link href="/admin/about">
                <Button className="min-h-[44px] gap-2 text-sm">
                  <Settings className="h-4 w-4" />
                  จัดการข้อมูลหน้าเกี่ยวกับเรา
                </Button>
              </Link>
            ) : null}
          </div>

          <h1 className="mt-6 text-2xl font-bold leading-snug tracking-tight text-foreground sm:text-3xl">
            {settings.hero_title}
          </h1>
          <p className="mt-3 max-w-4xl text-base leading-relaxed text-muted-foreground">
            {settings.hero_description}
          </p>
        </div>

        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12">
          {/* Mission */}
          <div className="min-w-0 rounded-xl border border-border bg-background/70 p-5 lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1E40AF]">
                <Target className="h-5 w-5" />
              </span>
              <h2 className="text-lg font-bold text-foreground">
                พันธกิจและเป้าหมายการเรียนรู้
              </h2>
            </div>
            <div className="mt-3.5 text-[15px] leading-relaxed text-muted-foreground">
              <MathContent content={settings.mission_text} />
            </div>
          </div>

          {/* Grading 30-20-20-30 */}
          <div className="min-w-0 rounded-xl border border-[#1E40AF]/20 bg-[#EFF6FF]/45 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1E40AF] text-white">
                  <Sparkles className="h-5 w-5" />
                </span>
                <h2 className="text-lg font-bold text-foreground">
                  โครงสร้างการวัดผล 30-20-20-30 และเกณฑ์เวลาเรียน
                </h2>
              </div>
              <span className="rounded-full border border-[#1E40AF]/25 bg-white px-3 py-1 text-[13px] font-semibold text-[#1E40AF]">
                รวม 100 คะแนน • เวลาเรียน ≥ 80%
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {GRADING_PILLARS.map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg border border-border bg-card px-3 py-3 text-center"
                >
                  <p className="text-2xl font-bold tabular-nums text-[#1E40AF]">
                    {item.score}
                  </p>
                  <p className="mt-0.5 text-[13px] font-medium text-muted-foreground">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 text-[15px] leading-relaxed text-foreground/90">
              <MathContent content={settings.grading_overview_text} />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Teacher Profiles Directory */}
      <section className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E40AF]">
              <Users className="h-4 w-4" />
              ทำเนียบครูผู้สอน
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
              คณะครูกลุ่มสาระการเรียนรู้คณิตศาสตร์
            </h2>
          </div>
          {teachers.length > 0 ? (
            <p className="text-sm font-medium text-muted-foreground">
              ทั้งหมด {teachers.length} ท่าน
            </p>
          ) : null}
        </div>

        {teachers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/80 px-6 py-12 text-center">
            <Users className="mx-auto h-9 w-9 text-muted-foreground/70" />
            <p className="mt-3 text-base font-semibold text-foreground">
              ยังไม่มีรายชื่อครูผู้สอนที่เผยแพร่ในขณะนี้
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {isAdmin
                ? "คุณสามารถเพิ่มข้อมูลและรูปโปรไฟล์คณะครูได้ที่หน้าจัดการข้อมูลหน้าเกี่ยวกับเรา"
                : "ผู้ดูแลระบบกำลังอัปเดตข้อมูลทำเนียบครูผู้สอน"}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {teachers.map((teacher) => {
              const avatarSrc = getTeacherAvatarSrc(teacher);
              const initials = getTeacherInitials(teacher.full_name);

              return (
                <article
                  key={teacher.id}
                  className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-2xs transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start gap-4">
                    {avatarSrc ? (
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border bg-secondary">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={avatarSrc}
                          alt={`รูปโปรไฟล์ ${teacher.full_name}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#1E40AF]/20 bg-[#EFF6FF] text-xl font-bold text-[#1E40AF]">
                        {initials}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-bold leading-snug text-foreground">
                        {teacher.full_name}
                      </h3>
                      {teacher.position_title ? (
                        <p className="mt-0.5 text-sm font-semibold text-[#1E40AF]">
                          {teacher.position_title}
                        </p>
                      ) : null}
                      {teacher.subjects_taught ? (
                        <p className="mt-1.5 inline-flex items-start gap-1.5 text-[13px] font-medium text-muted-foreground">
                          <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                          <span>{teacher.subjects_taught}</span>
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {teacher.bio ? (
                    <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                      {teacher.bio}
                    </p>
                  ) : null}

                  <dl className="mt-4 space-y-2 border-t border-border/80 pt-4 text-sm">
                    {teacher.education_expertise ? (
                      <div className="flex items-start gap-2.5">
                        <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#1E40AF]" />
                        <div className="min-w-0">
                          <dt className="text-[13px] font-semibold text-foreground">
                            วุฒิการศึกษา / ความถนัด
                          </dt>
                          <dd className="text-muted-foreground">
                            {teacher.education_expertise}
                          </dd>
                        </div>
                      </div>
                    ) : null}

                    {teacher.office_room ? (
                      <div className="flex items-start gap-2.5">
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1E40AF]" />
                        <div className="min-w-0">
                          <dt className="text-[13px] font-semibold text-foreground">
                            ห้องพักครู
                          </dt>
                          <dd className="text-muted-foreground">
                            {teacher.office_room}
                          </dd>
                        </div>
                      </div>
                    ) : null}

                    {teacher.office_hours ? (
                      <div className="flex items-start gap-2.5">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#1E40AF]" />
                        <div className="min-w-0">
                          <dt className="text-[13px] font-semibold text-foreground">
                            เวลาเข้าพบปรึกษาโจทย์ (Office Hours)
                          </dt>
                          <dd className="text-muted-foreground">
                            {teacher.office_hours}
                          </dd>
                        </div>
                      </div>
                    ) : null}

                    {teacher.contact_email || teacher.contact_line ? (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {teacher.contact_email ? (
                          <a
                            href={`mailto:${teacher.contact_email}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[13px] font-medium text-foreground transition-colors hover:border-[#1E40AF]/40 hover:text-[#1E40AF]"
                          >
                            <Mail className="h-3.5 w-3.5 text-[#1E40AF]" />
                            <span className="truncate">{teacher.contact_email}</span>
                          </a>
                        ) : null}
                        {teacher.contact_line ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[13px] font-medium text-foreground">
                            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                            <span>LINE: {teacher.contact_line}</span>
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </dl>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Contact & Location */}
      {hasContactInfo ? (
        <section className="min-w-0 rounded-2xl border border-border bg-card p-6 shadow-2xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E40AF]">
                <MapPin className="h-4 w-4" />
                ช่องทางติดต่อและที่ตั้ง
              </div>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                ติดต่อ{settings.department_name}
              </h2>
            </div>

            {safeMapsUrl ? (
              <a
                href={safeMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E40AF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <MapPin className="h-4 w-4" />
                <span>เปิดแผนที่ Google Maps</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            ) : null}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {settings.office_location ? (
              <div className="min-w-0 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Building2 className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                  <span>สถานที่ตั้งห้องพักครู</span>
                </div>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                  {settings.office_location}
                </p>
              </div>
            ) : null}

            {settings.office_hours ? (
              <div className="min-w-0 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Clock className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                  <span>วันและเวลาทำการ</span>
                </div>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                  {settings.office_hours}
                </p>
              </div>
            ) : null}

            {settings.phone ? (
              <div className="min-w-0 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Phone className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                  <span>โทรศัพท์</span>
                </div>
                <p className="mt-2 text-[15px] font-medium text-muted-foreground">
                  {settings.phone}
                </p>
              </div>
            ) : null}

            {settings.email ? (
              <div className="min-w-0 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Mail className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                  <span>อีเมลติดต่อ</span>
                </div>
                <a
                  href={`mailto:${settings.email}`}
                  className="mt-2 inline-block break-all text-[15px] font-medium text-[#1E40AF] hover:underline"
                >
                  {settings.email}
                </a>
              </div>
            ) : null}

            {safeWebsiteUrl ? (
              <div className="min-w-0 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Globe className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                  <span>เว็บไซต์โรงเรียน</span>
                </div>
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 break-all text-[15px] font-medium text-[#1E40AF] hover:underline"
                >
                  <span>{safeWebsiteUrl}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
            ) : null}

            {safeFacebookUrl ? (
              <div className="min-w-0 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Globe className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                  <span>Facebook</span>
                </div>
                <a
                  href={safeFacebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 break-all text-[15px] font-medium text-[#1E40AF] hover:underline"
                >
                  <span>เปิดเพจ Facebook</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
            ) : null}

            {settings.line_id_or_url ? (
              <div className="min-w-0 rounded-xl border border-border bg-background/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>LINE Official / LINE ID</span>
                </div>
                {safeLineUrl ? (
                  <a
                    href={safeLineUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 break-all text-[15px] font-medium text-[#1E40AF] hover:underline"
                  >
                    <span>เปิดช่องทาง LINE</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="mt-2 text-[15px] font-medium text-muted-foreground">
                    {settings.line_id_or_url}
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Section 4: FAQ Accordion */}
      <section className="min-w-0 space-y-5">
        <div>
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E40AF]">
            <BookOpen className="h-4 w-4" />
            คำถามที่พบบ่อย (FAQ)
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            ข้อสงสัยเกี่ยวกับการเรียน การเช็คชื่อ และการวัดผล
          </h2>
        </div>

        <AboutFaqAccordion faqs={faqs} />
      </section>
    </div>
  );

  // Authenticated user: render inside DashboardHeader (Sidebar shell)
  if (viewerProfile) {
    return (
      <DashboardHeader
        fullName={viewerProfile.fullName}
        role={viewerProfile.role}
        schoolName={viewerProfile.schoolName}
        homeHref={viewerProfile.homeHref}
      >
        {pageBody}
      </DashboardHeader>
    );
  }

  // Public visitor: render with clean public Top Navigation & Footer
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="border-b border-border bg-card">
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3.5 transition-opacity hover:opacity-90"
          >
            <SchoolLogo size="md" />
            <div className="min-w-0">
              <p className="text-lg font-bold tracking-tight text-foreground">
                คณิตศาสตร์ ม.6
              </p>
              <p className="text-sm text-muted-foreground">
                {settings.school_name}
              </p>
            </div>
          </Link>

          <nav
            aria-label="เมนูลัดหน้าแรก"
            className="flex flex-wrap items-center gap-2.5"
          >
            <Link
              href="/"
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              หน้าแรก
            </Link>
            <Link
              href="/about"
              aria-current="page"
              className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground"
            >
              เกี่ยวกับเรา
            </Link>
            <Link href="/login">
              <Button variant="outline" size="sm" className="text-sm">
                เข้าสู่ระบบ
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="text-sm">
                ลงทะเบียนใช้งาน
              </Button>
            </Link>
          </nav>
        </header>
      </div>

      <div className="mx-auto min-w-0 max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
        {pageBody}
      </div>

      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-foreground">
            แพลตฟอร์มการเรียนรู้คณิตศาสตร์ ม.6 • {settings.school_name}
          </p>
          <p>ออกแบบเพื่อความสบายตาในการอ่านสมการและการวัดผลรายบุคคล</p>
        </div>
      </footer>
    </main>
  );
}
