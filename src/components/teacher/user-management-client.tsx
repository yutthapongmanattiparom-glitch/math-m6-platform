"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  adminResetUserPassword,
  createSchoolUserAction,
  deleteSchoolUserAction,
} from "@/app/actions/user-management";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { UserRole } from "@/types/database";

export interface ManagedUserItem {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  studentNo: string | null;
  gradeLevel: string | null;
  roomNo: string | null;
  classroomSeatNo: number | null;
  createdAt: string;
}

interface UserManagementClientProps {
  callerRole: "teacher" | "admin";
  callerId: string;
  users: ManagedUserItem[];
}

export function UserManagementClient({
  callerRole,
  callerId,
  users: initialUsers,
}: UserManagementClientProps) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "student" | "teacher">(
    "all"
  );

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newRole, setNewRole] = useState<"student" | "teacher">("student");
  const [studentNo, setStudentNo] = useState("");
  const [gradeLevel, setGradeLevel] = useState("ม.6");
  const [roomNo, setRoomNo] = useState("");
  const [seatNo, setSeatNo] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Delete confirm dialog state
  const [deleteTarget, setDeleteTarget] = useState<ManagedUserItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Reset password dialog state (Admin only)
  const [resetTarget, setResetTarget] = useState<ManagedUserItem | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetResult, setResetResult] = useState<{
    fullName: string;
    email: string;
    newPassword: string;
  } | null>(null);
  const [copiedCredentials, setCopiedCredentials] = useState(false);

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.studentNo ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, search]);

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setBannerError(null);
    setBannerSuccess(null);
    setIsCreating(true);

    const result = await createSchoolUserAction({
      fullName,
      email,
      password,
      role: callerRole === "teacher" ? "student" : newRole,
      studentNo,
      gradeLevel,
      roomNo,
      classroomSeatNo: seatNo ? Number(seatNo) : null,
    });

    setIsCreating(false);

    if (result.error) {
      setCreateError(result.error);
      return;
    }

    setCreateOpen(false);
    setFullName("");
    setEmail("");
    setPassword("");
    setStudentNo("");
    setRoomNo("");
    setSeatNo("");
    setBannerSuccess(result.success ?? "เพิ่มผู้ใช้เรียบร้อยแล้ว");
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBannerError(null);
    setBannerSuccess(null);
    setIsDeleting(true);

    const result = await deleteSchoolUserAction(deleteTarget.id);
    setIsDeleting(false);

    if (result.error) {
      setBannerError(result.error);
      setDeleteTarget(null);
      return;
    }

    setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
    setBannerSuccess(result.success ?? "ลบบัญชีผู้ใช้เรียบร้อยแล้ว");
    setDeleteTarget(null);
    router.refresh();
  }

  function canDelete(target: ManagedUserItem): boolean {
    if (target.id === callerId) return false;
    if (target.role === "admin") return false;
    if (callerRole === "teacher") return target.role === "student";
    return target.role === "student" || target.role === "teacher";
  }

  function canResetPassword(target: ManagedUserItem): boolean {
    if (callerRole !== "admin") return false;
    if (target.id === callerId) return false;
    return target.role !== "admin";
  }

  function generateReadablePassword(): string {
    // 8 chars without ambiguous characters (O, 0, I, l, 1)
    const charset = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const length = 8;
    const bytes = new Uint32Array(length);
    if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < length; i += 1) {
        bytes[i] = Math.floor(Math.random() * charset.length);
      }
    }
    let out = "";
    for (let i = 0; i < length; i += 1) {
      out += charset[bytes[i] % charset.length];
    }
    return out;
  }

  function buildStudentCodePassword(studentCode: string): string {
    const cleaned = studentCode.replace(/\s+/g, "");
    if (cleaned.length >= 6) return cleaned;
    const withPrefix = `skt${cleaned}`;
    return withPrefix.length >= 6 ? withPrefix : withPrefix.padEnd(6, "0");
  }

  function openResetDialog(target: ManagedUserItem) {
    setResetTarget(target);
    setResetPassword("");
    setShowResetPassword(false);
    setResetError(null);
    setResetResult(null);
    setCopiedCredentials(false);
  }

  function closeResetDialog() {
    if (isResetting) return;
    setResetTarget(null);
    setResetPassword("");
    setResetError(null);
    setResetResult(null);
    setCopiedCredentials(false);
  }

  async function handleResetSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);
    setIsResetting(true);

    const result = await adminResetUserPassword({
      targetUserId: resetTarget.id,
      newPassword: resetPassword,
    });

    setIsResetting(false);

    if (result.error) {
      setResetError(result.error);
      return;
    }

    setResetResult({
      fullName: resetTarget.fullName,
      email: resetTarget.email,
      newPassword: resetPassword,
    });
    setBannerSuccess(
      result.success ?? `รีเซ็ตรหัสผ่านของ "${resetTarget.fullName}" เรียบร้อยแล้ว`
    );
    router.refresh();
  }

  async function handleCopyCredentials() {
    if (!resetResult) return;
    const text = [
      `ข้อมูลเข้าสู่ระบบ Math M.6 (${resetResult.fullName})`,
      `อีเมล: ${resetResult.email}`,
      `รหัสผ่านใหม่: ${resetResult.newPassword}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCredentials(true);
      window.setTimeout(() => setCopiedCredentials(false), 2500);
    } catch {
      setResetError("ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกข้อความด้วยตนเอง");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            จัดการผู้ใช้งานในโรงเรียน
          </h1>
          <p className="text-sm text-muted-foreground">
            {callerRole === "admin"
              ? "ผู้ดูแลระบบสามารถเพิ่มหรือลบบัญชีครูผู้สอนและนักเรียนในโรงเรียนได้"
              : "ครูผู้สอนสามารถเพิ่มหรือลบบัญชีนักเรียนในโรงเรียนได้"}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <UserPlus className="h-4 w-4" />
          {callerRole === "admin" ? "เพิ่มครู / นักเรียน" : "เพิ่มนักเรียนใหม่"}
        </Button>
      </div>

      {bannerError ? (
        <Alert variant="destructive">
          <p>{bannerError}</p>
        </Alert>
      ) : null}

      {bannerSuccess ? (
        <Alert>
          <p>{bannerSuccess}</p>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">
              รายชื่อผู้ใช้ ({filteredUsers.length} คน)
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2">
              {callerRole === "admin" ? (
                <div className="flex gap-1">
                  {(
                    [
                      { key: "all", label: "ทั้งหมด" },
                      { key: "teacher", label: "ครู" },
                      { key: "student", label: "นักเรียน" },
                    ] as const
                  ).map((tab) => (
                    <Button
                      key={tab.key}
                      type="button"
                      size="sm"
                      variant={roleFilter === tab.key ? "default" : "outline"}
                      onClick={() => setRoleFilter(tab.key)}
                    >
                      {tab.label}
                    </Button>
                  ))}
                </div>
              ) : null}

              <div className="relative w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ, อีเมล, รหัส..."
                  className="pl-8"
                />
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ชื่อ–นามสกุล</TableHead>
                <TableHead>อีเมล</TableHead>
                <TableHead>บทบาท</TableHead>
                <TableHead>รหัส / ชั้นห้อง</TableHead>
                <TableHead className="text-right">จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-muted-foreground"
                  >
                    ไม่พบรายชื่อผู้ใช้งานที่ตรงกับเงื่อนไข
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.fullName}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {item.email}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.role === "teacher" ? "default" : "secondary"
                        }
                      >
                        {item.role === "teacher" ? "ครูผู้สอน" : "นักเรียน"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {item.role === "student"
                        ? [
                            item.studentNo ? `รหัส ${item.studentNo}` : null,
                            item.gradeLevel && item.roomNo
                              ? `${item.gradeLevel}/${item.roomNo}`
                              : null,
                            item.classroomSeatNo
                              ? `เลขที่ ${item.classroomSeatNo}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" • ") || "-"
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {canResetPassword(item) ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-[#1E40AF] hover:bg-blue-50 hover:text-[#1D4ED8]"
                            onClick={() => openResetDialog(item)}
                          >
                            <KeyRound className="h-4 w-4" />
                            รีเซ็ตรหัสผ่าน
                          </Button>
                        ) : null}
                        {canDelete(item) ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(item)}
                          >
                            <Trash2 className="h-4 w-4" />
                            ลบบัญชี
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create User Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>เพิ่มบัญชีผู้ใช้งานใหม่</DialogTitle>
            <DialogDescription>
              ระบบจะสร้างบัญชีและยืนยันอีเมลให้อัตโนมัติเพื่อให้เข้าสู่ระบบได้ทันที
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4">
            {createError ? (
              <Alert variant="destructive">
                <p>{createError}</p>
              </Alert>
            ) : null}

            {callerRole === "admin" ? (
              <div className="space-y-1.5">
                <Label htmlFor="newRole">บทบาทผู้ใช้</Label>
                <Select
                  id="newRole"
                  value={newRole}
                  onChange={(e) =>
                    setNewRole(e.target.value as "student" | "teacher")
                  }
                >
                  <option value="student">นักเรียน</option>
                  <option value="teacher">ครูผู้สอน</option>
                </Select>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="fullName">ชื่อ–นามสกุล</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="เช่น นายสมชาย ใจดี"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="email">อีเมล</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@skt.ac.th"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">รหัสผ่านเริ่มต้น</Label>
                <Input
                  id="password"
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  required
                />
              </div>
            </div>

            {(callerRole === "teacher" || newRole === "student") && (
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="studentNo">รหัสนักเรียน</Label>
                  <Input
                    id="studentNo"
                    value={studentNo}
                    onChange={(e) => setStudentNo(e.target.value)}
                    placeholder="เช่น 65001"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gradeLevel">ชั้น</Label>
                  <Input
                    id="gradeLevel"
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    placeholder="ม.6"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="roomNo">ห้อง</Label>
                  <Input
                    id="roomNo"
                    value={roomNo}
                    onChange={(e) => setRoomNo(e.target.value)}
                    placeholder="1"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="seatNo">เลขที่</Label>
                  <Input
                    id="seatNo"
                    type="number"
                    min={1}
                    value={seatNo}
                    onChange={(e) => setSeatNo(e.target.value)}
                    placeholder="เช่น 5"
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={isCreating}
              >
                ยกเลิก
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                สร้างบัญชี
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ยืนยันการลบบัญชีผู้ใช้งาน</DialogTitle>
            <DialogDescription>
              คุณต้องการลบบัญชี{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget?.fullName}
              </span>{" "}
              ({deleteTarget?.email}) ออกจากระบบถาวรใช่หรือไม่?
            </DialogDescription>
          </DialogHeader>

          <Alert variant="destructive">
            <p className="text-xs">
              {deleteTarget?.role === "teacher"
                ? "ห้องเรียนและชุดแบบทดสอบที่ครูท่านนี้สร้างไว้จะถูกโอนสิทธิ์ความเป็นเจ้าของมาให้ผู้ดูแลระบบโดยอัตโนมัติ และการกระทำนี้ไม่สามารถย้อนกลับได้"
                : "ประวัติการส่งข้อสอบ คะแนน และรูปถ่ายวิธีทำใน Google Drive ของนักเรียนคนนี้จะถูกลบทั้งหมด และไม่สามารถกู้คืนได้"}
            </p>
          </Alert>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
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
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              ยืนยันลบบัญชีถาวร
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Admin Reset Password Dialog */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) closeResetDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#1E40AF]" />
              รีเซ็ตรหัสผ่านผู้ใช้งาน
            </DialogTitle>
            <DialogDescription>
              {resetTarget ? (
                <>
                  บัญชี:{" "}
                  <span className="font-semibold text-foreground">
                    {resetTarget.fullName}
                  </span>{" "}
                  ({resetTarget.email})
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {resetResult ? (
            <div className="space-y-4">
              <Alert variant="success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  อัปเดตรหัสผ่านใหม่เรียบร้อยแล้ว สามารถคัดลอกข้อมูลด้านล่างส่งให้ผู้ใช้งานได้ทันที
                </span>
              </Alert>

              <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">ชื่อ–นามสกุล</span>
                  <span className="font-semibold text-foreground">
                    {resetResult.fullName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">อีเมลเข้าสู่ระบบ</span>
                  <span className="font-mono font-semibold text-foreground">
                    {resetResult.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">รหัสผ่านใหม่</span>
                  <span className="rounded bg-white px-2 py-0.5 font-mono text-base font-bold text-[#1E40AF]">
                    {resetResult.newPassword}
                  </span>
                </div>
              </div>

              {resetError ? (
                <Alert variant="destructive">
                  <p>{resetError}</p>
                </Alert>
              ) : null}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeResetDialog}
                >
                  ปิดหน้าต่าง
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleCopyCredentials()}
                  className="bg-[#1E40AF] hover:bg-[#1D4ED8]"
                >
                  {copiedCredentials ? (
                    <>
                      <Check className="h-4 w-4" />
                      คัดลอกข้อมูลแล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      คัดลอกข้อมูลเข้าสู่ระบบ
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              {resetError ? (
                <Alert variant="destructive">
                  <p>{resetError}</p>
                </Alert>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="admin-reset-password">รหัสผ่านใหม่</Label>
                <div className="relative">
                  <Input
                    id="admin-reset-password"
                    type={showResetPassword ? "text" : "password"}
                    minLength={6}
                    maxLength={128}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านใหม่อย่างน้อย 6 ตัวอักษร"
                    className="pr-10 font-mono"
                    required
                    disabled={isResetting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    className="absolute right-2.5 top-2.5 rounded p-0.5 text-muted-foreground transition hover:text-foreground"
                    aria-label={
                      showResetPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"
                    }
                  >
                    {showResetPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {/* Quick Password Generators */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isResetting}
                    onClick={() => {
                      setResetPassword(generateReadablePassword());
                      setShowResetPassword(true);
                    }}
                  >
                    <Dices className="h-3.5 w-3.5 text-[#1E40AF]" />
                    สุ่มรหัสผ่าน
                  </Button>

                  {resetTarget?.studentNo ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isResetting}
                      onClick={() => {
                        setResetPassword(
                          buildStudentCodePassword(resetTarget.studentNo ?? "")
                        );
                        setShowResetPassword(true);
                      }}
                    >
                      <IdCard className="h-3.5 w-3.5 text-[#1E40AF]" />
                      ใช้รหัสนักเรียนเป็นรหัสผ่าน
                    </Button>
                  ) : null}
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeResetDialog}
                  disabled={isResetting}
                >
                  ยกเลิก
                </Button>
                <Button
                  type="submit"
                  disabled={isResetting || resetPassword.length < 6}
                  className="bg-[#1E40AF] hover:bg-[#1D4ED8]"
                >
                  {isResetting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  บันทึกรหัสผ่านใหม่
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
