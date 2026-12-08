import Link from "next/link";
import {
  Calculator,
  CalendarCheck,
  ClipboardList,
  FileBarChart2,
  Users,
} from "lucide-react";
import type { ClassroomTabKey } from "@/lib/classroom/attendance";
import { cn } from "@/lib/utils";

interface ClassroomTabsProps {
  basePath: string;
  activeTab: ClassroomTabKey;
  attendanceCount?: number;
  atRiskCount?: number;
}

const TABS: Array<{
  key: ClassroomTabKey;
  label: string;
  icon: typeof Users;
}> = [
  { key: "overview", label: "ภาพรวมและสมาชิก", icon: Users },
  { key: "attendance", label: "เช็คชื่อเข้าเรียน", icon: CalendarCheck },
  { key: "assignments", label: "งานและการส่งงาน", icon: ClipboardList },
  { key: "gradebook", label: "สมุดคะแนนและตัดเกรด", icon: Calculator },
  { key: "reports", label: "รายงานและส่งออก", icon: FileBarChart2 },
];

export function ClassroomTabs({
  basePath,
  activeTab,
  attendanceCount = 0,
  atRiskCount = 0,
}: ClassroomTabsProps) {
  return (
    <div className="min-w-0 overflow-x-auto border-b border-border pb-px">
      <nav
        aria-label="แท็บจัดการห้องเรียน"
        className="flex min-w-max items-center gap-1"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          const href =
            tab.key === "overview" ? basePath : `${basePath}?tab=${tab.key}`;

          return (
            <Link
              key={tab.key}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors duration-150",
                isActive
                  ? "border-primary bg-accent/50 font-semibold text-primary rounded-t-xl"
                  : "border-transparent text-muted-foreground hover:border-border hover:bg-secondary/60 hover:text-foreground rounded-t-xl"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.key === "attendance" && attendanceCount > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-xs font-semibold tabular-nums text-foreground">
                  {attendanceCount}
                </span>
              ) : null}
              {tab.key === "attendance" && atRiskCount > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-100 px-1.5 text-xs font-semibold tabular-nums text-rose-700">
                  เสี่ยง {atRiskCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
