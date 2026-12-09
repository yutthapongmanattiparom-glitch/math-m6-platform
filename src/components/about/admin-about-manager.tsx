"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  createAboutFaqAction,
  createTeacherProfileAction,
  deleteAboutFaqAction,
  deleteTeacherProfileAction,
  reorderAboutFaqsAction,
  reorderTeacherProfilesAction,
  saveAboutSettingsAction,
  toggleAboutFaqVisibilityAction,
  toggleTeacherProfileVisibilityAction,
  updateAboutFaqAction,
  updateTeacherProfileAction,
} from "@/app/actions/about";
import { MathContent } from "@/components/math/math-content";
import { Button } from "@/components/ui/button";
import {
  getTeacherAvatarSrc,
  getTeacherInitials,
  type AboutFaqRow,
  type AboutPageSettingsRow,
  type AboutTeacherProfileRow,
} from "@/lib/about/about-helpers";
import { cn } from "@/lib/utils";

interface AdminAboutManagerProps {
  initialSettings: AboutPageSettingsRow;
  initialTeachers: AboutTeacherProfileRow[];
  initialFaqs: AboutFaqRow[];
}

type AdminTab = "settings" | "teachers" | "faqs";

interface TeacherFormState {
  id: string | null;
  full_name: string;
  position_title: string;
  education_expertise: string;
  subjects_taught: string;
  office_room: string;
  office_hours: string;
  contact_email: string;
  contact_line: string;
  bio: string;
  avatar_file_id: string;
  avatar_url: string;
  display_order: number;
  is_visible: boolean;
}

interface FaqFormState {
  id: string | null;
  question: string;
  answer: string;
  display_order: number;
  is_visible: boolean;
}

const EMPTY_TEACHER_FORM = (nextOrder: number): TeacherFormState => ({
  id: null,
  full_name: "",
  position_title: "",
  education_expertise: "",
  subjects_taught: "",
  office_room: "",
  office_hours: "",
  contact_email: "",
  contact_line: "",
  bio: "",
  avatar_file_id: "",
  avatar_url: "",
  display_order: nextOrder,
  is_visible: true,
});

const EMPTY_FAQ_FORM = (nextOrder: number): FaqFormState => ({
  id: null,
  question: "",
  answer: "",
  display_order: nextOrder,
  is_visible: true,
});

const INPUT_CLASS =
  "w-full min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20";
const TEXTAREA_CLASS =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20";

