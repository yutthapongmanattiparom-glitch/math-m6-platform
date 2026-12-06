import Link from "next/link";
import { Calculator } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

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
        className="mb-6 flex items-center gap-2.5 text-slate-900 transition hover:opacity-80"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Calculator className="h-5 w-5" />
        </div>
        <span className="text-lg font-semibold">คณิตศาสตร์ ม.6</span>
      </Link>

      <LoginForm
        registeredSuccess={registeredSuccess}
        externalError={externalError}
      />
    </main>
  );
}
