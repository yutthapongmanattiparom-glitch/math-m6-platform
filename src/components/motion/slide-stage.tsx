"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

function checkCaptureQuery(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("capture") === "1";
  } catch {
    return false;
  }
}

export function DottedConnector({
  direction = "right",
  className,
}: {
  direction?: "right" | "down";
  className?: string;
}) {
  if (direction === "down") {
    return (
      <div
        aria-hidden="true"
        className={cn(
          "flex flex-col items-center justify-center py-1",
          className
        )}
      >
        <div className="h-7 border-l-2 border-dotted border-[#1E40AF]" />
        <svg
          width="12"
          height="8"
          viewBox="0 0 12 8"
          fill="none"
          className="-mt-0.5 text-[#1E40AF]"
        >
          <path
            d="M1 1.5L6 6.5L11 1.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="square"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn("flex items-center justify-center px-1", className)}
    >
      <div className="min-w-[28px] flex-1 border-t-2 border-dotted border-[#1E40AF]" />
      <svg
        width="8"
        height="12"
        viewBox="0 0 8 12"
        fill="none"
        className="-ml-0.5 shrink-0 text-[#1E40AF]"
      >
        <path
          d="M1.5 1L6.5 6L1.5 11"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="square"
        />
      </svg>
    </div>
  );
}

interface PageSlideTransitionProps {
  children: React.ReactNode;
  className?: string;
}

export function PageSlideTransition({
  children,
  className,
}: PageSlideTransitionProps) {
  const pathname = usePathname();
  const [captureMode, setCaptureMode] = useState(false);

  useEffect(() => {
    setCaptureMode(checkCaptureQuery());
  }, [pathname]);

  return (
    <div
      key={captureMode ? "static-capture" : pathname}
      className={cn(
        "min-w-0",
        captureMode ? "" : "animate-page-slide",
        className
      )}
    >
      {children}
    </div>
  );
}

interface DiagramBlockRevealProps {
  children: React.ReactNode;
  delayMs?: number;
  direction?: "up" | "left" | "right";
  connector?: "none" | "right" | "down";
  replayKey?: number;
  className?: string;
}

export function DiagramBlockReveal({
  children,
  delayMs = 0,
  direction = "up",
  connector = "none",
  replayKey = 0,
  className,
}: DiagramBlockRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [captureMode, setCaptureMode] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const isCap = checkCaptureQuery();
    setCaptureMode(isCap);
    if (isCap) {
      setVisible(true);
      return;
    }

    setVisible(false);
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [replayKey]);

  const animClass =
    direction === "left"
      ? "animate-block-left"
      : direction === "right"
        ? "animate-block-right"
        : "animate-block-up";

  const content = (
    <div
      ref={ref}
      key={replayKey}
      style={
        !captureMode && visible && delayMs > 0
          ? { animationDelay: `${delayMs}ms` }
          : undefined
      }
      className={cn(
        "min-w-0",
        captureMode
          ? "opacity-100"
          : visible
            ? animClass
            : "opacity-0",
        className
      )}
    >
      {children}
    </div>
  );

  if (connector === "down") {
    return (
      <div className="min-w-0">
        {content}
        <DottedConnector direction="down" />
      </div>
    );
  }

  if (connector === "right") {
    return (
      <div className="flex min-w-0 items-center">
        <div className="min-w-0 flex-1">{content}</div>
        <DottedConnector direction="right" className="hidden lg:flex" />
      </div>
    );
  }

  return content;
}
