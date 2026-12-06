import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { SchoolLogo } from "@/components/ui/school-logo";

interface LoginPageProps {
  searchParams: Promise<{
    registered?: string;
    error?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const registeredSuccess = params.registered === "1";
  const externalError =
    params.error === "profile_missing"
      ? "ไม่พบข้อมูลโปรไฟล์ผู้ใช้งาน กรุณาติดต่อผู้ดูแลระบบหรือลงทะเบียนใหม่"
      : undefined;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <Link
        href="/"
        className="mb-6 flex items-center gap-3 text-slate-900 transition hover:opacity-80"
      >
        <SchoolLogo size="md" />
        <div>
          <p className="text-base font-semibold leading-tight">คณิตศาสตร์ ม.6</p>
          <p className="text-xs text-slate-500">
            โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
          </p>
        </div>
      </Link>

      <LoginForm
        registeredSuccess={registeredSuccess}
        externalError={externalError}
      />
    </main>
  );
}
