"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookUser,
  GraduationCap,
  Loader2,
  UserPlus,
} from "lucide-react";
import { registerAction, type AuthActionState } from "@/app/actions/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const initialState: AuthActionState = {};

export function RegisterForm() {
  const [role, setRole] = useState<"teacher" | "student">("student");
  const [state, formAction, isPending] = useActionState(
    registerAction,
    initialState
  );

  return (
    <Card className="w-full max-w-md overflow-hidden shadow-sm">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-pink-400/80 via-sky-400/80 to-primary"
      />
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">ลงทะเบียนผู้ใช้งานใหม่</CardTitle>
        <CardDescription>
          เลือกบทบาทของคุณเพื่อสร้างบัญชีและเริ่มต้นใช้งาน
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="role" value={role} />

        <CardContent className="space-y-4">
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.error}</span>
            </Alert>
          )}

          <div className="space-y-2">
            <Label>บทบาทผู้ใช้งาน</Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole("student")}
                disabled={isPending}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-lg border p-3 text-sm font-medium transition cursor-pointer",
                  role === "student"
                    ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                )}
              >
                <GraduationCap className="h-5 w-5" />
                <span>นักเรียน</span>
              </button>
              <button
                type="button"
                onClick={() => setRole("teacher")}
                disabled={isPending}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-lg border p-3 text-sm font-medium transition cursor-pointer",
                  role === "teacher"
                    ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                )}
              >
                <BookUser className="h-5 w-5" />
                <span>ครูผู้สอน</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fullName">ชื่อ-นามสกุล</Label>
            <Input
              id="fullName"
              name="fullName"
              type="text"
              placeholder={
                role === "teacher"
                  ? "เช่น ครูสมชาย ใจดี"
                  : "เช่น นางสาวกานดา รักเรียน"
              }
              required
              disabled={isPending}
            />
          </div>

          {role === "student" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="gradeLevel">ชั้น</Label>
                  <Select
                    id="gradeLevel"
                    name="gradeLevel"
                    defaultValue="ม.6"
                    disabled={isPending}
                  >
                    <option value="ม.1">ม.1</option>
                    <option value="ม.2">ม.2</option>
                    <option value="ม.3">ม.3</option>
                    <option value="ม.4">ม.4</option>
                    <option value="ม.5">ม.5</option>
                    <option value="ม.6">ม.6</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="roomNo">ห้อง (ถ้ามี)</Label>
                  <Input
                    id="roomNo"
                    name="roomNo"
                    type="text"
                    placeholder="เช่น 1 หรือ 2"
                    disabled={isPending}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="studentNo">เลขประจำตัวนักเรียน (ถ้ามี)</Label>
                  <Input
                    id="studentNo"
                    name="studentNo"
                    type="text"
                    placeholder="เช่น 65001"
                    disabled={isPending}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="classroomSeatNo">เลขที่ (ถ้ามี)</Label>
                  <Input
                    id="classroomSeatNo"
                    name="classroomSeatNo"
                    type="number"
                    min={1}
                    max={100}
                    placeholder="เช่น 12"
                    disabled={isPending}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">อีเมล</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="name@school.ac.th"
              autoComplete="email"
              required
              disabled={isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)</Label>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="ตั้งรหัสผ่านอย่างน้อย 8 ตัวอักษร"
              autoComplete="new-password"
              minLength={8}
              required
              disabled={isPending}
            />
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>กำลังสร้างบัญชี...</span>
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                <span>
                  ลงทะเบียนเป็น{role === "teacher" ? "ครูผู้สอน" : "นักเรียน"}
                </span>
              </>
            )}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            มีบัญชีอยู่แล้ว?{" "}
            <Link
              href="/login"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              เข้าสู่ระบบ
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
