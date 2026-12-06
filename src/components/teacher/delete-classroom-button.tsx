"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { deleteClassroomAction } from "@/app/actions/classroom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface DeleteClassroomButtonProps {
  classroomId: string;
  classroomName: string;
  studentCount: number;
  assessmentCount: number;
}

export function DeleteClassroomButton({
  classroomId,
  classroomName,
  studentCount,
  assessmentCount,
}: DeleteClassroomButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requiresNameConfirm = studentCount > 0 || assessmentCount > 0;
  const isConfirmed =
    !requiresNameConfirm || confirmText.trim() === classroomName.trim();

  async function handleConfirm() {
    if (!isConfirmed) return;
    setError(null);
    setIsPending(true);
    const result = await deleteClassroomAction(classroomId);
    setIsPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setOpen(false);
    setConfirmText("");
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
        title="ลบห้องเรียน"
        aria-label={`ลบห้องเรียน ${classroomName}`}
        onClick={() => setOpen(true)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setConfirmText("");
            setError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ยืนยันการลบห้องเรียน</DialogTitle>
            <DialogDescription>
              คุณต้องการลบห้องเรียน{" "}
              <span className="font-semibold text-foreground">
                {classroomName}
              </span>{" "}
              อย่างถาวรใช่หรือไม่?
            </DialogDescription>
          </DialogHeader>

          {requiresNameConfirm ? (
            <div className="space-y-3">
              <Alert variant="destructive">
                <p className="text-xs">
                  ห้องเรียนนี้มีนักเรียน {studentCount} คน และแบบทดสอบ{" "}
                  {assessmentCount} ชุด การลบห้องเรียนจะลบข้อมูลแบบทดสอบ คะแนน
                  และรูปภาพคำตอบใน Google Drive ของห้องนี้ทั้งหมด
                </p>
              </Alert>

              <div className="space-y-1.5">
                <Label htmlFor={`confirm-classroom-${classroomId}`} className="text-xs">
                  พิมพ์ชื่อห้องเรียน{" "}
                  <span className="font-semibold text-foreground">
                    {classroomName}
                  </span>{" "}
                  เพื่อยืนยันการลบ
                </Label>
                <Input
                  id={`confirm-classroom-${classroomId}`}
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={classroomName}
                />
              </div>
            </div>
          ) : null}

          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleConfirm()}
              disabled={isPending || !isConfirmed}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              ยืนยันลบห้องเรียน
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
