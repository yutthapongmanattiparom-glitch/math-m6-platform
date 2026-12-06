"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus } from "lucide-react";
import {
  createClassroomAction,
  type CreateClassroomActionState,
} from "@/app/actions/classroom";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

const initialState: CreateClassroomActionState = {};

export function CreateClassroomDialog() {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(
    createClassroomAction,
    initialState
  );

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  const currentBuddhistYear = new Date().getFullYear() + 543;

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        <span>สร้างห้องเรียนใหม่</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogHeader>
          <DialogTitle>สร้างห้องเรียนใหม่</DialogTitle>
          <DialogDescription>
            ระบบจะสุ่มรหัสเข้าร่วม 6 หลักให้อัตโนมัติหลังบันทึก
          </DialogDescription>
        </DialogHeader>

        <form ref={formRef} action={formAction} className="mt-4 space-y-4">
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

          <div className="space-y-2">
            <Label htmlFor="name">ชื่อห้องเรียน / กลุ่มเรียน</Label>
            <Input
              id="name"
              name="name"
              type="text"
              placeholder="เช่น ม.6/1 วิทย์-คณิต"
              required
              disabled={isPending}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="academicYear">ปีการศึกษา (พ.ศ.)</Label>
              <Input
                id="academicYear"
                name="academicYear"
                type="number"
                defaultValue={currentBuddhistYear}
                min={2560}
                max={2600}
                required
                disabled={isPending}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="semester">ภาคเรียน</Label>
              <Select
                id="semester"
                name="semester"
                defaultValue="1"
                disabled={isPending}
              >
                <option value="1">ภาคเรียนที่ 1</option>
                <option value="2">ภาคเรียนที่ 2</option>
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              ปิด
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังสร้าง...</span>
                </>
              ) : (
                <span>สร้างห้องเรียน</span>
              )}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
