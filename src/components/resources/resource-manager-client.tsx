"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Info,
  Link2,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Unlock,
  Upload,
  Users,
} from "lucide-react";
import {
  createLearningResourceAction,
  deleteLearningResourceAction,
  toggleResourcePublishedAction,
  toggleResourceSolutionVisibleAction,
  updateLearningResourceAction,
  type LearningResourceInput,
} from "@/app/actions/learning-resource";
import {
  ResourcePreviewModal,
  type ResourcePreviewTarget,
} from "@/components/resources/resource-preview-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  EnrichmentExamDoodle,
  StudyBooksDoodle,
} from "@/components/ui/math-illustrations";
import type {
  LearningResourceCategory,
  MathTrack,
  ResourceFileSourceType,
  ResourceVisibilityScope,
} from "@/types/database";

export interface TeacherResourceItem {
  id: string;
  category: LearningResourceCategory;
  title: string;
  description: string | null;
  topicId: string | null;
  topicName: string | null;
  sourceTag: string | null;
  fileSourceType: ResourceFileSourceType;
  fileUrl: string | null;
  driveFileId: string | null;
  fileName: string | null;
  fileMimeType: string | null;
  fileSizeBytes: number | null;
  hasSolution: boolean;
  showSolution: boolean;
  solutionSourceType: ResourceFileSourceType | null;
  solutionUrl: string | null;
  solutionDriveFileId: string | null;
  solutionFileName: string | null;
  solutionMimeType: string | null;
  visibilityScope: ResourceVisibilityScope;
  classroomIds: string[];
  classroomNames: string[];
  isPublished: boolean;
  createdAt: string;
}

interface ResourceManagerClientProps {
  category: LearningResourceCategory;
  isAdmin: boolean;
  resources: TeacherResourceItem[];
  topics: Array<{ id: string; name: string; track: MathTrack }>;
  classrooms: Array<{ id: string; name: string; academicYear: number }>;
}

interface FormState {
  title: string;
  description: string;
  topicId: string;
  sourceTag: string;
  fileSourceType: ResourceFileSourceType;
  fileUrl: string;
  driveFileId: string;
  fileName: string;
  fileMimeType: string;
  fileSizeBytes: number | null;
  hasSolution: boolean;
  showSolution: boolean;
  solutionSourceType: ResourceFileSourceType;
  solutionUrl: string;
  solutionDriveFileId: string;
  solutionFileName: string;
  solutionMimeType: string;
  visibilityScope: ResourceVisibilityScope;
  classroomIds: string[];
  isPublished: boolean;
}

const EMPTY_FORM: FormState = {
  title: "",
  description: "",
  topicId: "",
  sourceTag: "",
  fileSourceType: "link",
  fileUrl: "",
  driveFileId: "",
  fileName: "",
  fileMimeType: "",
  fileSizeBytes: null,
  hasSolution: false,
  showSolution: false,
  solutionSourceType: "link",
  solutionUrl: "",
  solutionDriveFileId: "",
  solutionFileName: "",
  solutionMimeType: "",
  visibilityScope: "all_school",
  classroomIds: [],
  isPublished: true,
};