export function AdminAboutManager({
  initialSettings,
  initialTeachers,
  initialFaqs,
}: AdminAboutManagerProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("settings");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Tab 1: Settings form
  const [settingsForm, setSettingsForm] = useState({
    department_name: initialSettings.department_name,
    school_name: initialSettings.school_name,
    hero_title: initialSettings.hero_title,
    hero_description: initialSettings.hero_description,
    mission_text: initialSettings.mission_text,
    grading_overview_text: initialSettings.grading_overview_text,
    office_location: initialSettings.office_location ?? "",
    office_hours: initialSettings.office_hours ?? "",
    phone: initialSettings.phone ?? "",
    email: initialSettings.email ?? "",
    website_url: initialSettings.website_url ?? "",
    facebook_url: initialSettings.facebook_url ?? "",
    line_id_or_url: initialSettings.line_id_or_url ?? "",
    google_maps_url: initialSettings.google_maps_url ?? "",
  });

  // Tab 2: Teachers state
  const [teachers, setTeachers] = useState<AboutTeacherProfileRow[]>(initialTeachers);
  const [teacherForm, setTeacherForm] = useState<TeacherFormState | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [localAvatarPreview, setLocalAvatarPreview] = useState<string | null>(
    null
  );

  // Tab 3: FAQs state
  const [faqs, setFaqs] = useState<AboutFaqRow[]>(initialFaqs);
  const [faqForm, setFaqForm] = useState<FaqFormState | null>(null);

  useEffect(() => {
    setTeachers(initialTeachers);
  }, [initialTeachers]);

  useEffect(() => {
    setFaqs(initialFaqs);
  }, [initialFaqs]);

  useEffect(() => {
    return () => {
      if (localAvatarPreview) {
        URL.revokeObjectURL(localAvatarPreview);
      }
    };
  }, [localAvatarPreview]);

  function clearLocalPreview() {
    if (localAvatarPreview) {
      URL.revokeObjectURL(localAvatarPreview);
      setLocalAvatarPreview(null);
    }
  }

  function showMessage(type: "success" | "error", message: string) {
    setFeedback({ type, message });
  }

  function handleSaveSettings(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const result = await saveAboutSettingsAction(settingsForm);
      if (!result.ok) {
        showMessage("error", result.error ?? "บันทึกข้อมูลไม่สำเร็จ");
        return;
      }
      showMessage(
        "success",
        "บันทึกข้อมูลกลุ่มสาระฯ และช่องทางติดต่อเรียบร้อยแล้ว"
      );
      router.refresh();
    });
  }

  async function handleAvatarUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !teacherForm) return;

    if (file.size > 5 * 1024 * 1024) {
      showMessage("error", "ขนาดรูปโปรไฟล์ต้องไม่เกิน 5 MB");
      return;
    }

    setUploadingAvatar(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/admin/about/upload-avatar", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        fileId?: string;
        error?: string;
      };

      if (!response.ok || !payload.fileId) {
        showMessage(
          "error",
          payload.error ?? "ไม่สามารถอัปโหลดรูปโปรไฟล์ครูได้"
        );
        return;
      }

      clearLocalPreview();
      setLocalAvatarPreview(URL.createObjectURL(file));
      setTeacherForm((prev) =>
        prev ? { ...prev, avatar_file_id: payload.fileId ?? "" } : prev
      );
      showMessage(
        "success",
        "อัปโหลดรูปโปรไฟล์ขึ้น Google Drive สำเร็จแล้ว กรุณากดบันทึกข้อมูลครูเพื่อยืนยัน"
      );
    } catch {
      showMessage("error", "เกิดข้อผิดพลาดระหว่างอัปโหลดรูปโปรไฟล์");
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleSaveTeacher(event: React.FormEvent) {
    event.preventDefault();
    if (!teacherForm) return;
    setFeedback(null);

    startTransition(async () => {
      const payload = {
        full_name: teacherForm.full_name,
        position_title: teacherForm.position_title,
        education_expertise: teacherForm.education_expertise,
        subjects_taught: teacherForm.subjects_taught,
        office_room: teacherForm.office_room,
        office_hours: teacherForm.office_hours,
        contact_email: teacherForm.contact_email,
        contact_line: teacherForm.contact_line,
        bio: teacherForm.bio,
        avatar_file_id: teacherForm.avatar_file_id,
        avatar_url: teacherForm.avatar_url,
        display_order: teacherForm.display_order,
        is_visible: teacherForm.is_visible,
      };

      const result = teacherForm.id
        ? await updateTeacherProfileAction(teacherForm.id, payload)
        : await createTeacherProfileAction(payload);

      if (!result.ok) {
        showMessage("error", result.error ?? "บันทึกข้อมูลครูไม่สำเร็จ");
        return;
      }

      clearLocalPreview();
      setTeacherForm(null);
      showMessage(
        "success",
        teacherForm.id
          ? "บันทึกการแก้ไขข้อมูลครูเรียบร้อยแล้ว"
          : "เพิ่มข้อมูลครูผู้สอนเรียบร้อยแล้ว"
      );
      router.refresh();
    });
  }

  function handleDeleteTeacher(teacher: AboutTeacherProfileRow) {
    if (
      !window.confirm(`ยืนยันการลบข้อมูลครู "${teacher.full_name}" ใช่หรือไม่?`)
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteTeacherProfileAction(teacher.id);
      if (!result.ok) {
        showMessage("error", result.error ?? "ลบข้อมูลครูไม่สำเร็จ");
        return;
      }
      showMessage("success", `ลบข้อมูลครู "${teacher.full_name}" เรียบร้อยแล้ว`);
      router.refresh();
    });
  }

  function handleToggleTeacherVisibility(teacher: AboutTeacherProfileRow) {
    setFeedback(null);
    startTransition(async () => {
      const result = await toggleTeacherProfileVisibilityAction(
        teacher.id,
        !teacher.is_visible
      );
      if (!result.ok) {
        showMessage("error", result.error ?? "อัปเดตสถานะไม่สำเร็จ");
        return;
      }
      router.refresh();
    });
  }

  function handleMoveTeacher(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= teachers.length) return;
    const next = [...teachers];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    setTeachers(next);
    setFeedback(null);

    startTransition(async () => {
      const result = await reorderTeacherProfilesAction(next.map((t) => t.id));
      if (!result.ok) {
        showMessage("error", result.error ?? "จัดลำดับครูไม่สำเร็จ");
        router.refresh();
        return;
      }
      router.refresh();
    });
  }

  function handleSaveFaq(event: React.FormEvent) {
    event.preventDefault();
    if (!faqForm) return;
    setFeedback(null);

    startTransition(async () => {
      const payload = {
        question: faqForm.question,
        answer: faqForm.answer,
        display_order: faqForm.display_order,
        is_visible: faqForm.is_visible,
      };

      const result = faqForm.id
        ? await updateAboutFaqAction(faqForm.id, payload)
        : await createAboutFaqAction(payload);

      if (!result.ok) {
        showMessage("error", result.error ?? "บันทึกคำถามไม่สำเร็จ");
        return;
      }

      setFaqForm(null);
      showMessage(
        "success",
        faqForm.id
          ? "บันทึกการแก้ไขคำถามที่พบบ่อยเรียบร้อยแล้ว"
          : "เพิ่มคำถามที่พบบ่อยเรียบร้อยแล้ว"
      );
      router.refresh();
    });
  }

  function handleDeleteFaq(faq: AboutFaqRow) {
    if (!window.confirm(`ยืนยันการลบคำถาม "${faq.question}" ใช่หรือไม่?`)) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteAboutFaqAction(faq.id);
      if (!result.ok) {
        showMessage("error", result.error ?? "ลบคำถามไม่สำเร็จ");
        return;
      }
      showMessage("success", "ลบคำถามที่พบบ่อยเรียบร้อยแล้ว");
      router.refresh();
    });
  }

  function handleToggleFaqVisibility(faq: AboutFaqRow) {
    setFeedback(null);
    startTransition(async () => {
      const result = await toggleAboutFaqVisibilityAction(
        faq.id,
        !faq.is_visible
      );
      if (!result.ok) {
        showMessage("error", result.error ?? "อัปเดตสถานะไม่สำเร็จ");
        return;
      }
      router.refresh();
    });
  }

  function handleMoveFaq(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= faqs.length) return;
    const next = [...faqs];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    setFaqs(next);
    setFeedback(null);

    startTransition(async () => {
      const result = await reorderAboutFaqsAction(next.map((f) => f.id));
      if (!result.ok) {
        showMessage("error", result.error ?? "จัดลำดับคำถามไม่สำเร็จ");
        router.refresh();
        return;
      }
      router.refresh();
    });
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }> = [
    { id: "settings", label: "ข้อมูลกลุ่มสาระฯ และติดต่อ", icon: Building2 },
    { id: "teachers", label: "ทำเนียบครูผู้สอน", icon: Users, count: teachers.length },
    { id: "faqs", label: "คำถามที่พบบ่อย (FAQ)", icon: HelpCircle, count: faqs.length },
  ];

  const activeTeacherAvatarPreview =
    localAvatarPreview ??
    (teacherForm
      ? getTeacherAvatarSrc({
          avatar_file_id: teacherForm.avatar_file_id || null,
          avatar_url: teacherForm.avatar_url || null,
        })
      : null);

  return (
    <div className="min-w-0 space-y-6">
      {/* Tabs Bar */}
      <div className="overflow-x-auto">
        <div className="inline-flex min-w-full gap-2 rounded-2xl border border-border bg-card p-1.5 sm:min-w-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setFeedback(null);
                }}
                className={cn(
                  "inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
                  active
                    ? "bg-[#1E40AF] text-white shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
                {typeof tab.count === "number" ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[13px] tabular-nums",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-secondary text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback banner */}
      {feedback ? (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <span className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : null}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer rounded-md p-1 hover:bg-black/5"
            aria-label="ปิดการแจ้งเตือน"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* TAB 1: Department Settings & Contact */}
      {activeTab === "settings" ? (
        <form
          onSubmit={handleSaveSettings}
          className="min-w-0 space-y-6 rounded-2xl border border-border bg-card p-6 shadow-2xs"
        >
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-foreground">
              ข้อมูลแนะนำกลุ่มสาระฯ และเกณฑ์การวัดผล
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  ชื่อกลุ่มสาระการเรียนรู้ *
                </span>
                <input
                  type="text"
                  required
                  value={settingsForm.department_name}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      department_name: e.target.value,
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  ชื่อโรงเรียน *
                </span>
                <input
                  type="text"
                  required
                  value={settingsForm.school_name}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      school_name: e.target.value,
                    }))
                  }
                  className={INPUT_CLASS}
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-foreground">
                หัวข้อหลักหน้าเกี่ยวกับเรา *
              </span>
              <input
                type="text"
                required
                value={settingsForm.hero_title}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    hero_title: e.target.value,
                  }))
                }
                className={INPUT_CLASS}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-foreground">
                คำอธิบายภาพรวมแพลตฟอร์ม *
              </span>
              <textarea
                required
                rows={3}
                value={settingsForm.hero_description}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    hero_description: e.target.value,
                  }))
                }
                className={TEXTAREA_CLASS}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-foreground">
                พันธกิจและเป้าหมายการเรียนรู้ * (รองรับสมการ KaTeX เช่น $...$)
              </span>
              <textarea
                required
                rows={3}
                value={settingsForm.mission_text}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    mission_text: e.target.value,
                  }))
                }
                className={TEXTAREA_CLASS}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-foreground">
                คำอธิบายโครงสร้างคะแนน 30-20-20-30 และเกณฑ์เวลาเรียน * (รองรับ KaTeX)
              </span>
              <textarea
                required
                rows={4}
                value={settingsForm.grading_overview_text}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    grading_overview_text: e.target.value,
                  }))
                }
                className={TEXTAREA_CLASS}
              />
            </label>
          </div>

          <div className="space-y-4 border-t border-border pt-6">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                ช่องทางติดต่อและที่ตั้งกลุ่มสาระฯ
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                ช่องที่เว้นว่างไว้จะถูกซ่อนอัตโนมัติบนหน้าสาธารณะ
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  อาคาร / ชั้น / ห้องพักครูคณิตศาสตร์
                </span>
                <input
                  type="text"
                  value={settingsForm.office_location}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      office_location: e.target.value,
                    }))
                  }
                  placeholder="เช่น อาคาร 2 ชั้น 3 ห้องพักครูคณิตศาสตร์"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  วันและเวลาทำการ
                </span>
                <input
                  type="text"
                  value={settingsForm.office_hours}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      office_hours: e.target.value,
                    }))
                  }
                  placeholder="เช่น จันทร์ – ศุกร์ 08.00 – 16.30 น."
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  เบอร์โทรศัพท์
                </span>
                <input
                  type="text"
                  value={settingsForm.phone}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      phone: e.target.value,
                    }))
                  }
                  placeholder="เช่น 02-xxx-xxxx ต่อ xxx"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  อีเมลติดต่อ
                </span>
                <input
                  type="email"
                  value={settingsForm.email}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  placeholder="math@sk-thonburi.ac.th"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  เว็บไซต์โรงเรียน / กลุ่มสาระฯ (https://)
                </span>
                <input
                  type="url"
                  value={settingsForm.website_url}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      website_url: e.target.value,
                    }))
                  }
                  placeholder="https://www.sk-thonburi.ac.th"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  ลิงก์ Facebook (https://)
                </span>
                <input
                  type="url"
                  value={settingsForm.facebook_url}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      facebook_url: e.target.value,
                    }))
                  }
                  placeholder="https://www.facebook.com/..."
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  LINE ID หรือ ลิงก์ LINE Official
                </span>
                <input
                  type="text"
                  value={settingsForm.line_id_or_url}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      line_id_or_url: e.target.value,
                    }))
                  }
                  placeholder="@sktmath หรือ https://lin.ee/..."
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  ลิงก์แผนที่ Google Maps (https://)
                </span>
                <input
                  type="url"
                  value={settingsForm.google_maps_url}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      google_maps_url: e.target.value,
                    }))
                  }
                  placeholder="https://maps.google.com/..."
                  className={INPUT_CLASS}
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] gap-2 px-6 text-sm"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              บันทึกการเปลี่ยนแปลง
            </Button>
          </div>
        </form>
      ) : null}

      {/* TAB 2: Teacher Profiles */}
      {activeTab === "teachers" ? (
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                ทำเนียบครูผู้สอน ({teachers.length} ท่าน)
              </h2>
              <p className="text-sm text-muted-foreground">
                เพิ่ม แก้ไข สลับลำดับ ซ่อน/แสดง และอัปโหลดรูปโปรไฟล์ครูผ่าน Google Drive Bridge
              </p>
            </div>

            {!teacherForm ? (
              <Button
                type="button"
                className="min-h-[44px] gap-2 text-sm"
                onClick={() => {
                  clearLocalPreview();
                  setTeacherForm(EMPTY_TEACHER_FORM(teachers.length + 1));
                }}
              >
                <Plus className="h-4 w-4" />
                เพิ่มครูผู้สอน
              </Button>
            ) : null}
          </div>

          {teacherForm ? (
            <form
              onSubmit={handleSaveTeacher}
              className="min-w-0 space-y-5 rounded-2xl border border-[#1E40AF]/30 bg-card p-6 shadow-xs"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                <h3 className="text-base font-bold text-foreground">
                  {teacherForm.id ? "แก้ไขข้อมูลครูผู้สอน" : "เพิ่มครูผู้สอนใหม่"}
                </h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearLocalPreview();
                    setTeacherForm(null);
                  }}
                >
                  <X className="h-4 w-4" />
                  ปิดฟอร์ม
                </Button>
              </div>

              {/* Avatar Upload Section */}
              <div className="flex flex-wrap items-center gap-5 rounded-xl border border-border bg-background/70 p-4">
                {activeTeacherAvatarPreview ? (
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border bg-secondary">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeTeacherAvatarPreview}
                      alt="พรีวิวรูปโปรไฟล์ครู"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#1E40AF]/20 bg-[#EFF6FF] text-xl font-bold text-[#1E40AF]">
                    {getTeacherInitials(teacherForm.full_name || "ครู")}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-sm font-semibold text-foreground">
                    รูปโปรไฟล์ครู (รองรับ JPG, PNG, WebP ไม่เกิน 5 MB)
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#1E40AF]/30 bg-[#EFF6FF] px-4 py-2 text-sm font-semibold text-[#1E40AF] transition-colors hover:bg-[#DBEAFE]">
                      {uploadingAvatar ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>
                        {uploadingAvatar
                          ? "กำลังอัปโหลด..."
                          : "อัปโหลดรูปผ่าน Google Drive"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingAvatar}
                        onChange={handleAvatarUpload}
                        className="hidden"
                      />
                    </label>

                    {teacherForm.avatar_file_id || teacherForm.avatar_url ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-[44px] text-sm"
                        onClick={() => {
                          clearLocalPreview();
                          setTeacherForm((prev) =>
                            prev
                              ? { ...prev, avatar_file_id: "", avatar_url: "" }
                              : prev
                          );
                        }}
                      >
                        ลบรูปโปรไฟล์
                      </Button>
                    ) : null}
                  </div>
                  {teacherForm.avatar_file_id ? (
                    <p className="text-[13px] text-emerald-700">
                      เชื่อมไฟล์ Google Drive แล้ว (ID: {teacherForm.avatar_file_id})
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    ชื่อ-นามสกุล *
                  </span>
                  <input
                    type="text"
                    required
                    value={teacherForm.full_name}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev ? { ...prev, full_name: e.target.value } : prev
                      )
                    }
                    placeholder="เช่น ครูสมชาย ใจดี"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    ตำแหน่ง / วิทยฐานะ
                  </span>
                  <input
                    type="text"
                    value={teacherForm.position_title}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev
                          ? { ...prev, position_title: e.target.value }
                          : prev
                      )
                    }
                    placeholder="เช่น ครูชำนาญการพิเศษ / หัวหน้ากลุ่มสาระฯ"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    รายวิชาและห้องที่สอน
                  </span>
                  <input
                    type="text"
                    value={teacherForm.subjects_taught}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev
                          ? { ...prev, subjects_taught: e.target.value }
                          : prev
                      )
                    }
                    placeholder="เช่น คณิตศาสตร์เพิ่มเติม ม.6/1 – ม.6/4"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    วุฒิการศึกษา / ความถนัด
                  </span>
                  <input
                    type="text"
                    value={teacherForm.education_expertise}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev
                          ? { ...prev, education_expertise: e.target.value }
                          : prev
                      )
                    }
                    placeholder="เช่น วท.ม. คณิตศาสตร์ • ถนัดแคลคูลัสและสถิติ"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    ห้องพักครู
                  </span>
                  <input
                    type="text"
                    value={teacherForm.office_room}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev ? { ...prev, office_room: e.target.value } : prev
                      )
                    }
                    placeholder="เช่น ห้องพักครูคณิตศาสตร์ อาคาร 2 ชั้น 3"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    ช่วงเวลาเข้าพบปรึกษาโจทย์ (Office Hours)
                  </span>
                  <input
                    type="text"
                    value={teacherForm.office_hours}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev ? { ...prev, office_hours: e.target.value } : prev
                      )
                    }
                    placeholder="เช่น อังคาร–พฤหัสบดี 15.30 – 16.30 น."
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    อีเมลติดต่อ
                  </span>
                  <input
                    type="email"
                    value={teacherForm.contact_email}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev ? { ...prev, contact_email: e.target.value } : prev
                      )
                    }
                    placeholder="teacher@sk-thonburi.ac.th"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    LINE ID
                  </span>
                  <input
                    type="text"
                    value={teacherForm.contact_line}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev ? { ...prev, contact_line: e.target.value } : prev
                      )
                    }
                    placeholder="@kru..."
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-semibold text-foreground">
                    ลิงก์รูปโปรไฟล์สำรอง (กรณีไม่ใช้อัปโหลดผ่าน Google Drive)
                  </span>
                  <input
                    type="url"
                    value={teacherForm.avatar_url}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev ? { ...prev, avatar_url: e.target.value } : prev
                      )
                    }
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-semibold text-foreground">
                    ข้อความแนะนำตัวสั้นๆ (Bio)
                  </span>
                  <textarea
                    rows={3}
                    value={teacherForm.bio}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev ? { ...prev, bio: e.target.value } : prev
                      )
                    }
                    className={TEXTAREA_CLASS}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={teacherForm.is_visible}
                    onChange={(e) =>
                      setTeacherForm((prev) =>
                        prev ? { ...prev, is_visible: e.target.checked } : prev
                      )
                    }
                    className="h-4 w-4 rounded border-border accent-[#1E40AF]"
                  />
                  <span>เผยแพร่บนหน้า &ldquo;เกี่ยวกับเรา&rdquo; สาธารณะ</span>
                </label>

                <div className="flex items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] text-sm"
                    onClick={() => {
                      clearLocalPreview();
                      setTeacherForm(null);
                    }}
                  >
                    ยกเลิก
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending || uploadingAvatar}
                    className="min-h-[44px] gap-2 px-5 text-sm"
                  >
                    {isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    บันทึกข้อมูลครู
                  </Button>
                </div>
              </div>
            </form>
          ) : null}

          {teachers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
              ยังไม่มีข้อมูลครูผู้สอน กดปุ่ม &ldquo;เพิ่มครูผู้สอน&rdquo; เพื่อสร้างรายการแรก
            </div>
          ) : (
            <div className="space-y-3">
              {teachers.map((teacher, idx) => {
                const avatarSrc = getTeacherAvatarSrc(teacher);
                return (
                  <div
                    key={teacher.id}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-4 shadow-2xs",
                      teacher.is_visible
                        ? "border-border"
                        : "border-dashed border-border/80 opacity-75"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      {avatarSrc ? (
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border bg-secondary">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={avatarSrc}
                            alt={teacher.full_name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#1E40AF]/20 bg-[#EFF6FF] text-base font-bold text-[#1E40AF]">
                          {getTeacherInitials(teacher.full_name)}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-base font-bold text-foreground">
                            {teacher.full_name}
                          </p>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[13px] font-semibold",
                              teacher.is_visible
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-secondary text-muted-foreground"
                            )}
                          >
                            {teacher.is_visible ? "แสดงสาธารณะ" : "ซ่อนอยู่"}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {[teacher.position_title, teacher.subjects_taught]
                            .filter(Boolean)
                            .join(" • ") || "ยังไม่ระบุตำแหน่ง/รายวิชา"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending || idx === 0}
                        onClick={() => handleMoveTeacher(idx, -1)}
                        aria-label="เลื่อนขึ้น"
                        className="min-h-[40px]"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending || idx === teachers.length - 1}
                        onClick={() => handleMoveTeacher(idx, 1)}
                        aria-label="เลื่อนลง"
                        className="min-h-[40px]"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleToggleTeacherVisibility(teacher)}
                        className="min-h-[40px] gap-1.5 text-sm"
                      >
                        {teacher.is_visible ? (
                          <>
                            <EyeOff className="h-4 w-4" />
                            ซ่อน
                          </>
                        ) : (
                          <>
                            <Eye className="h-4 w-4" />
                            แสดง
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => {
                          clearLocalPreview();
                          setTeacherForm({
                            id: teacher.id,
                            full_name: teacher.full_name,
                            position_title: teacher.position_title ?? "",
                            education_expertise:
                              teacher.education_expertise ?? "",
                            subjects_taught: teacher.subjects_taught ?? "",
                            office_room: teacher.office_room ?? "",
                            office_hours: teacher.office_hours ?? "",
                            contact_email: teacher.contact_email ?? "",
                            contact_line: teacher.contact_line ?? "",
                            bio: teacher.bio ?? "",
                            avatar_file_id: teacher.avatar_file_id ?? "",
                            avatar_url: teacher.avatar_url ?? "",
                            display_order: teacher.display_order,
                            is_visible: teacher.is_visible,
                          });
                        }}
                        className="min-h-[40px] gap-1.5 text-sm"
                      >
                        <Pencil className="h-4 w-4" />
                        แก้ไข
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleDeleteTeacher(teacher)}
                        className="min-h-[40px] gap-1.5 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                        ลบ
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 3: FAQs */}
      {activeTab === "faqs" ? (
        <div className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                คำถามที่พบบ่อย ({faqs.length} ข้อ)
              </h2>
              <p className="text-sm text-muted-foreground">
                รองรับการพิมพ์สูตรคณิตศาสตร์ KaTeX เช่น{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 text-[13px]">
                  $80\%$
                </code>{" "}
                หรือ{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 text-[13px]">
                  $30:20:20:30$
                </code>
              </p>
            </div>

            {!faqForm ? (
              <Button
                type="button"
                className="min-h-[44px] gap-2 text-sm"
                onClick={() => setFaqForm(EMPTY_FAQ_FORM(faqs.length + 1))}
              >
                <Plus className="h-4 w-4" />
                เพิ่มคำถามที่พบบ่อย
              </Button>
            ) : null}
          </div>

          {faqForm ? (
            <form
              onSubmit={handleSaveFaq}
              className="min-w-0 space-y-4 rounded-2xl border border-[#1E40AF]/30 bg-card p-6 shadow-xs"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                <h3 className="text-base font-bold text-foreground">
                  {faqForm.id ? "แก้ไขคำถามที่พบบ่อย" : "เพิ่มคำถามที่พบบ่อยใหม่"}
                </h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFaqForm(null)}
                >
                  <X className="h-4 w-4" />
                  ปิดฟอร์ม
                </Button>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  คำถาม *
                </span>
                <input
                  type="text"
                  required
                  value={faqForm.question}
                  onChange={(e) =>
                    setFaqForm((prev) =>
                      prev ? { ...prev, question: e.target.value } : prev
                    )
                  }
                  placeholder="เช่น เกณฑ์เวลาเรียนขั้นต่ำ 80% คิดอย่างไร?"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  คำตอบ * (รองรับสมการ KaTeX ผ่าน $...$)
                </span>
                <textarea
                  required
                  rows={4}
                  value={faqForm.answer}
                  onChange={(e) =>
                    setFaqForm((prev) =>
                      prev ? { ...prev, answer: e.target.value } : prev
                    )
                  }
                  className={TEXTAREA_CLASS}
                />
              </label>

              {faqForm.answer.trim() ? (
                <div className="rounded-xl border border-border bg-background/70 p-4">
                  <p className="mb-1.5 text-[13px] font-semibold text-[#1E40AF]">
                    ตัวอย่างการแสดงผลคำตอบ (KaTeX Preview):
                  </p>
                  <div className="text-sm leading-relaxed text-muted-foreground">
                    <MathContent content={faqForm.answer} />
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={faqForm.is_visible}
                    onChange={(e) =>
                      setFaqForm((prev) =>
                        prev ? { ...prev, is_visible: e.target.checked } : prev
                      )
                    }
                    className="h-4 w-4 rounded border-border accent-[#1E40AF]"
                  />
                  <span>เผยแพร่บนหน้า &ldquo;เกี่ยวกับเรา&rdquo; สาธารณะ</span>
                </label>

                <div className="flex items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] text-sm"
                    onClick={() => setFaqForm(null)}
                  >
                    ยกเลิก
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="min-h-[44px] gap-2 px-5 text-sm"
                  >
                    {isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    บันทึกคำถาม
                  </Button>
                </div>
              </div>
            </form>
          ) : null}

          {faqs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
              ยังไม่มีคำถามที่พบบ่อย กดปุ่ม &ldquo;เพิ่มคำถามที่พบบ่อย&rdquo; เพื่อสร้างรายการแรก
            </div>
          ) : (
            <div className="space-y-3">
              {faqs.map((faq, idx) => (
                <div
                  key={faq.id}
                  className={cn(
                    "flex flex-wrap items-start justify-between gap-4 rounded-2xl border bg-card p-4 shadow-2xs",
                    faq.is_visible
                      ? "border-border"
                      : "border-dashed border-border/80 opacity-75"
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[13px] font-semibold tabular-nums text-[#1E40AF]">
                        #{idx + 1}
                      </span>
                      <p className="text-base font-bold text-foreground">
                        {faq.question}
                      </p>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[13px] font-semibold",
                          faq.is_visible
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-secondary text-muted-foreground"
                        )}
                      >
                        {faq.is_visible ? "แสดงสาธารณะ" : "ซ่อนอยู่"}
                      </span>
                    </div>
                    <div className="text-sm leading-relaxed text-muted-foreground">
                      <MathContent content={faq.answer} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending || idx === 0}
                      onClick={() => handleMoveFaq(idx, -1)}
                      aria-label="เลื่อนขึ้น"
                      className="min-h-[40px]"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending || idx === faqs.length - 1}
                      onClick={() => handleMoveFaq(idx, 1)}
                      aria-label="เลื่อนลง"
                      className="min-h-[40px]"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleToggleFaqVisibility(faq)}
                      className="min-h-[40px] gap-1.5 text-sm"
                    >
                      {faq.is_visible ? (
                        <>
                          <EyeOff className="h-4 w-4" />
                          ซ่อน
                        </>
                      ) : (
                        <>
                          <Eye className="h-4 w-4" />
                          แสดง
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        setFaqForm({
                          id: faq.id,
                          question: faq.question,
                          answer: faq.answer,
                          display_order: faq.display_order,
                          is_visible: faq.is_visible,
                        })
                      }
                      className="min-h-[40px] gap-1.5 text-sm"
                    >
                      <Pencil className="h-4 w-4" />
                      แก้ไข
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDeleteFaq(faq)}
                      className="min-h-[40px] gap-1.5 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                      ลบ
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
