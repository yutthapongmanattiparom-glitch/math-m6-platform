"use client";

import React, { useRef, useState } from "react";
import {
  Eraser,
  Maximize2,
  MousePointerClick,
  PenTool,
  RotateCw,
  Save,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  AnnotationPoint,
  AnnotationStroke,
} from "@/lib/annotations/types";
import { cn } from "@/lib/utils";

const PEN_COLORS = [
  { hex: "#DC2626", label: "แดง" },
  { hex: "#2563EB", label: "น้ำเงิน" },
  { hex: "#16A34A", label: "เขียว" },
] as const;

const PEN_WIDTHS = [
  { value: 2.5, label: "เล็ก" },
  { value: 4.5, label: "กลาง" },
  { value: 7.5, label: "ใหญ่" },
] as const;

function strokesToSvgPath(points: AnnotationPoint[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const p = points[0]!;
    return `M ${p.x} ${p.y} L ${p.x + 0.0005} ${p.y + 0.0005}`;
  }
  return points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(4)} ${p.y.toFixed(4)}`)
    .join(" ");
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

interface AnnotatedImageEditorProps {
  imageUrl: string;
  alt: string;
  strokes: AnnotationStroke[];
  onChangeStrokes: (next: AnnotationStroke[]) => void;
  zoom: number;
  rotation: number;
  onZoomChange: (nextZoom: number) => void;
  onRotate: () => void;
  onSaveAnnotation?: () => void;
  isSavingAnnotation?: boolean;
}

export function AnnotatedImageEditor({
  imageUrl,
  alt,
  strokes,
  onChangeStrokes,
  zoom,
  rotation,
  onZoomChange,
  onRotate,
  onSaveAnnotation,
  isSavingAnnotation = false,
}: AnnotatedImageEditorProps) {
  const [mode, setMode] = useState<"view" | "draw">("draw");
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState<number>(PEN_WIDTHS[1].value);
  const [activeStroke, setActiveStroke] = useState<AnnotationStroke | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const isDrawingRef = useRef(false);
  const activePointsRef = useRef<AnnotationPoint[]>([]);

  function getNormalizedPoint(e: React.PointerEvent<SVGSVGElement>): AnnotationPoint | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const u = clamp01((e.clientX - rect.left) / rect.width);
    const v = clamp01((e.clientY - rect.top) / rect.height);

    // Map screen-space bounding rect coordinates back to unrotated image space
    const normalizedRot = ((rotation % 360) + 360) % 360;
    if (normalizedRot === 90) {
      return { x: v, y: 1 - u };
    }
    if (normalizedRot === 180) {
      return { x: 1 - u, y: 1 - v };
    }
    if (normalizedRot === 270) {
      return { x: 1 - v, y: u };
    }
    return { x: u, y: v };
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (mode !== "draw") return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    activePointsRef.current = [pt];
    setActiveStroke({
      color: penColor,
      width: penWidth,
      points: [pt],
    });
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!isDrawingRef.current || mode !== "draw") return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    const pts = activePointsRef.current;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 0.002) {
      return;
    }

    const nextPts = [...pts, pt];
    activePointsRef.current = nextPts;
    setActiveStroke({
      color: penColor,
      width: penWidth,
      points: nextPts,
    });
  }

  function finishStroke(e: React.PointerEvent<SVGSVGElement>) {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const finalPoints = activePointsRef.current;
    activePointsRef.current = [];
    setActiveStroke(null);

    if (finalPoints.length > 0) {
      onChangeStrokes([
        ...strokes,
        {
          color: penColor,
          width: penWidth,
          points: finalPoints,
        },
      ]);
    }
  }

  function handleUndo() {
    if (strokes.length === 0) return;
    onChangeStrokes(strokes.slice(0, -1));
  }

  function handleClear() {
    if (strokes.length === 0) return;
    onChangeStrokes([]);
  }

  return (
    <div className="space-y-2.5">
      {/* Toolbar: Mode toggle, Pen colors, Pen widths, Undo/Clear, Zoom/Rotate */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-secondary/50 p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border bg-card p-0.5">
            <button
              type="button"
              onClick={() => setMode("draw")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                mode === "draw"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <PenTool className="h-3.5 w-3.5" />
              โหมดวาด
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                mode === "view"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              ซูม/เลื่อน
            </button>
          </div>

          {mode === "draw" ? (
            <>
              <div className="flex items-center gap-1 rounded-lg border bg-card px-1.5 py-1">
                {PEN_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={`ปากกาสี${c.label}`}
                    onClick={() => setPenColor(c.hex)}
                    className={cn(
                      "h-5 w-5 cursor-pointer rounded-full border transition-transform",
                      penColor === c.hex
                        ? "scale-110 ring-2 ring-foreground ring-offset-1"
                        : "opacity-80 hover:opacity-100"
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg border bg-card px-1.5 py-0.5">
                {PEN_WIDTHS.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    onClick={() => setPenWidth(w.value)}
                    className={cn(
                      "cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors",
                      penWidth === w.value
                        ? "bg-secondary font-semibold text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={strokes.length === 0}
            onClick={handleUndo}
            title="ย้อนกลับเส้นล่าสุด"
          >
            <Undo2 className="h-3.5 w-3.5" />
            ย้อนกลับ
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs text-destructive hover:text-destructive"
            disabled={strokes.length === 0}
            onClick={handleClear}
            title="ล้างเส้นทั้งหมดในแผ่นนี้"
          >
            <Eraser className="h-3.5 w-3.5" />
            ล้างเส้น
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2"
            onClick={() =>
              onZoomChange(Math.max(0.5, Number((zoom - 0.25).toFixed(2))))
            }
            title="ย่อ"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="min-w-11 text-center font-mono text-xs tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2"
            onClick={() =>
              onZoomChange(Math.min(3, Number((zoom + 0.25).toFixed(2))))
            }
            title="ขยาย"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={onRotate}
            title="หมุนภาพ 90 องศา"
          >
            <RotateCw className="h-3.5 w-3.5" />
            90°
          </Button>
          {onSaveAnnotation ? (
            <Button
              type="button"
              size="sm"
              className="h-7 px-2.5 text-xs"
              disabled={isSavingAnnotation}
              onClick={onSaveAnnotation}
            >
              <Save className="h-3.5 w-3.5" />
              {isSavingAnnotation ? "กำลังบันทึก..." : "บันทึกรอยตรวจ"}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Image + Normalized SVG Overlay */}
      <div className="flex max-h-[540px] min-h-[320px] items-center justify-center overflow-auto rounded-lg border bg-slate-900/5 p-4">
        <div
          className="relative inline-block transition-transform duration-150"
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            transformOrigin: "center center",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={alt}
            draggable={false}
            className="block max-h-[470px] max-w-full select-none rounded"
          />

          <svg
            ref={svgRef}
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className={cn(
              "absolute inset-0 h-full w-full",
              mode === "draw"
                ? "cursor-crosshair touch-none"
                : "pointer-events-none"
            )}
          >
            {strokes.map((stroke, idx) => (
              <path
                key={idx}
                d={strokesToSvgPath(stroke.points)}
                fill="none"
                stroke={stroke.color}
                strokeWidth={stroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {activeStroke ? (
              <path
                d={strokesToSvgPath(activeStroke.points)}
                fill="none"
                stroke={activeStroke.color}
                strokeWidth={activeStroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
          </svg>
        </div>
      </div>
    </div>
  );
}

interface ReadOnlyAnnotatedImageProps {
  imageUrl: string;
  alt: string;
  strokes?: AnnotationStroke[];
}

export function ReadOnlyAnnotatedImage({
  imageUrl,
  alt,
  strokes = [],
}: ReadOnlyAnnotatedImageProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative block w-full cursor-pointer overflow-hidden rounded-lg border bg-white text-left transition hover:border-primary/50"
        title="คลิกเพื่อขยายดูภาพและรอยตรวจของครู"
      >
        <div className="relative w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={alt}
            className="block max-h-56 w-full object-contain bg-slate-50"
          />
          {strokes.length > 0 ? (
            <svg
              viewBox="0 0 1 1"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {strokes.map((stroke, idx) => (
                <path
                  key={idx}
                  d={strokesToSvgPath(stroke.points)}
                  fill="none"
                  stroke={stroke.color}
                  strokeWidth={Math.max(2, stroke.width * 0.85)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
          ) : null}
        </div>
        <div className="flex items-center justify-between border-t bg-card px-2.5 py-1.5 text-[11px] text-muted-foreground">
          <span>
            {strokes.length > 0
              ? `มีรอยตรวจจากครู (${strokes.length} เส้น)`
              : alt}
          </span>
          <span className="inline-flex items-center gap-1 text-primary group-hover:underline">
            <Maximize2 className="h-3 w-3" />
            ขยายดู
          </span>
        </div>
      </button>

      <Dialog open={open} onOpenChange={setOpen} maxWidthClassName="max-w-3xl">
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{alt}</DialogTitle>
          </DialogHeader>
          <div className="flex max-h-[75vh] items-center justify-center overflow-auto rounded-lg border bg-slate-900/5 p-3">
            <div className="relative inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt={alt}
                className="block max-h-[68vh] max-w-full rounded"
              />
              {strokes.length > 0 ? (
                <svg
                  viewBox="0 0 1 1"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {strokes.map((stroke, idx) => (
                    <path
                      key={idx}
                      d={strokesToSvgPath(stroke.points)}
                      fill="none"
                      stroke={stroke.color}
                      strokeWidth={stroke.width}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                </svg>
              ) : null}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
