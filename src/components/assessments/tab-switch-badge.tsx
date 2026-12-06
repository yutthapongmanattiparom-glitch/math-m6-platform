"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface TabSwitchLogEntry {
  timestamp: string;
  reason?: string;
}

interface TabSwitchBadgeProps {
  studentName: string;
  count: number;
  logs: TabSwitchLogEntry[];
}

function formatThaiDateTimeBE(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return (
    new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date) + " น."
  );
}

function getReasonLabel(reason?: string): string {
  if (reason === "visibility_hidden") {
    return "สลับแท็บหรือพับหน้าต่างเบราว์เซอร์";
  }
  if (reason === "window_blur") {
    return "คลิกออกนอกหน้าต่างทำข้อสอบ";
  }
  return "สลับออกจากหน้าต่างทำข้อสอบ";
}

export function TabSwitchBadge({
  studentName,
  count,
  logs,
}: TabSwitchBadgeProps) {
  const [open, setOpen] = useState(false);

  if (count <= 0) {
    return (
      <Badge variant="success" className="gap-1 tabular-nums">
        <CheckCircle2 className="h-3 w-3" />
        <span>0 ครั้ง (ปกติ)</span>
      </Badge>
    );
  }

  const isHighRisk = count >= 3;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex cursor-pointer items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full"
        title="คลิกดูประวัติวันเวลาที่สลับหน้าจอ"
      >
        {isHighRisk ? (
          <Badge variant="destructive" className="gap-1 tabular-nums hover:opacity-90">
            <ShieldAlert className="h-3 w-3" />
            <span>{count} ครั้ง</span>
            <Eye className="ml-0.5 h-3 w-3 opacity-80" />
          </Badge>
        ) : (
          <Badge
            variant="outline"
            className="gap-1 border-amber-300 bg-amber-50 text-amber-800 tabular-nums hover:bg-amber-100"
          >
            <AlertTriangle className="h-3 w-3" />
            <span>{count} ครั้ง</span>
            <Eye className="ml-0.5 h-3 w-3 opacity-80" />
          </Badge>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ประวัติการสลับหน้าจอระหว่างทำสอบ</DialogTitle>
            <DialogDescription>
              นักเรียน:{" "}
              <span className="font-semibold text-foreground">{studentName}</span>{" "}
              • รวมทั้งหมด{" "}
              <span className="font-semibold tabular-nums text-foreground">
                {count} ครั้ง
              </span>
            </DialogDescription>
          </DialogHeader>

          {logs.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              ไม่มีรายละเอียดเวลาที่บันทึกไว้
            </p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {logs.map((entry, idx) => (
                <div
                  key={`${entry.timestamp}-${idx}`}
                  className="flex items-start justify-between gap-3 rounded-lg border bg-secondary/45 px-3 py-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-foreground">
                      ครั้งที่ {idx + 1}: {getReasonLabel(entry.reason)}
                    </p>
                    <p className="tabular-nums text-muted-foreground">
                      {formatThaiDateTimeBE(entry.timestamp)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              ปิดหน้าต่าง
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
