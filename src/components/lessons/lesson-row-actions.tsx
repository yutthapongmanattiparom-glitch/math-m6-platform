"use client";

import { useTransition } from "react";
import { Eye, EyeOff, Loader2, Trash2 } from "lucide-react";
import {
  deleteLessonAction,
  toggleLessonPublishAction,
} from "@/app/actions/lesson";
import { Button } from "@/components/ui/button";

interface LessonRowActionsProps {
  lessonId: string;
  lessonTitle: string;
  isPublished: boolean;
}

export function LessonRowActions({
  lessonId,
  lessonTitle,
  isPublished,
}: LessonRowActionsProps) {
  const [isPending, startTransition] = useTransition();

  function handleTogglePublish() {
    startTransition(async () => {
      await toggleLessonPublishAction(lessonId, !isPublished);
    });
  }

  function handleDelete() {
    const confirmed = window.confirm(
      `ยืนยันการลบบทเรียน "${lessonTitle}" ใช่หรือไม่? การลบไม่สามารถกู้คืนได้`
    );
    if (!confirmed) return;

    startTransition(async () => {
      await deleteLessonAction(lessonId);
    });
  }

  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={handleTogglePublish}
        title={isPublished ? "เปลี่ยนเป็นฉบับร่าง" : "เผยแพร่ให้นักเรียน"}
      >
        {isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : isPublished ? (
          <EyeOff className="h-3.5 w-3.5" />
        ) : (
          <Eye className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">
          {isPublished ? "ซ่อน" : "เผยแพร่"}
        </span>
      </Button>

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={handleDelete}
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        title="ลบบทเรียน"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
