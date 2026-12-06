import Link from "next/link";
import { BookOpen, Calculator, GraduationCap, ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
      <div className="mx-auto flex max-w-5xl flex-col px-4 py-10 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-semibold text-slate-900">
                คณิตศาสตร์ ม.6
              </p>
              <p className="text-xs text-slate-500">
                Math M.6 Learning &amp; Assessment Platform
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              เข้าสู่ระบบ
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition hover:opacity-90"
            >
              ลงทะเบียน
            </Link>
          </div>
        </header>

        <section className="py-16 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-medium text-blue-700">
            <GraduationCap className="h-3.5 w-3.5" />
            หลักสูตรแกนกลางฯ สสวท. มัธยมศึกษาปีที่ 6
          </span>
          <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            ห้องเรียนและระบบวัดประเมินผลคณิตศาสตร์ ม.6
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600">
            จัดการห้องเรียนออนไลน์ ส่งรหัสเข้าร่วมห้องสำหรับนักเรียน
            พร้อมรองรับบทเรียนสมการคณิตศาสตร์ การสอบออนไลน์ และการตรวจให้คะแนนอย่างเป็นระบบ
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/register"
              className="rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
            >
              เริ่มต้นใช้งานฟรี
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              เข้าสู่ระบบด้วยบัญชีที่มีอยู่
            </Link>
          </div>
        </section>

        <section className="grid gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              จัดการห้องเรียนง่ายด้วยรหัส 6 หลัก
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              ครูสร้างห้องเรียนตามปีการศึกษาและภาคเรียน พร้อมสุ่มรหัส 6 หลักให้นักเรียนกดเข้าร่วมได้ทันที
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Calculator className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              ออกแบบเพื่อคณิตศาสตร์ ม.6 โดยเฉพาะ
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              รองรับทั้งบทเรียน สมการคณิตศาสตร์ และระบบประเมินผลรายทักษะในลำดับขั้นต่อไป
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              แยกสิทธิ์ครูและนักเรียนปลอดภัย
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              ควบคุมการเข้าถึงข้อมูลด้วย Row-Level Security (RLS) แยกตามโรงเรียนและบทบาทผู้ใช้
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
