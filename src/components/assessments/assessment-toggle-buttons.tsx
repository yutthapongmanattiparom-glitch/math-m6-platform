"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Globe, Lock } from "lucide-react";
import {
  toggleAssessmentPublishedAction,
  toggleAssessmentResultsAction,
} from "@/app/actions/assessment";
import { Button } from "@/components/ui/button";

export function TogglePublishedButton({
  assessmentId,
  isPublished,
}: {
  assessmentId: string;
  isPublished: boolean;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleToggle() {
    setIsPending(true);
    const res = await toggleAssessmentPublishedAction(assessmentId, !isPublished);
    setIsPending(false);
    if (res.error) {
      window.alert(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <Button
      type="button"
      variant={isPublished ? "outline" : "default"}
      size="sm"
      disabled={isPending}
      onClick={handleToggle}
    >
      {isPublished ? (
        <>
          <Lock className="h-3.5 w-3.5" />
          ปิดรับคำตอบ
        </>
      ) : (
        <>
          <Globe className="h-3.5 w-3.5" />
          เปิดรับคำตอบ
        </>
      )}
    </Button>
  );
}

export function ToggleResultsButton({
  assessmentId,
  resultsReleased,
}: {
  assessmentId: string;
  resultsReleased: boolean;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleToggle() {
    setIsPending(true);
    const res = await toggleAssessmentResultsAction(
      assessmentId,
      !resultsReleased
    );
    setIsPending(false);
    if (res.error) {
      window.alert(res.error);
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
      onClick={handleToggle}
    >
      {resultsReleased ? (
        <>
          <EyeOff className="h-3.5 w-3.5" />
          ซ่อนเฉลย/คะแนน
        </>
      ) : (
        <>
          <Eye className="h-3.5 w-3.5" />
          เปิดเฉลยและคะแนน
        </>
      )}
    </Button>
  );
}
