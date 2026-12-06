import Link from "next/link";
import { Calculator, LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { UserRole } from "@/types/database";

interface DashboardHeaderProps {
  fullName: string;
  role: UserRole;
  schoolName: string;
  homeHref: string;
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
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href={homeHref} className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground sm:text-base">
              คณิตศาสตร์ ม.6
            </p>
            <p className="text-xs text-muted-foreground">{schoolName}</p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium text-foreground">{fullName}</p>
            <Badge variant="secondary" className="mt-0.5 text-[11px]">
              {ROLE_LABELS[role]}
            </Badge>
          </div>
          <form action={logoutAction}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut className="h-4 w-4" />
              <span>ออกจากระบบ</span>
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
