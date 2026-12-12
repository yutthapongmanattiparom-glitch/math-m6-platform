import React from "react";
import { cn } from "@/lib/utils";

interface DoodleProps {
  className?: string;
}

/**
 * Minimalist transparent line-art doodle: open study sheets & warm terracotta bookmark
 */
export function StudyBooksDoodle({ className }: DoodleProps) {
  return (
    <svg
      viewBox="0 0 132 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", className)}
    >
      {/* Subtle warm spot */}
      <circle cx="96" cy="34" r="14" fill="#DBEAFE" />
      {/* Stacked sheets / open book */}
      <path
        d="M22 66C34 61 52 61 64 68C76 61 94 61 106 66V26C94 21 76 21 64 28C52 21 34 21 22 26V66Z"
        stroke="#0F172A"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M64 28V68"
        stroke="#0F172A"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Left page minimalist text lines */}
      <path
        d="M32 37H53M32 45H50M32 53H45"
        stroke="#0F172A"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Right page tiny graph sketch */}
      <path
        d="M74 52C79 38 88 38 95 49"
        stroke="#1E40AF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M73 54H96"
        stroke="#0F172A"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Warm bookmark ribbon */}
      <path
        d="M84 22V12H93V24L88.5 20.5L84 22Z"
        fill="#1E40AF"
        stroke="#0F172A"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Tiny sparkle */}
      <path
        d="M114 18V24M111 21H117"
        stroke="#1E40AF"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="18" r="2" stroke="#1E40AF" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Minimalist transparent line-art doodle: enrichment exam sheet & achievement ribbon
 */
export function EnrichmentExamDoodle({ className }: DoodleProps) {
  return (
    <svg
      viewBox="0 0 132 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", className)}
    >
      {/* Subtle warm spot */}
      <circle cx="92" cy="48" r="15" fill="#DBEAFE" />
      {/* Exam paper */}
      <rect
        x="26"
        y="16"
        width="56"
        height="58"
        rx="7"
        stroke="#0F172A"
        strokeWidth="1.8"
      />
      <path
        d="M36 30H64M36 40H58M36 50H52"
        stroke="#0F172A"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Warm checkmark */}
      <path
        d="M37 60L42 64.5L51 55.5"
        stroke="#1E40AF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Minimalist medal / badge */}
      <circle cx="94" cy="42" r="13" stroke="#0F172A" strokeWidth="1.8" />
      <path
        d="M94 35L96.2 39.5L101 40.2L97.5 43.6L98.3 48.3L94 46L89.7 48.3L90.5 43.6L87 40.2L91.8 39.5L94 35Z"
        fill="#1E40AF"
      />
      <path
        d="M88 54L85 70L94 65L103 70L100 54"
        stroke="#0F172A"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tiny sparkle */}
      <path
        d="M113 20V26M110 23H116"
        stroke="#1E40AF"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Minimalist transparent line-art doodle: A-Level practice stopwatch & rising curve
 */
export function PracticeTimerDoodle({ className }: DoodleProps) {
  return (
    <svg
      viewBox="0 0 132 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("select-none", className)}
    >
      {/* Subtle warm spot */}
      <circle cx="48" cy="48" r="16" fill="#DBEAFE" />
      {/* Stopwatch body */}
      <circle cx="48" cy="48" r="22" stroke="#0F172A" strokeWidth="1.8" />
      <path
        d="M42 20H54M48 20V26M64 31L68 27"
        stroke="#0F172A"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Clock hands */}
      <path
        d="M48 48V37M48 48L57 52"
        stroke="#1E40AF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="48" cy="48" r="2.2" fill="#0F172A" />
      {/* Rising score curve on right */}
      <path
        d="M82 64H118"
        stroke="#0F172A"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M84 58L95 48L103 52L115 32"
        stroke="#1E40AF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="115" cy="32" r="3" fill="#1E40AF" />
      {/* Tiny sparkle */}
      <path
        d="M90 22V28M87 25H93"
        stroke="#1E40AF"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
