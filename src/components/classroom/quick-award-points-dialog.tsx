"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Coins, Loader2, Sparkles } from "lucide-react";
import { awardStudentPointsAction } from "@/app/actions/gamification";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toaster";

interface QuickAwardPointsDialogProps {
  classroomId: string;
  studentId: string;
  studentName: string;
  currentBalance: number;
}

const PRESET_AMOUNTS = [5, 10, 20, 50];
const PRESET_REASONS = [
  "ตอบคำถามหน้าชั้นเรียน",
  "ช่วยเพื่อนอธิบายโจทย์",
  "ส่งงานครบตรงเวลา",
  "ตั้งใจเรียนดีเยี่ยม",
];

export function QuickAwardPointsDialog({
  classroomId,
  studentId,
  studentName,
  currentBalance,
}: QuickAwardPointsDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("10");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function openDialog() {
    setAmount("10");
    setReason("");
    setError(null);
    setOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSaving(true);

    const result = await awardStudentPointsAction({
      classroomId,
      studentId,
      amount: Number(amount),
      reason,
    });

    setIsSaving(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setOpen(false);
    toast.success(
      result.success ?? `มอบแต้มพิเศษให้ ${studentName} เรียบร้อยแล้ว`
    );
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={openDialog}
        className="border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100"
        title={`แจกแต้มพิเศษให้ ${studentName}`}
      >
        <Coins className="h-3.5 w-3.5 text-amber-600" />
        <span>แจกแต้ม</span>
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (isSaving) return;
          setOpen(next);
          if (!next) setError(null);
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-600" />
            แจกแต้มพิเศษด่วน (Quick Award)
          </DialogTitle>
          <DialogDescription>
            มอบแต้มพิเศษให้{" "}
            <span className="font-semibold text-foreground">{studentName}</span>{" "}
            (ยอดปัจจุบัน {currentBalance.toLocaleString("th-TH")} แต้ม — ไม่กระทบคะแนนจริง)
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor={`award-amount-${studentId}`}>จำนวนแต้มพิเศษ</Label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_AMOUNTS.map((val) => (
                <Button
                  key={val}
                  type="button"
                  size="sm"
                  variant={amount === String(val) ? "default" : "outline"}
                  onClick={() => setAmount(String(val))}
                  disabled={isSaving}
                >
                  +{val}
                </Button>
              ))}
            </div>
            <Input
              id={`award-amount-${studentId}`}
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min={-500}
              max={500}
              required
              disabled={isSaving}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={`award-reason-${studentId}`}>เหตุผล</Label>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  disabled={isSaving}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 transition hover:border-[#1E40AF] hover:bg-blue-50 hover:text-[#1E40AF]"
                >
                  {preset}
                </button>
              ))}
            </div>
            <Input
              id={`award-reason-${studentId}`}
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="เช่น ตอบคำถามหน้าชั้นเรียนได้ดีมาก"
              maxLength={200}
              required
              disabled={isSaving}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSaving}
            >
              ยกเลิก
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังบันทึก...</span>
                </>
              ) : (
                <>
                  <Coins className="h-4 w-4" />
                  <span>ยืนยันแจกแต้ม</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </>
  );
}
