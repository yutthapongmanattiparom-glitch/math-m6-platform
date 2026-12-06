"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
] as const;

const THAI_DAYS_SHORT = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"] as const;

interface ParsedDateTime {
  year: number;
  month: number; // 0-indexed (0..11)
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
}

function parseLocalDateTime(value: string): ParsedDateTime | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  if (
    Number.isNaN(year) ||
    month < 0 ||
    month > 11 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return { year, month, day, hour, minute };
}

function formatLocalDateTime(parts: ParsedDateTime): string {
  const yyyy = String(parts.year).padStart(4, "0");
  const mm = String(parts.month + 1).padStart(2, "0");
  const dd = String(parts.day).padStart(2, "0");
  const hh = String(parts.hour).padStart(2, "0");
  const min = String(parts.minute).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function formatThaiDisplay(parts: ParsedDateTime): string {
  const buddhistYear = parts.year + 543;
  const monthName = THAI_MONTHS[parts.month] ?? "";
  const hh = String(parts.hour).padStart(2, "0");
  const min = String(parts.minute).padStart(2, "0");
  return `${parts.day} ${monthName} ${buddhistYear} เวลา ${hh}:${min} น.`;
}

interface ThaiDateTimePickerProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function ThaiDateTimePicker({
  id,
  value,
  onChange,
  placeholder = "เลือกวันและเวลา (พ.ศ.)",
  disabled = false,
}: ThaiDateTimePickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const parsed = useMemo(() => parseLocalDateTime(value), [value]);

  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(
    () => parsed?.year ?? new Date().getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(
    () => parsed?.month ?? new Date().getMonth()
  );

  // Sync calendar view month/year when opening
  useEffect(() => {
    if (isOpen) {
      const base = parsed ?? {
        year: new Date().getFullYear(),
        month: new Date().getMonth(),
      };
      setViewYear(base.year);
      setViewMonth(base.month);
    }
  }, [isOpen, parsed]);

  // Close popover when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todayDay = now.getDate();

  function goToPrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goToNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function selectDay(day: number) {
    const hour = parsed?.hour ?? 8;
    const minute = parsed?.minute ?? 0;
    onChange(
      formatLocalDateTime({
        year: viewYear,
        month: viewMonth,
        day,
        hour,
        minute,
      })
    );
  }

  function updateTime(nextHour: number, nextMinute: number) {
    const base = parsed ?? {
      year: viewYear,
      month: viewMonth,
      day: todayDay,
      hour: nextHour,
      minute: nextMinute,
    };
    onChange(
      formatLocalDateTime({
        year: base.year,
        month: base.month,
        day: base.day,
        hour: nextHour,
        minute: nextMinute,
      })
    );
  }

  function handleSelectNow() {
    const current = new Date();
    const nextParts: ParsedDateTime = {
      year: current.getFullYear(),
      month: current.getMonth(),
      day: current.getDate(),
      hour: current.getHours(),
      minute: current.getMinutes(),
    };
    setViewYear(nextParts.year);
    setViewMonth(nextParts.month);
    onChange(formatLocalDateTime(nextParts));
  }

  function handleClear(e?: React.MouseEvent) {
    e?.stopPropagation();
    onChange("");
    setIsOpen(false);
  }

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-1">
        <button
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen((prev) => !prev)}
          className={cn(
            "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-left text-sm ring-offset-background transition-colors",
            "hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            disabled && "cursor-not-allowed opacity-50"
          )}
        >
          <span className="flex items-center gap-2 truncate">
            <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className={parsed ? "text-foreground" : "text-muted-foreground"}>
              {parsed ? formatThaiDisplay(parsed) : placeholder}
            </span>
          </span>
          {parsed && !disabled ? (
            <span
              role="button"
              tabIndex={0}
              aria-label="ล้างค่าวันเวลา"
              onClick={handleClear}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onChange("");
                  setIsOpen(false);
                }
              }}
              className="ml-1 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
        </button>
      </div>

      {isOpen ? (
        <div className="absolute left-0 top-11 z-50 w-80 rounded-xl border bg-background p-3.5 shadow-lg">
          {/* Month / Buddhist Year header */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={goToPrevMonth}
              aria-label="เดือนก่อนหน้า"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="text-sm font-semibold">
              {THAI_MONTHS[viewMonth]} {viewYear + 543}
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={goToNextMonth}
              aria-label="เดือนถัดไป"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Thai weekday headers */}
          <div className="mb-1 grid grid-cols-7 text-center text-xs font-medium text-muted-foreground">
            {THAI_DAYS_SHORT.map((dayLabel) => (
              <div key={dayLabel} className="py-1">
                {dayLabel}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }

              const isSelected =
                parsed?.year === viewYear &&
                parsed?.month === viewMonth &&
                parsed?.day === day;
              const isToday =
                todayYear === viewYear &&
                todayMonth === viewMonth &&
                todayDay === day;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => selectDay(day)}
                  className={cn(
                    "flex h-8 w-full items-center justify-center rounded-md text-xs font-medium transition-colors",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : isToday
                        ? "border border-primary/50 bg-primary/10 text-primary"
                        : "hover:bg-muted"
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Time selector */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              เวลา
            </span>
            <div className="flex items-center gap-1.5">
              <select
                aria-label="ชั่วโมง"
                value={parsed?.hour ?? 8}
                onChange={(e) =>
                  updateTime(Number(e.target.value), parsed?.minute ?? 0)
                }
                className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
              >
                {hours.map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}
                  </option>
                ))}
              </select>
              <span className="text-xs font-semibold">:</span>
              <select
                aria-label="นาที"
                value={parsed?.minute ?? 0}
                onChange={(e) =>
                  updateTime(parsed?.hour ?? 8, Number(e.target.value))
                }
                className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
              >
                {minutes.map((m) => (
                  <option key={m} value={m}>
                    {String(m).padStart(2, "0")}
                  </option>
                ))}
              </select>
              <span className="text-xs text-muted-foreground">น.</span>
            </div>
          </div>

          {/* Shortcut footer */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={handleSelectNow}
              >
                วันนี้ / ตอนนี้
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() => handleClear()}
              >
                ล้างค่า
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              className="h-7 px-3 text-xs"
              onClick={() => setIsOpen(false)}
            >
              ตกลง
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
