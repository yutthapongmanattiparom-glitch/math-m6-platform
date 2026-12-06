"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { deleteQuestionAction } from "@/app/actions/question";
import { Button } from "@/components/ui/button";

export function DeleteQuestionButton({ questionId }: { questionId: string }) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleDelete() {
    const confirmed = window.confirm("ต้องการลบโจทย์ข้อนี้ใช่หรือไม่?");
    if (!confirmed) {
      return;
    }

    setIsPending(true);
    const result = await deleteQuestionAction(questionId);
    setIsPending(false);

    if (result.error) {
      window.alert(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={handleDelete}
      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Trash2 className="h-4 w-4" />
      )}
      <span className="sr-only sm:not-sr-only">ลบ</span>
    </Button>
  );
}
