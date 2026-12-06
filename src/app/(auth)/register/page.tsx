import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";
import { SchoolLogo } from "@/components/ui/school-logo";

export default function RegisterPage() {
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

      <RegisterForm />
    </main>
  );
}
