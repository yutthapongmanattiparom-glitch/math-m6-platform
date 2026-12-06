"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserMinus } from "lucide-react";
import { removeStudentFromClassroomAction } from "@/app/actions/user-management";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface RemoveStudentButtonProps {
  classroomId: string;
  studentId: string;
  studentName: string;
}

export function RemoveStudentButton({
  classroomId,
  studentId,
  studentName,
}: RemoveStudentButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setError(null);
    setIsPending(true);
    const result = await removeStudentFromClassroomAction({
      classroomId,
      studentId,
    });
    setIsPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => setOpen(true)}
      >
        <UserMinus className="h-4 w-4" />
        นำออกจากห้อง
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>นำนักเรียนออกจากห้องเรียน</DialogTitle>
            <DialogDescription>
              ต้องการนำ{" "}
              <span className="font-semibold text-foreground">{studentName}</span>{" "}
              ออกจากห้องเรียนนี้ใช่หรือไม่? (บัญชีผู้ใช้ของนักเรียนจะยังคงอยู่ในระบบ)
            </DialogDescription>
          </DialogHeader>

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
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserMinus className="h-4 w-4" />
              )}
              ยืนยันนำออกจากห้อง
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
