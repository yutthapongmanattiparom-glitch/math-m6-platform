"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, AlertTriangle, Loader2, Pencil, Trash2 } from "lucide-react";
import { deleteTopicAction, updateTopicAction } from "@/app/actions/lesson";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toaster";
import type { MathTrack, TopicRow } from "@/types/database";

interface TopicCardActionsProps {
  topic: Pick<
    TopicRow,
    "id" | "title" | "track" | "chapter_order" | "ipst_code"
  >;
  lessonCount: number;
}

export function TopicCardActions({
  topic,
  lessonCount,
}: TopicCardActionsProps) {
  const router = useRouter();

  // Edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [track, setTrack] = useState<MathTrack>(topic.track);
  const [chapterOrder, setChapterOrder] = useState<string>(
    String(topic.chapter_order)
  );
  const [title, setTitle] = useState<string>(topic.title);
  const [ipstCode, setIpstCode] = useState<string>(topic.ipst_code ?? "");
  const [editError, setEditError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Delete confirm modal state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  function openEditDialog() {
    setTrack(topic.track);
    setChapterOrder(String(topic.chapter_order));
    setTitle(topic.title);
    setIpstCode(topic.ipst_code ?? "");
    setEditError(null);
    setEditOpen(true);
  }

  function openDeleteDialog() {
    setDeleteError(null);
    setDeleteOpen(true);
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEditError(null);
    setIsSaving(true);

    const formData = new FormData();
    formData.set("topicId", topic.id);
    formData.set("track", track);
    formData.set("chapterOrder", chapterOrder);
    formData.set("title", title);
    formData.set("ipstCode", ipstCode);

    const result = await updateTopicAction({}, formData);
    setIsSaving(false);

    if (result.error) {
      setEditError(result.error);
      return;
    }

    setEditOpen(false);
    toast.success(result.success ?? "แก้ไขหัวข้อบทเรียนเรียบร้อยแล้ว");
    router.refresh();
  }

  async function handleConfirmDelete() {
    setDeleteError(null);
    setIsDeleting(true);

    const result = await deleteTopicAction(topic.id);
    setIsDeleting(false);

    if (result.error) {
      setDeleteError(result.error);
      return;
    }

    setDeleteOpen(false);
    toast.success(result.success ?? "ลบหัวข้อบทเรียนเรียบร้อยแล้ว");
    router.refresh();
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={openEditDialog}
          title="แก้ไขหัวข้อบทเรียน"
          aria-label={`แก้ไขหัวข้อบทเรียน ${topic.title}`}
        >
          <Pencil className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">แก้ไข</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={openDeleteDialog}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          title="ลบหัวข้อบทเรียน"
          aria-label={`ลบหัวข้อบทเรียน ${topic.title}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="sr-only">ลบหัวข้อบทเรียน</span>
        </Button>
      </div>

      {/* Edit Topic Modal */}
      <Dialog
        open={editOpen}
        onOpenChange={(next) => {
          if (isSaving) return;
          setEditOpen(next);
          if (!next) setEditError(null);
        }}
      >
        <DialogHeader>
          <DialogTitle>แก้ไขหัวข้อบทเรียน</DialogTitle>
          <DialogDescription>
            ปรับปรุงชื่อบทเรียน ลำดับบท ประเภทวิชา หรือรหัสตัวชี้วัด สสวท.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleEditSubmit} className="mt-4 space-y-4">
          {editError && (
            <Alert variant="destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{editError}</span>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`edit-track-${topic.id}`}>ประเภทวิชา</Label>
              <Select
                id={`edit-track-${topic.id}`}
                value={track}
                onChange={(e) => setTrack(e.target.value as MathTrack)}
                disabled={isSaving}
              >
                <option value="core">คณิตศาสตร์พื้นฐาน</option>
                <option value="additional">คณิตศาสตร์เพิ่มเติม</option>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor={`edit-chapter-${topic.id}`}>ลำดับบทที่</Label>
              <Input
                id={`edit-chapter-${topic.id}`}
                type="number"
                value={chapterOrder}
                onChange={(e) => setChapterOrder(e.target.value)}
                min={1}
                max={50}
                required
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`edit-title-${topic.id}`}>ชื่อบทเรียน</Label>
            <Input
              id={`edit-title-${topic.id}`}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น แคลคูลัสเบื้องต้น"
              required
              disabled={isSaving}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={`edit-ipst-${topic.id}`}>
              รหัสตัวชี้วัด / ผลการเรียนรู้ สสวท. (ถ้ามี)
            </Label>
            <Input
              id={`edit-ipst-${topic.id}`}
              type="text"
              value={ipstCode}
              onChange={(e) => setIpstCode(e.target.value)}
              placeholder="เช่น ค 3.1/6"
              disabled={isSaving}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(false)}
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
                <span>บันทึกการแก้ไข</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Delete Topic Confirm Dialog */}
      <Dialog
        open={deleteOpen}
        onOpenChange={(next) => {
          if (isDeleting) return;
          setDeleteOpen(next);
          if (!next) setDeleteError(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ยืนยันการลบหัวข้อบทเรียน</DialogTitle>
            <DialogDescription>
              คุณต้องการลบ{" "}
              <span className="font-semibold text-foreground">
                บทที่ {topic.chapter_order}: {topic.title}
              </span>{" "}
              ใช่หรือไม่?
            </DialogDescription>
          </DialogHeader>

          {lessonCount > 0 ? (
            <Alert variant="destructive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-semibold">
                  คำเตือน: บทเรียนนี้มีเรื่องย่อยอยู่ทั้งหมด {lessonCount} เรื่อง
                </p>
                <p>
                  หากยืนยันการลบ หัวข้อบทเรียนและเรื่องย่อยทั้งหมดภายในบทนี้จะถูกลบออกอย่างถาวรและไม่สามารถกู้คืนได้
                </p>
              </div>
            </Alert>
          ) : (
            <p className="rounded-lg border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
              การลบหัวข้อบทเรียนไม่สามารถกู้คืนได้ กรุณาตรวจสอบให้แน่ใจก่อนดำเนินการต่อ
            </p>
          )}

          {deleteError && (
            <Alert variant="destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{deleteError}</span>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={isDeleting}
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังลบ...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  <span>ยืนยันการลบ</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
