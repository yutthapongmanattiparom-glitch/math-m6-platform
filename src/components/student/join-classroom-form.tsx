"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import {
  joinClassroomAction,
  type JoinClassroomActionState,
} from "@/app/actions/classroom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: JoinClassroomActionState = {};

export function JoinClassroomForm() {
  const [code, setCode] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(
    joinClassroomAction,
    initialState
  );

  useEffect(() => {
    if (state.success) {
      setCode("");
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <KeyRound className="h-5 w-5 text-primary" />
          เข้าร่วมห้องเรียนด้วยรหัส 6 หลัก
        </CardTitle>
        <CardDescription>
          กรอกรหัสห้องเรียนที่ได้รับจากครูผู้สอนเพื่อเข้าสู่รายวิชา
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form ref={formRef} action={formAction} className="space-y-4">
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.error}</span>
            </Alert>
          )}

          {state.success && (
            <Alert variant="success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.success}</span>
            </Alert>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="joinCode">รหัสห้องเรียน</Label>
              <Input
                id="joinCode"
                name="joinCode"
                type="text"
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))
                }
                placeholder="เช่น AB12CD"
                maxLength={6}
                className="font-mono text-base tracking-widest uppercase"
                required
                disabled={isPending}
              />
            </div>
            <Button type="submit" disabled={isPending || code.length !== 6}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังเข้าร่วม...</span>
                </>
              ) : (
                <span>เข้าร่วมห้องเรียน</span>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
