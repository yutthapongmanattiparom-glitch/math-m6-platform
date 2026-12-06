"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";
import { startAssessmentAction } from "@/app/actions/assessment";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function StartAssessmentButton({
  assessmentId,
}: {
  assessmentId: string;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStart() {
    setError(null);
    setIsPending(true);
    const result = await startAssessmentAction(assessmentId);
    setIsPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="space-y-3">
      {error ? (
        <Alert variant="destructive">
          <p>{error}</p>
        </Alert>
      ) : null}

      <Button size="lg" onClick={handleStart} disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            กำลังเตรียมชุดข้อสอบ...
          </>
        ) : (
          <>
            <Play className="h-4 w-4" />
            เริ่มทำแบบทดสอบ
          </>
        )}
      </Button>
    </div>
  );
}
