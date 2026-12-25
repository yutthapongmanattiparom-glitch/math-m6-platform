"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Loader2,
  Lock,
  Save,
  UserPen,
} from "lucide-react";
import { updateStudentOwnProfile } from "@/app/actions/gamification";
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
import type { UserRole } from "@/types/database";

export interface EditableStudentProfile {
  fullName: string;
  email: string;
  role: UserRole;
  studentNo: string | null;
  seatNo: number | null;
}

interface EditStudentProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: EditableStudentProfile;
  onProfileUpdated: (next: {
    fullName: string;
    studentNo: string | null;
    seatNo: number | null;
  }) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  student: "นักเรียน",
  teacher: "ครูผู้สอน",
  admin: "ผู้ดูแลระบบ",
};

export function EditStudentProfileDialog({
  open,
  onOpenChange,
  student,
  onProfileUpdated,
}: EditStudentProfileDialogProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(student.fullName);
  const [studentNo, setStudentNo] = useState(student.studentNo ?? "");
  const [seatNo, setSeatNo] = useState(
    student.seatNo !== null ? String(student.seatNo) : ""
  );
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFullName(student.fullName);
    setStudentNo(student.studentNo ?? "");
    setSeatNo(student.seatNo !== null ? String(student.seatNo) : "");
    setError(null);
  }, [open, student.fullName, student.studentNo, student.seatNo]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSaving(true);

    const result = await updateStudentOwnProfile({
      fullName,
      studentNo,
      seatNo: seatNo.trim() ? Number(seatNo) : null,
    });

    setIsSaving(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.profile) {
      onProfileUpdated(result.profile);
    }

    onOpenChange(false);
    toast.success(result.success ?? "บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว");
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (isSaving) return;
        onOpenChange(next);
      }}
    >
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-lg">
          <UserPen className="h-5 w-5 text-[#1E40AF]" />
          แก้ไขข้อมูลส่วนตัว
        </DialogTitle>
        <DialogDescription>
          ตรวจสอบและปรับปรุงชื่อ–นามสกุล รหัสนักเรียน และเลขที่ในห้องให้ถูกต้องสำหรับใบเช็กชื่อและรายงานคะแนน
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {!student.studentNo ? (
          <Alert className="border-amber-300 bg-amber-50 text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span className="text-xs leading-relaxed">
              บัญชีของคุณยังไม่ได้ระบุ <strong>รหัสนักเรียน</strong>{" "}
              กรุณากรอกเลขประจำตัวนักเรียนให้ครบถ้วนเพื่อความถูกต้องในการบันทึกคะแนน ปพ.5
            </span>
          </Alert>
        ) : null}

        {error ? (
          <Alert variant="destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </Alert>
        ) : null}

        {/* Read-only Account Fields */}
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label
              htmlFor="readonly-email"
              className="flex items-center gap-1 text-xs text-muted-foreground"
            >
              <Lock className="h-3 w-3" />
              อีเมล (ไม่สามารถแก้ไขได้)
            </Label>
            <Input
              id="readonly-email"
              type="email"
              value={student.email}
              disabled
              readOnly
              className="bg-slate-100 text-xs text-muted-foreground"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="readonly-role"
              className="flex items-center gap-1 text-xs text-muted-foreground"
            >
              <Lock className="h-3 w-3" />
              บทบาท
            </Label>
            <Input
              id="readonly-role"
              type="text"
              value={ROLE_LABELS[student.role] ?? student.role}
              disabled
              readOnly
              className="bg-slate-100 text-xs text-muted-foreground"
            />
          </div>
        </div>

        {/* Editable Fields */}
        <div className="space-y-2">
          <Label htmlFor="edit-student-fullname">ชื่อ–นามสกุล</Label>
          <Input
            id="edit-student-fullname"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="เช่น นายสมชาย ใจดี"
            minLength={2}
            maxLength={120}
            required
            disabled={isSaving}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="edit-student-no">รหัสนักเรียน</Label>
            <Input
              id="edit-student-no"
              type="text"
              value={studentNo}
              onChange={(e) => setStudentNo(e.target.value)}
              placeholder="เช่น 65001"
              maxLength={20}
              disabled={isSaving}
              className="font-mono"
            />
            <p className="text-[11px] text-muted-foreground">
              กรอกเฉพาะตัวเลขหรือเครื่องหมายขีด (-) อย่างน้อย 3 ตัว
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-student-seat">เลขที่ในห้อง</Label>
            <Input
              id="edit-student-seat"
              type="number"
              value={seatNo}
              onChange={(e) => setSeatNo(e.target.value)}
              placeholder="เช่น 12"
              min={1}
              max={60}
              disabled={isSaving}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            ยกเลิก
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            className="bg-[#1E40AF] hover:bg-[#1D4ED8]"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>กำลังบันทึก...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>บันทึกข้อมูล</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
