"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FolderPlus, Loader2 } from "lucide-react";
import {
  createTopicAction,
  type TopicActionState,
} from "@/app/actions/lesson";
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

const initialState: TopicActionState = {};

export function CreateTopicDialog() {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(
    createTopicAction,
    initialState
  );

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <FolderPlus className="h-4 w-4" />
        <span>เพิ่มบทเรียน (Topic)</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogHeader>
          <DialogTitle>เพิ่มหัวข้อบทเรียน ม.6</DialogTitle>
          <DialogDescription>
            สร้างหมวดบทเรียนใหม่แยกตามสายวิชาพื้นฐานหรือเพิ่มเติม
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="track">สายวิชา</Label>
              <Select
                id="track"
                name="track"
                defaultValue="additional"
                disabled={isPending}
              >
                <option value="core">คณิตศาสตร์พื้นฐาน</option>
                <option value="additional">คณิตศาสตร์เพิ่มเติม</option>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="chapterOrder">ลำดับบทที่</Label>
              <Input
                id="chapterOrder"
                name="chapterOrder"
                type="number"
                defaultValue={1}
                min={1}
                max={50}
                required
                disabled={isPending}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="topicTitle">ชื่อบทเรียน</Label>
            <Input
              id="topicTitle"
              name="title"
              type="text"
              placeholder="เช่น แคลคูลัสเบื้องต้น"
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ipstCode">รหัสตัวชี้วัด / ผลการเรียนรู้ สสวท. (ถ้ามี)</Label>
            <Input
              id="ipstCode"
              name="ipstCode"
              type="text"
              placeholder="เช่น ค 3.1 ม.6/1"
              disabled={isPending}
            />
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
                  <span>กำลังบันทึก...</span>
                </>
              ) : (
                <span>บันทึกบทเรียน</span>
              )}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
