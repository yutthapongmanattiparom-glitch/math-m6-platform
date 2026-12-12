"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

/* ============================================================================
 * 1. ScrollFlowConnector — Dotted #1E40AF arrow that draws on scroll
 * ============================================================================ */
interface ScrollFlowConnectorProps {
  label?: string;
  isCaptureMode?: boolean;
  className?: string;
}

export function ScrollFlowConnector({
  label,
  isCaptureMode = false,
  className,
}: ScrollFlowConnectorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(isCaptureMode ? 1 : 0);

  useEffect(() => {
    if (isCaptureMode) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const updateProgress = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      // Draw smoothly as the connector enters the middle 85% -> 45% of viewport
      const raw = (vh * 0.88 - rect.top) / (vh * 0.42);
      const clamped = Math.max(0, Math.min(1, raw));
      setProgress((prev) => Math.max(prev, clamped));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isCaptureMode]);

  const pathLength = 64;
  const dashOffset = pathLength * (1 - progress);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "flex flex-col items-center justify-center py-2",
        className
      )}
    >
      {label ? (
        <span className="mb-1.5 rounded-[3px] border border-[#1E40AF]/30 bg-white px-2.5 py-0.5 font-geist text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
          {label}
        </span>
      ) : null}
      <svg
        width="28"
        height="72"
        viewBox="0 0 28 72"
        fill="none"
        className="overflow-visible text-[#1E40AF]"
      >
        {/* Subtle guide track */}
        <line
          x1="14"
          y1="0"
          x2="14"
          y2="60"
          stroke="#CBD5E1"
          strokeWidth="2"
          strokeDasharray="3 5"
        />
        {/* Animated dotted connector */}
        <line
          x1="14"
          y1="0"
          x2="14"
          y2="60"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="3 5"
          strokeDashoffset={dashOffset}
          style={{
            transition: isCaptureMode ? "none" : "stroke-dashoffset 120ms linear",
          }}
        />
        {/* Arrowhead */}
        <path
          d="M7 54L14 64L21 54"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="square"
          style={{
            opacity: progress > 0.7 ? 1 : 0.25,
            transition: isCaptureMode ? "none" : "opacity 180ms ease-out",
          }}
        />
      </svg>
    </div>
  );
}

/* ============================================================================
 * 2. ParametricMathCanvas — Interactive Calculus Tangent + SKT Triangle/Circle
 * ============================================================================ */
interface ParametricMathCanvasProps {
  isCaptureMode?: boolean;
}

const CANVAS_W = 580;
const CANVAS_H = 312;
const X_MIN = -3;
const X_MAX = 3;
const Y_MIN = -2.2;
const Y_MAX = 2.2;

