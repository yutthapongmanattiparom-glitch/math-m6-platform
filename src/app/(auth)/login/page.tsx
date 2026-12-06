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
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link
        href="/"
        className="group mb-6 flex items-center gap-3.5 text-foreground transition-opacity hover:opacity-90"
      >
        <SchoolLogo
          size="lg"
          className="transition-transform duration-200 group-hover:scale-[1.04]"
        />
        <div>
          <p className="text-lg font-bold tracking-tight">คณิตศาสตร์ ม.6</p>
          <p className="text-xs text-muted-foreground">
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
