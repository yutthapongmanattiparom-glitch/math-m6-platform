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
    <LoginForm
      registeredSuccess={registeredSuccess}
      externalError={externalError}
    />
  );
}