export function ParametricMathCanvas({
  isCaptureMode = false,
}: ParametricMathCanvasProps) {
  const [freq, setFreq] = useState(1.25);
  const [isPlaying, setIsPlaying] = useState(!isCaptureMode);
  const [phase, setPhase] = useState(isCaptureMode ? 0.65 : 0);

  useEffect(() => {
    if (isCaptureMode || !isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      setPhase((prev) => (prev + dt * 0.55) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isCaptureMode, isPlaying]);

  const W = CANVAS_W;
  const H = CANVAS_H;

  const toSvgX = (x: number) => 44 + ((x - X_MIN) / (X_MAX - X_MIN)) * (CANVAS_W - 88);
  const toSvgY = (y: number) => CANVAS_H - 36 - ((y - Y_MIN) / (Y_MAX - Y_MIN)) * (CANVAS_H - 72);

  // Calculus curve: f(x) = 1.15 * sin(freq * x) + 0.25 * x
  const evalF = (x: number) => 1.15 * Math.sin(freq * x) + 0.25 * x;
  const evalDf = (x: number) => 1.15 * freq * Math.cos(freq * x) + 0.25;

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    const steps = 120;
    for (let i = 0; i <= steps; i += 1) {
      const x = X_MIN + (i / steps) * (X_MAX - X_MIN);
      const y = 1.15 * Math.sin(freq * x) + 0.25 * x;
      const sx = 44 + ((x - X_MIN) / (X_MAX - X_MIN)) * (CANVAS_W - 88);
      const sy = CANVAS_H - 36 - ((y - Y_MIN) / (Y_MAX - Y_MIN)) * (CANVAS_H - 72);
      pts.push(`${i === 0 ? "M" : "L"}${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [freq]);

  // Moving point x0 oscillates smoothly across [-2.2, 2.2]
  const x0 = Math.sin(phase) * 2.15;
  const y0 = evalF(x0);
  const slope = evalDf(x0);

  // Tangent line segment around x0
  const dx = 1.15;
  const tx1 = x0 - dx;
  const ty1 = y0 - slope * dx;
  const tx2 = x0 + dx;
  const ty2 = y0 + slope * dx;

  const px = toSvgX(x0);
  const py = toSvgY(y0);

  // Rotating SKT geometric triangle + circle emblem in top-right corner
  const rotDeg = (phase * 180) / Math.PI;

  return (
    <div className="flex min-w-0 flex-col bg-white">
      {/* Live Math Readout Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#2B2D2F] bg-[#ECEEEB]/60 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 font-geist text-xs font-bold text-[#1E293B]">
          <span className="rounded-[3px] bg-[#2B2D2F] px-2 py-0.5 text-white">
            LIVE CALCULUS
          </span>
          <span className="tabular-nums">
            x = {x0.toFixed(2)}
          </span>
          <span className="tabular-nums text-[#1E40AF]">
            f&apos;(x) = {slope.toFixed(2)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          aria-label={isPlaying ? "หยุดภาพเคลื่อนไหว" : "เล่นภาพเคลื่อนไหว"}
          className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-[3px] border border-[#2B2D2F] bg-white px-2.5 py-0.5 text-xs font-bold text-[#1E293B] hover:bg-[#ECEEEB]"
        >
          {isPlaying ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              <span>หยุด</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              <span>เล่น</span>
            </>
          )}
        </button>
      </div>

      {/* SVG Coordinate & Geometric Canvas */}
      <div className="math-grid-surface relative overflow-hidden p-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="กราฟฟังก์ชันแคลคูลัสพร้อมเส้นสัมผัสเคลื่อนที่หาความชัน"
        >
          {/* Coordinate Axes */}
          <line
            x1="36"
            y1={toSvgY(0)}
            x2={W - 32}
            y2={toSvgY(0)}
            stroke="#2B2D2F"
            strokeWidth="1.5"
          />
          <line
            x1={toSvgX(0)}
            y1="24"
            x2={toSvgX(0)}
            y2={H - 24}
            stroke="#2B2D2F"
            strokeWidth="1.5"
          />
          <text
            x={W - 26}
            y={toSvgY(0) + 4}
            fill="#2B2D2F"
            fontSize="12"
            fontWeight="700"
          >
            x
          </text>
          <text
            x={toSvgX(0) + 8}
            y="30"
            fill="#2B2D2F"
            fontSize="12"
            fontWeight="700"
          >
            y
          </text>

          {/* Synchronized SKT Geometric Triangle + Circle Emblem (top-right) */}
          <g transform={`translate(${W - 66}, 58)`} opacity="0.9">
            <circle
              cx="0"
              cy="0"
              r="28"
              fill="rgba(255,255,255,0.85)"
              stroke="#1E40AF"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <g transform={`rotate(${rotDeg.toFixed(1)})`}>
              <polygon
                points="0,-20 17.3,10 -17.3,10"
                fill="rgba(232,198,132,0.45)"
                stroke="#2B2D2F"
                strokeWidth="1.7"
              />
              <circle cx="0" cy="0" r="3" fill="#1E40AF" />
            </g>
          </g>

          {/* Vertical projection guide from point to X-axis */}
          <line
            x1={px}
            y1={py}
            x2={px}
            y2={toSvgY(0)}
            stroke="#1E40AF"
            strokeWidth="1.25"
            strokeDasharray="3 4"
            opacity="0.65"
          />

          {/* Main Calculus Function Curve */}
          <path
            d={curvePath}
            fill="none"
            stroke="#1E40AF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Moving Tangent Line */}
          <line
            x1={toSvgX(tx1)}
            y1={toSvgY(ty1)}
            x2={toSvgX(tx2)}
            y2={toSvgY(ty2)}
            stroke="#2B2D2F"
            strokeWidth="2"
            strokeDasharray="5 4"
          />

          {/* Tangent Point Marker */}
          <circle
            cx={px}
            cy={py}
            r="9"
            fill="rgba(232,198,132,0.55)"
            stroke="#2B2D2F"
            strokeWidth="1.5"
          />
          <circle cx={px} cy={py} r="4" fill="#1E40AF" />
        </svg>
      </div>

      {/* Compact Parameter Slider */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-[#2B2D2F] bg-white px-4 py-3">
        <label className="flex min-w-[200px] flex-1 items-center gap-3 text-sm font-semibold text-[#1E293B]">
          <span className="shrink-0 font-geist text-xs font-bold uppercase text-muted-foreground">
            ความถี่ ω = {freq.toFixed(2)}
          </span>
          <input
            type="range"
            min="0.6"
            max="2.2"
            step="0.05"
            value={freq}
            onChange={(e) => setFreq(Number(e.target.value))}
            aria-label="ปรับค่าความถี่ของฟังก์ชันแคลคูลัส"
            className="h-2 flex-1 cursor-pointer accent-[#1E40AF]"
          />
        </label>
        <span className="font-geist text-xs font-semibold text-muted-foreground">
          f(x) = 1.15 sin(ωx) + 0.25x
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. StatRingCounter — Infographic Circular Ring + Count-Up Geist Numeral
 * ============================================================================ */
interface StatRingCounterProps {
  value: number;
  max?: number;
  suffix?: string;
  label: string;
  sublabel?: string;
  accentColor?: string;
  isCaptureMode?: boolean;
}

export function StatRingCounter({
  value,
  max = 100,
  suffix = "",
  label,
  sublabel,
  accentColor = "#1E40AF",
  isCaptureMode = false,
}: StatRingCounterProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [displayValue, setDisplayValue] = useState(isCaptureMode ? value : 0);
  const [ringProgress, setRingProgress] = useState(
    isCaptureMode ? Math.min(1, value / max) : 0
  );

  useEffect(() => {
    if (isCaptureMode) {
      setDisplayValue(value);
      setRingProgress(Math.min(1, value / max));
      return;
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setDisplayValue(value);
      setRingProgress(Math.min(1, value / max));
      return;
    }

    let rafId = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();

        const start = performance.now();
        const duration = 700;
        const targetRatio = Math.min(1, value / max);

        const animate = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setDisplayValue(Math.round(value * eased));
          setRingProgress(targetRatio * eased);
          if (t < 1) {
            rafId = requestAnimationFrame(animate);
          }
        };
        rafId = requestAnimationFrame(animate);
      },
      { threshold: 0.25 }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [value, max, isCaptureMode]);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - ringProgress);

  return (
    <div
      ref={ref}
      className="diagram-box flex min-w-0 flex-col items-center p-4 text-center"
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#E4E7E3"
            strokeWidth="7"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth="7"
            strokeDasharray={circumference}
            strokeDashoffset={strokeOffset}
            strokeLinecap="butt"
          />
        </svg>
        <span className="font-geist absolute text-2xl font-bold tabular-nums text-[#1E293B]">
          {displayValue}
          {suffix}
        </span>
      </div>

      <p className="mt-2.5 text-sm font-bold text-[#1E293B]">{label}</p>
      {sublabel ? (
        <p className="mt-0.5 text-[12px] font-medium text-muted-foreground">
          {sublabel}
        </p>
      ) : null}
    </div>
  );
}
