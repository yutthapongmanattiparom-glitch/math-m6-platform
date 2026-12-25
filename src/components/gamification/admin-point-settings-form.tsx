"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  History,
  Loader2,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  backfillAttendancePointsAction,
  updatePointSettings,
  type BackfillSummaryStats,
  type PointSettingsModel,
} from "@/app/actions/point-settings";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toaster";
import { formatThaiDate } from "@/lib/utils";

interface AdminPointSettingsFormProps {
  initialSettings: PointSettingsModel;
  initialBackfill: BackfillSummaryStats;
  migrationPending: boolean;
}

export function AdminPointSettingsForm({
  initialSettings,
  initialBackfill,
  migrationPending,
}: AdminPointSettingsFormProps) {
  const router = useRouter();
  const [presentPoints, setPresentPoints] = useState(
    String(initialSettings.presentPoints)
  );
  const [latePoints, setLatePoints] = useState(
    String(initialSettings.latePoints)
  );
  const [excusedPoints, setExcusedPoints] = useState(
    String(initialSettings.excusedPoints)
  );
  const [absentPoints, setAbsentPoints] = useState(
    String(initialSettings.absentPoints)
  );

  const [lastUpdatedAt, setLastUpdatedAt] = useState(initialSettings.updatedAt);
  const [lastUpdatedBy, setLastUpdatedBy] = useState(
    initialSettings.updatedByName
  );
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Backfill state
  const [backfillStats, setBackfillStats] = useState(initialBackfill);
  const [isBackfilling, setIsBackfilling] = useState(false);
  const [backfillError, setBackfillError] = useState<string | null>(null);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setIsSaving(true);

    const res = await updatePointSettings({
      presentPoints: Number(presentPoints),
      latePoints: Number(latePoints),
      excusedPoints: Number(excusedPoints),
      absentPoints: Number(absentPoints),
    });

    setIsSaving(false);

    if (res.error) {
      setFormError(res.error);
      toast.error(res.error);
      return;
    }

    if (res.settings) {
      setLastUpdatedAt(res.settings.updatedAt);
      setLastUpdatedBy(res.settings.updatedByName);
    }

    toast.success(res.success ?? "บันทึกการตั้งค่าแต้มเรียบร้อยแล้ว");
    router.refresh();
  }

  async function handleRunBackfill() {
    setBackfillError(null);
    setIsBackfilling(true);

    const res = await backfillAttendancePointsAction();
    setIsBackfilling(false);

    if (res.error) {
      setBackfillError(res.error);
      toast.error(res.error);
      return;
    }

    if ((res.awardedCount ?? 0) > 0) {
      setBackfillStats((prev) => ({
        ...prev,
        unrewardedRows: 0,
        estimatedPoints: 0,
      }));
    }

    toast.success(res.success ?? "ปรับแต้มย้อนหลังเรียบร้อยแล้ว");
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* Settings Form Card */}
      <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
        <CardHeader className="border-b bg-slate-50/70 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg text-[#1E293B]">
                <Coins className="h-5 w-5 text-amber-600" />
                อัตราแต้มพิเศษจากการเช็กชื่อรายคาบ
              </CardTitle>
              <CardDescription className="mt-0.5">
                กำหนดจำนวนแต้มพิเศษที่ระบบจะแจกอัตโนมัติตามสถานะการเข้าเรียน (จำนวนเต็มตั้งแต่ 0 ขึ้นไป)
              </CardDescription>
            </div>
            {lastUpdatedAt ? (
              <Badge variant="outline" className="bg-white text-xs">
                อัปเดตล่าสุด {formatThaiDate(lastUpdatedAt)}
                {lastUpdatedBy ? ` โดย ${lastUpdatedBy}` : ""}
              </Badge>
            ) : null}
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          <form onSubmit={handleSave} className="space-y-5">
            {formError ? (
              <Alert variant="destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Present */}
              <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="present-points"
                    className="font-semibold text-emerald-950"
                  >
                    มาเรียน (Present)
                  </Label>
                  <Badge className="bg-emerald-600 text-white">มา</Badge>
                </div>
                <Input
                  id="present-points"
                  type="number"
                  min={0}
                  max={500}
                  step={1}
                  value={presentPoints}
                  onChange={(e) => setPresentPoints(e.target.value)}
                  disabled={isSaving || migrationPending}
                  required
                  className="bg-white font-geist text-base font-bold"
                />
                <p className="text-xs text-emerald-900/75">
                  แต้มสำหรับนักเรียนที่มาเรียนตรงเวลา
                </p>
              </div>

              {/* Late */}
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="late-points"
                    className="font-semibold text-amber-950"
                  >
                    มาสาย (Late)
                  </Label>
                  <Badge className="bg-amber-500 text-white">สาย</Badge>
                </div>
                <Input
                  id="late-points"
                  type="number"
                  min={0}
                  max={500}
                  step={1}
                  value={latePoints}
                  onChange={(e) => setLatePoints(e.target.value)}
                  disabled={isSaving || migrationPending}
                  required
                  className="bg-white font-geist text-base font-bold"
                />
                <p className="text-xs text-amber-900/75">
                  แต้มสำหรับนักเรียนที่มาเรียนแต่เข้าสาย
                </p>
              </div>

              {/* Excused */}
              <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="excused-points"
                    className="font-semibold text-sky-950"
                  >
                    ลา (Excused / Leave)
                  </Label>
                  <Badge className="bg-sky-600 text-white">ลา</Badge>
                </div>
                <Input
                  id="excused-points"
                  type="number"
                  min={0}
                  max={500}
                  step={1}
                  value={excusedPoints}
                  onChange={(e) => setExcusedPoints(e.target.value)}
                  disabled={isSaving || migrationPending}
                  required
                  className="bg-white font-geist text-base font-bold"
                />
                <p className="text-xs text-sky-900/75">
                  แต้มสำหรับนักเรียนที่ลาป่วยหรือลากิจ
                </p>
              </div>

              {/* Absent */}
              <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="absent-points"
                    className="font-semibold text-rose-950"
                  >
                    ขาดเรียน (Absent)
                  </Label>
                  <Badge className="bg-rose-600 text-white">ขาด</Badge>
                </div>
                <Input
                  id="absent-points"
                  type="number"
                  min={0}
                  max={500}
                  step={1}
                  value={absentPoints}
                  onChange={(e) => setAbsentPoints(e.target.value)}
                  disabled={isSaving || migrationPending}
                  required
                  className="bg-white font-geist text-base font-bold"
                />
                <p className="text-xs text-rose-900/75">
                  แต้มสำหรับนักเรียนที่ขาดเรียน (ค่าเริ่มต้น 0)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <p className="text-xs text-muted-foreground">
                เมื่อครูแก้ไขสถานะเช็กชื่อย้อนหลัง ระบบจะคำนวณและปรับเฉพาะส่วนต่าง (Delta) ให้อัตโนมัติ
              </p>

              <Button
                type="submit"
                disabled={isSaving || migrationPending}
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
                    <span>บันทึกการตั้งค่าแต้ม</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Backfill Card */}
      <Card className="border-[1.5px] border-[#2B2D2F] bg-white">
        <CardHeader className="border-b bg-slate-50/70 pb-4">
          <CardTitle className="flex items-center gap-2 text-lg text-[#1E293B]">
            <History className="h-5 w-5 text-[#1E40AF]" />
            ปรับแต้มย้อนหลัง (Backfill)
          </CardTitle>
          <CardDescription>
            แจกแต้มพิเศษให้ข้อมูลเช็กชื่อเดิมใน{" "}
            <code className="font-mono text-xs">classroom_attendance_records</code>{" "}
            ที่ยังไม่เคยได้รับแต้ม (มีระบบป้องกันการแจกซ้ำ)
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-muted-foreground">บันทึกเช็กชื่อทั้งหมด</p>
              <p className="mt-1 font-geist text-2xl font-bold tabular-nums text-[#1E293B]">
                {backfillStats.totalAttendanceRows.toLocaleString("th-TH")}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <p className="text-xs text-amber-900">รายการที่รอปรับแต้ม</p>
              <p className="mt-1 font-geist text-2xl font-bold tabular-nums text-amber-900">
                {backfillStats.unrewardedRows.toLocaleString("th-TH")}
              </p>
            </div>
          </div>

          {backfillStats.unrewardedRows > 0 ? (
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-3.5 py-2.5 text-xs text-blue-950">
              คาดว่าจะแจกแต้มย้อนหลังรวมประมาณ{" "}
              <strong className="font-geist text-sm">
                +{backfillStats.estimatedPoints.toLocaleString("th-TH")}
              </strong>{" "}
              แต้มตามอัตราที่บันทึกไว้ปัจจุบัน
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>รายการเช็กชื่อทั้งหมดได้รับแต้มครบถ้วนแล้ว</span>
            </div>
          )}

          {backfillError ? (
            <Alert variant="destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{backfillError}</span>
            </Alert>
          ) : null}

          <Button
            type="button"
            variant="outline"
            disabled={isBackfilling || migrationPending}
            onClick={() => void handleRunBackfill()}
            className="w-full border-[#1E40AF] font-semibold text-[#1E40AF] hover:bg-blue-50"
          >
            {isBackfilling ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>กำลังปรับแต้มย้อนหลัง...</span>
              </>
            ) : (
              <>
                <RotateCcw className="h-4 w-4" />
                <span>ปรับแต้มย้อนหลัง (Backfill)</span>
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
