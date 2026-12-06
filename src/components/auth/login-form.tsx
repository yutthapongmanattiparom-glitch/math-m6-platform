"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, LogIn } from "lucide-react";
import { loginAction, type AuthActionState } from "@/app/actions/auth";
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

interface LoginFormProps {
  registeredSuccess?: boolean;
  externalError?: string;
}

const initialState: AuthActionState = {};

export function LoginForm({ registeredSuccess, externalError }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  const errorMessage = state.error ?? externalError;

  return (
    <Card className="w-full max-w-md overflow-hidden shadow-sm">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-pink-400/80 via-sky-400/80 to-primary"
      />
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">เข้าสู่ระบบ</CardTitle>
        <CardDescription>
          เข้าสู่ระบบแพลตฟอร์มการเรียนรู้คณิตศาสตร์ ม.6
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <CardContent className="space-y-4">
          {registeredSuccess && (
            <Alert variant="success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>ลงทะเบียนสำเร็จ กรุณาเข้าสู่ระบบด้วยอีเมลและรหัสผ่านของคุณ</span>
            </Alert>
          )}

          {errorMessage && (
            <Alert variant="destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </Alert>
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
            <Label htmlFor="password">รหัสผ่าน</Label>
            <Input
              id="password"
              name="password"
              type="password"
              placeholder="กรอกรหัสผ่านของคุณ"
              autoComplete="current-password"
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
                <span>กำลังเข้าสู่ระบบ...</span>
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                <span>เข้าสู่ระบบ</span>
              </>
            )}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            ยังไม่มีบัญชีผู้ใช้งาน?{" "}
            <Link
              href="/register"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              ลงทะเบียนใช้งาน
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
