"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { deleteAssessmentAction } from "@/app/actions/assessment";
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

interface DeleteAssessmentButtonProps {
  assessmentId: string;
  assessmentTitle: string;
  submissionCount: number;
}

export function DeleteAssessmentButton({
  assessmentId,
  assessmentTitle,
  submissionCount,
}: DeleteAssessmentButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setError(null);
    setIsPending(true);
    const result = await deleteAssessmentAction(assessmentId);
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
        variant="outline"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => setOpen(true)}
      >
        <Trash2 className="h-4 w-4" />
        ลบ
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ยืนยันการลบชุดแบบทดสอบ</DialogTitle>
            <DialogDescription>
              คุณต้องการลบชุดแบบทดสอบ{" "}
              <span className="font-semibold text-foreground">
                {assessmentTitle}
              </span>{" "}
              ใช่หรือไม่?
            </DialogDescription>
          </DialogHeader>

          {submissionCount > 0 ? (
            <Alert variant="destructive">
              <p className="text-xs">
                คำเตือน: มีนักเรียนส่งคำตอบในชุดแบบทดสอบนี้แล้ว {submissionCount} คน
                การลบจะทำให้คะแนนและรูปถ่ายวิธีทำของนักเรียนในชุดนี้ถูกลบถาวร
              </p>
            </Alert>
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
              disabled={isPending}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              ยืนยันลบชุดแบบทดสอบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