function formatFileSize(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatThaiDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export function ResourceManagerClient({
  category,
  isAdmin,
  resources,
  topics,
  classrooms,
}: ResourceManagerClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isExam = category === "enrichment_exam";
  const pageTitle = isExam ? "ข้อสอบเพิ่มประสบการณ์" : "เอกสารประกอบการเรียน";
  const pageSubtitle = isExam
    ? "รวบรวมคลังข้อสอบแข่งขัน A-Level, สอวน. และข้อสอบเสริมทักษะพร้อมระบบเปิด-ปิดเฉลย"
    : "รวบรวมชีทสรุป สไลด์ประกอบการสอน และแบบฝึกหัดคณิตศาสตร์ ม.6";
  const addButtonLabel = isExam
    ? "เพิ่มข้อสอบเพิ่มประสบการณ์"
    : "เพิ่มเอกสารใหม่";

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("all");
  const [selectedClassroomFilter, setSelectedClassroomFilter] =
    useState<string>("all");

  // Preview modal
  const [previewTarget, setPreviewTarget] =
    useState<ResourcePreviewTarget | null>(null);

  // Create / Edit dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [uploadingKind, setUploadingKind] = useState<"main" | "solution" | null>(
    null
  );

  // Delete confirm dialog
  const [deleteTarget, setDeleteTarget] = useState<TeacherResourceItem | null>(
    null
  );

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resources.filter((item) => {
      if (selectedTopicId !== "all") {
        if (selectedTopicId === "none" && item.topicId !== null) return false;
        if (selectedTopicId !== "none" && item.topicId !== selectedTopicId) {
          return false;
        }
      }

      if (selectedClassroomFilter !== "all") {
        if (selectedClassroomFilter === "all_school") {
          if (item.visibilityScope !== "all_school") return false;
        } else {
          const matchesClassroom =
            item.visibilityScope === "all_school" ||
            item.classroomIds.includes(selectedClassroomFilter);
          if (!matchesClassroom) return false;
        }
      }

      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q) ||
        (item.sourceTag ?? "").toLowerCase().includes(q) ||
        (item.topicName ?? "").toLowerCase().includes(q)
      );
    });
  }, [resources, searchQuery, selectedTopicId, selectedClassroomFilter]);

  function openCreateDialog() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      hasSolution: isExam,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function openEditDialog(item: TeacherResourceItem) {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description ?? "",
      topicId: item.topicId ?? "",
      sourceTag: item.sourceTag ?? "",
      fileSourceType: item.fileSourceType,
      fileUrl: item.fileUrl ?? "",
      driveFileId: item.driveFileId ?? "",
      fileName: item.fileName ?? "",
      fileMimeType: item.fileMimeType ?? "",
      fileSizeBytes: item.fileSizeBytes,
      hasSolution: item.hasSolution,
      showSolution: item.showSolution,
      solutionSourceType: item.solutionSourceType ?? "link",
      solutionUrl: item.solutionUrl ?? "",
      solutionDriveFileId: item.solutionDriveFileId ?? "",
      solutionFileName: item.solutionFileName ?? "",
      solutionMimeType: item.solutionMimeType ?? "",
      visibilityScope: item.visibilityScope,
      classroomIds: item.classroomIds,
      isPublished: item.isPublished,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleFileUpload(
    kind: "main" | "solution",
    file: File | null
  ) {
    if (!file) return;
    setFormError(null);

    const maxBytes = 4 * 1024 * 1024;
    if (file.size > maxBytes) {
      setFormError(
        "ขนาดไฟล์เกิน 4 MB กรุณาอัปโหลดไฟล์ขึ้น Google Drive แล้วคัดลอกลิงก์มาวางในแท็บ \"วางลิงก์\" แทน"
      );
      return;
    }

    setUploadingKind(kind);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", category);

      const res = await fetch("/api/resources/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json()) as {
        error?: string;
        source?: string;
        bridgeError?: string;
        sentMimeType?: string;
        driveFileId?: string;
        fileId?: string;
        fileName?: string;
        mimeType?: string;
        sizeBytes?: number;
      };

      const uploadedId = payload.driveFileId ?? payload.fileId;
      if (!res.ok || !uploadedId) {
        setFormError(payload.error ?? "อัปโหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่");
        return;
      }

      if (kind === "main") {
        setForm((prev) => ({
          ...prev,
          fileSourceType: "drive_upload",
          driveFileId: uploadedId,
          fileName: payload.fileName ?? file.name,
          fileMimeType: payload.mimeType ?? file.type,
          fileSizeBytes: payload.sizeBytes ?? file.size,
        }));
      } else {
        setForm((prev) => ({
          ...prev,
          solutionSourceType: "drive_upload",
          solutionDriveFileId: uploadedId,
          solutionFileName: payload.fileName ?? file.name,
          solutionMimeType: payload.mimeType ?? file.type,
        }));
      }
    } catch {
      setFormError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์อัปโหลดได้ กรุณาลองใหม่");
    } finally {
      setUploadingKind(null);
    }
  }

  function handleSaveSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const payload: LearningResourceInput = {
      category,
      title: form.title,
      description: form.description,
      topicId: form.topicId || null,
      sourceTag: form.sourceTag,
      fileSourceType: form.fileSourceType,
      fileUrl: form.fileSourceType === "link" ? form.fileUrl : null,
      driveFileId:
        form.fileSourceType === "drive_upload" ? form.driveFileId : null,
      fileName: form.fileName || null,
      fileMimeType: form.fileMimeType || null,
      fileSizeBytes: form.fileSizeBytes,
      hasSolution: form.hasSolution,
      showSolution: form.hasSolution ? form.showSolution : false,
      solutionSourceType: form.hasSolution ? form.solutionSourceType : null,
      solutionUrl:
        form.hasSolution && form.solutionSourceType === "link"
          ? form.solutionUrl
          : null,
      solutionDriveFileId:
        form.hasSolution && form.solutionSourceType === "drive_upload"
          ? form.solutionDriveFileId
          : null,
      solutionFileName: form.hasSolution ? form.solutionFileName || null : null,
      solutionMimeType: form.hasSolution ? form.solutionMimeType || null : null,
      visibilityScope: form.visibilityScope,
      classroomIds:
        form.visibilityScope === "selected_classrooms" ? form.classroomIds : [],
      isPublished: form.isPublished,
    };

    startTransition(async () => {
      const result = editingId
        ? await updateLearningResourceAction(editingId, payload)
        : await createLearningResourceAction(payload);

      if (result.error) {
        setFormError(result.error);
        return;
      }

      setDialogOpen(false);
      setFeedback({
        type: "success",
        text: result.success ?? "บันทึกเอกสารเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleTogglePublished(item: TeacherResourceItem) {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleResourcePublishedAction(
        item.id,
        !item.isPublished
      );
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFeedback({
        type: "success",
        text: res.success ?? "อัปเดตสถานะการเผยแพร่แล้ว",
      });
      router.refresh();
    });
  }

  function handleToggleSolution(item: TeacherResourceItem) {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleResourceSolutionVisibleAction(
        item.id,
        !item.showSolution
      );
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFeedback({
        type: "success",
        text: res.success ?? "อัปเดตสถานะการเปิดเฉลยแล้ว",
      });
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteLearningResourceAction(targetId);
      setDeleteTarget(null);
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFeedback({ type: "success", text: res.success ?? "ลบเอกสารแล้ว" });
      router.refresh();
    });
  }

  function toggleClassroomCheckbox(classroomId: string) {
    setForm((prev) => ({
      ...prev,
      classroomIds: prev.classroomIds.includes(classroomId)
        ? prev.classroomIds.filter((id) => id !== classroomId)
        : [...prev.classroomIds, classroomId],
    }));
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {isExam ? (
            <EnrichmentExamDoodle className="hidden h-16 w-auto shrink-0 sm:block" />
          ) : (
            <StudyBooksDoodle className="hidden h-16 w-auto shrink-0 sm:block" />
          )}
          <div>
            <div className="flex items-center gap-2">
              {isExam ? (
                <Award className="h-5 w-5 text-primary" />
              ) : (
                <FileText className="h-5 w-5 text-primary" />
              )}
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {pageTitle}
              </h1>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{pageSubtitle}</p>
          </div>
        </div>

        {isAdmin ? (
          <Button type="button" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            {addButtonLabel}
          </Button>
        ) : null}
      </div>

      {/* Read-only notice for non-admin teachers */}
      {!isAdmin ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>
            เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถเพิ่มหรือแก้ไขคลังเอกสารได้
            คุณครูสามารถเปิดอ่าน ดาวน์โหลด และเปิดดูเฉลยเพื่อใช้ประกอบการสอนได้ตามปกติ
          </p>
        </div>
      ) : null}

      {/* Feedback Banner */}
      {feedback ? (
        <div
          className={
            feedback.type === "success"
              ? "flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          }
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อเอกสาร คำอธิบาย หรือแท็ก..."
              className="pl-9"
            />
          </div>

          <select
            value={selectedTopicId}
            onChange={(e) => setSelectedTopicId(e.target.value)}
            aria-label="กรองตามบทเรียน"
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">ทุกบทเรียน</option>
            <option value="none">เอกสารทั่วไป (ไม่ระบุบท)</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.track === "core" ? "[พื้นฐาน]" : "[เพิ่มเติม]"}{" "}
                {topic.name}
              </option>
            ))}
          </select>

          <select
            value={selectedClassroomFilter}
            onChange={(e) => setSelectedClassroomFilter(e.target.value)}
            aria-label="กรองตามห้องเรียน"
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">ทุกสิทธิ์การมองเห็น</option>
            <option value="all_school">ทั้งโรงเรียน</option>
            {classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.academicYear})
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Resource List */}
      {filteredResources.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="flex flex-col items-center gap-3 pt-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              {isExam ? (
                <Award className="h-6 w-6" />
              ) : (
                <FileText className="h-6 w-6" />
              )}
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">
                {resources.length === 0
                  ? `ยังไม่มี${pageTitle}ในคลัง`
                  : "ไม่พบเอกสารที่ตรงกับเงื่อนไขการค้นหา"}
              </p>
              <p className="text-sm text-muted-foreground">
                {isAdmin
                  ? `กดปุ่ม "${addButtonLabel}" ด้านบนเพื่อเริ่มเพิ่มเอกสารเข้าคลัง`
                  : "เมื่อผู้ดูแลระบบเพิ่มเอกสารแล้ว รายการจะแสดงที่นี่โดยอัตโนมัติ"}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredResources.map((item) => {
            const sizeLabel = formatFileSize(item.fileSizeBytes);
            return (
              <Card
                key={item.id}
                className="flex flex-col justify-between transition-colors hover:border-primary/40"
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.topicName ? (
                      <Badge variant="secondary">{item.topicName}</Badge>
                    ) : null}
                    {item.sourceTag ? (
                      <Badge variant="outline">{item.sourceTag}</Badge>
                    ) : null}
                    {item.visibilityScope === "all_school" ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-sky-200 bg-sky-50/70 text-sky-800"
                      >
                        <Globe className="h-3 w-3" />
                        ทั้งโรงเรียน
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="gap-1 border-amber-200 bg-amber-50/70 text-amber-800"
                        title={item.classroomNames.join(", ")}
                      >
                        <Users className="h-3 w-3" />
                        เฉพาะ {item.classroomIds.length} ห้อง
                      </Badge>
                    )}

                    {isAdmin ? (
                      <Badge
                        variant={item.isPublished ? "default" : "secondary"}
                        className={
                          item.isPublished
                            ? "bg-emerald-600 text-white hover:bg-emerald-600"
                            : "text-muted-foreground"
                        }
                      >
                        {item.isPublished ? "เผยแพร่แล้ว" : "ซ่อนจากนักเรียน"}
                      </Badge>
                    ) : null}

                    {item.hasSolution ? (
                      <Badge
                        variant="outline"
                        className={
                          item.showSolution
                            ? "gap-1 border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "gap-1 border-slate-200 bg-slate-100 text-slate-600"
                        }
                      >
                        {item.showSolution ? (
                          <Unlock className="h-3 w-3" />
                        ) : (
                          <Lock className="h-3 w-3" />
                        )}
                        {item.showSolution ? "เปิดเฉลยแล้ว" : "ซ่อนเฉลยอยู่"}
                      </Badge>
                    ) : null}
                  </div>

                  <CardTitle className="mt-2.5 text-[17px] leading-snug">
                    {item.title}
                  </CardTitle>
                  {item.description ? (
                    <CardDescription className="line-clamp-2 text-sm leading-relaxed">
                      {item.description}
                    </CardDescription>
                  ) : null}
                </CardHeader>

                <CardContent className="space-y-3 pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      {item.fileSourceType === "drive_upload" ? (
                        <Upload className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5 text-primary" />
                      )}
                      {item.fileSourceType === "drive_upload"
                        ? `${item.fileName ?? "ไฟล์ที่อัปโหลด"}${sizeLabel ? ` (${sizeLabel})` : ""}`
                        : "ลิงก์เอกสารภายนอก"}
                    </span>
                    <span>อัปเดต {formatThaiDate(item.createdAt)}</span>
                  </div>

                  {/* Primary Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        setPreviewTarget({
                          title: item.title,
                          subtitle: pageTitle,
                          sourceType: item.fileSourceType,
                          url: item.fileUrl,
                          proxyUrl:
                            item.fileSourceType === "drive_upload"
                              ? `/api/resources/${item.id}/file?kind=main`
                              : null,
                          downloadUrl:
                            item.fileSourceType === "drive_upload"
                              ? `/api/resources/${item.id}/file?kind=main&download=1`
                              : null,
                          mimeType: item.fileMimeType,
                          fileName: item.fileName,
                        })
                      }
                    >
                      <Eye className="h-4 w-4" />
                      เปิดอ่านในเว็บ
                    </Button>

                    {item.hasSolution && item.solutionSourceType ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPreviewTarget({
                            title: `เฉลย: ${item.title}`,
                            subtitle: item.showSolution
                              ? "ไฟล์เฉลย (เปิดให้นักเรียนดูแล้ว)"
                              : "ไฟล์เฉลย (เฉพาะครูและผู้ดูแลระบบ — ซ่อนจากนักเรียนอยู่)",
                            sourceType: item.solutionSourceType!,
                            url: item.solutionUrl,
                            proxyUrl:
                              item.solutionSourceType === "drive_upload"
                                ? `/api/resources/${item.id}/file?kind=solution`
                                : null,
                            downloadUrl:
                              item.solutionSourceType === "drive_upload"
                                ? `/api/resources/${item.id}/file?kind=solution&download=1`
                                : null,
                            mimeType: item.solutionMimeType,
                            fileName: item.solutionFileName,
                          })
                        }
                      >
                        <Award className="h-4 w-4 text-primary" />
                        เปิดดูเฉลย
                      </Button>
                    ) : null}
                  </div>

                  {/* Admin Controls */}
                  {isAdmin ? (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
                      {item.hasSolution ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleToggleSolution(item)}
                          className="h-8 px-2.5 text-[13px]"
                        >
                          {item.showSolution ? (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              ซ่อนเฉลย
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3.5 w-3.5" />
                              เปิดเฉลย
                            </>
                          )}
                        </Button>
                      ) : null}

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleTogglePublished(item)}
                        className="h-8 px-2.5 text-xs"
                      >
                        {item.isPublished ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            ซ่อน
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            เผยแพร่
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => openEditDialog(item)}
                        className="h-8 px-2.5 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        แก้ไข
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => setDeleteTarget(item)}
                        className="ml-auto h-8 px-2.5 text-[13px] text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        ลบ
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      <ResourcePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />

      {/* Create / Edit Dialog (Admin Only) */}
      {isAdmin ? (
        <Dialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          maxWidthClassName="max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>
              {editingId ? `แก้ไข${pageTitle}` : addButtonLabel}
            </DialogTitle>
            <DialogDescription>
              รองรับทั้งการวางลิงก์ Google Drive / Canva / PDF และการอัปโหลดไฟล์ตรงขนาดไม่เกิน 4 MB
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSubmit} className="mt-4 space-y-4">
            {formError ? (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">
                ชื่อเอกสาร <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder={
                  isExam
                    ? "เช่น ข้อสอบ A-Level คณิตศาสตร์ประยุกต์ 1 ปี 2567"
                    : "เช่น ชีทสรุปลิมิตและความต่อเนื่องของฟังก์ชัน ม.6"
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">
                คำอธิบายเพิ่มเติม
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="รายละเอียดเนื้อหาหรือคำแนะนำสำหรับนักเรียน (ไม่บังคับ)"
                className="flex min-h-[72px] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  บทเรียนที่เกี่ยวข้อง
                </label>
                <select
                  value={form.topicId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, topicId: e.target.value }))
                  }
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">ไม่ระบุบทเรียน (เอกสารทั่วไป)</option>
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.track === "core" ? "[พื้นฐาน]" : "[เพิ่มเติม]"}{" "}
                      {topic.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  ป้ายกำกับแหล่งที่มา / ชุดข้อสอบ
                </label>
                <Input
                  value={form.sourceTag}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, sourceTag: e.target.value }))
                  }
                  placeholder={
                    isExam
                      ? "เช่น A-Level 67, สอวน., PAT1"
                      : "เช่น ชีทสรุป, แบบฝึกหัด, สไลด์"
                  }
                />
              </div>
            </div>

            {/* Main File Source */}
            <div className="space-y-3 rounded-xl border border-border bg-secondary/35 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">
                  ไฟล์เอกสารหลัก <span className="text-rose-500">*</span>
                </span>
                <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, fileSourceType: "link" }))
                    }
                    className={
                      form.fileSourceType === "link"
                        ? "rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground"
                        : "rounded-md px-2.5 py-1 text-muted-foreground hover:text-foreground"
                    }
                  >
                    วางลิงก์
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        fileSourceType: "drive_upload",
                      }))
                    }
                    className={
                      form.fileSourceType === "drive_upload"
                        ? "rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground"
                        : "rounded-md px-2.5 py-1 text-muted-foreground hover:text-foreground"
                    }
                  >
                    อัปโหลดไฟล์ (≤ 4 MB)
                  </button>
                </div>
              </div>

              {form.fileSourceType === "link" ? (
                <div className="space-y-1.5">
                  <Input
                    type="url"
                    value={form.fileUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, fileUrl: e.target.value }))
                    }
                    placeholder="https://drive.google.com/file/d/.../view"
                  />
                  <p className="text-xs text-muted-foreground">
                    รองรับลิงก์ https:// เช่น Google Drive (ตั้งค่าแชร์ทุกคนที่มีลิงก์), Canva หรือลิงก์ PDF โดยตรง
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    disabled={uploadingKind === "main"}
                    onChange={(e) =>
                      handleFileUpload("main", e.target.files?.[0] ?? null)
                    }
                    className="block w-full text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
                  />
                  {uploadingKind === "main" ? (
                    <p className="flex items-center gap-1.5 text-xs text-primary">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      กำลังอัปโหลดไฟล์ขึ้น Google Drive...
                    </p>
                  ) : form.driveFileId ? (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      อัปโหลดสำเร็จ: {form.fileName || form.driveFileId}
                      {formatFileSize(form.fileSizeBytes)
                        ? ` (${formatFileSize(form.fileSizeBytes)})`
                        : ""}
                    </p>
                  ) : null}
                  <p className="text-xs text-amber-700">
                    รองรับไฟล์ PDF, JPG, PNG, WebP ขนาดไม่เกิน 4 MB (หากไฟล์ใหญ่กว่า 4 MB แนะนำให้อัปโหลดขึ้น Google Drive แล้ววางลิงก์แทน)
                  </p>
                </div>
              )}
            </div>

            {/* Solution Section */}
            <div className="space-y-3 rounded-xl border border-border bg-secondary/35 p-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={form.hasSolution}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      hasSolution: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-input text-primary"
                />
                แนบไฟล์เฉลยแยกต่างหาก
              </label>

              {form.hasSolution ? (
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      เลือกวิธีแนบไฟล์เฉลย
                    </span>
                    <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            solutionSourceType: "link",
                          }))
                        }
                        className={
                          form.solutionSourceType === "link"
                            ? "rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground"
                            : "rounded-md px-2.5 py-1 text-muted-foreground hover:text-foreground"
                        }
                      >
                        วางลิงก์เฉลย
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            solutionSourceType: "drive_upload",
                          }))
                        }
                        className={
                          form.solutionSourceType === "drive_upload"
                            ? "rounded-md bg-primary px-2.5 py-1 font-medium text-primary-foreground"
                            : "rounded-md px-2.5 py-1 text-muted-foreground hover:text-foreground"
                        }
                      >
                        อัปโหลดไฟล์เฉลย (≤ 4 MB)
                      </button>
                    </div>
                  </div>

                  {form.solutionSourceType === "link" ? (
                    <Input
                      type="url"
                      value={form.solutionUrl}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          solutionUrl: e.target.value,
                        }))
                      }
                      placeholder="https://drive.google.com/file/d/.../view (ลิงก์เฉลย)"
                    />
                  ) : (
                    <div className="space-y-1.5">
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                        disabled={uploadingKind === "solution"}
                        onChange={(e) =>
                          handleFileUpload(
                            "solution",
                            e.target.files?.[0] ?? null
                          )
                        }
                        className="block w-full text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
                      />
                      {uploadingKind === "solution" ? (
                        <p className="flex items-center gap-1.5 text-xs text-primary">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          กำลังอัปโหลดไฟล์เฉลย...
                        </p>
                      ) : form.solutionDriveFileId ? (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          อัปโหลดไฟล์เฉลยสำเร็จ:{" "}
                          {form.solutionFileName || form.solutionDriveFileId}
                        </p>
                      ) : null}
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                    <input
                      type="checkbox"
                      checked={form.showSolution}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          showSolution: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-input text-primary"
                    />
                    เปิดให้นักเรียนดูเฉลยได้ทันที
                  </label>
                </div>
              ) : null}
            </div>

            {/* Visibility Scope */}
            <div className="space-y-3 rounded-xl border border-border bg-secondary/35 p-4">
              <span className="block text-sm font-semibold text-foreground">
                ขอบเขตการมองเห็น
              </span>
              <div className="flex flex-wrap gap-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="visibilityScope"
                    checked={form.visibilityScope === "all_school"}
                    onChange={() =>
                      setForm((prev) => ({
                        ...prev,
                        visibilityScope: "all_school",
                      }))
                    }
                  />
                  ทั้งโรงเรียน
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="visibilityScope"
                    checked={form.visibilityScope === "selected_classrooms"}
                    onChange={() =>
                      setForm((prev) => ({
                        ...prev,
                        visibilityScope: "selected_classrooms",
                      }))
                    }
                  />
                  เลือกเฉพาะบางห้องเรียน
                </label>
              </div>

              {form.visibilityScope === "selected_classrooms" ? (
                <div className="grid max-h-40 gap-2 overflow-y-auto rounded-lg border border-border bg-background p-3 sm:grid-cols-2">
                  {classrooms.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      ยังไม่มีห้องเรียนในระบบ
                    </p>
                  ) : (
                    classrooms.map((c) => (
                      <label
                        key={c.id}
                        className="flex cursor-pointer items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={form.classroomIds.includes(c.id)}
                          onChange={() => toggleClassroomCheckbox(c.id)}
                          className="h-4 w-4 rounded border-input text-primary"
                        />
                        <span className="truncate">
                          {c.name} ({c.academicYear})
                        </span>
                      </label>
                    ))
                  )}
                </div>
              ) : null}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    isPublished: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-input text-primary"
              />
              เผยแพร่ให้นักเรียนมองเห็นได้ทันที
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isPending || uploadingKind !== null}
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={isPending || uploadingKind !== null}
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    กำลังบันทึก...
                  </>
                ) : editingId ? (
                  "บันทึกการแก้ไข"
                ) : (
                  "บันทึกเข้าคลังเอกสาร"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      ) : null}

      {/* Delete Confirmation Dialog */}
      {isAdmin ? (
        <Dialog
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null);
          }}
        >
          <DialogHeader>
            <DialogTitle>ยืนยันการลบเอกสาร</DialogTitle>
            <DialogDescription>
              คุณต้องการลบเอกสาร{" "}
              <span className="font-semibold text-foreground">
                &ldquo;{deleteTarget?.title}&rdquo;
              </span>{" "}
              ออกจากคลังใช่หรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้
            </DialogDescription>
          </DialogHeader>
          <DialogContent />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isPending}
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isPending}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  กำลังลบ...
                </>
              ) : (
                "ยืนยันการลบ"
              )}
            </Button>
          </DialogFooter>
        </Dialog>
      ) : null}
    </div>
  );
}
