import React from "react";
import { cn } from "@/lib/utils";

interface SchoolLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SchoolLogoProps["size"]>, string> = {
  sm: "h-9 w-9",
  md: "h-10 w-10",
  lg: "h-12 w-12",
};

export function SchoolLogo({ size = "sm", className }: SchoolLogoProps) {
  return (
    <div
      className={cn(
        "shrink-0 overflow-hidden rounded-full border border-border bg-white shadow-xs ring-2 ring-sky-500/15",
        SIZE_CLASSES[size],
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/logo-skt.jpg"
        alt="ตราโรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี"
        className="h-full w-full scale-[1.03] object-cover"
      />
    </div>
  );
}
