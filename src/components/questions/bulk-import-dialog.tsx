"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { bulkImportQuestionsAction } from "@/app/actions/question";
import { MathContent } from "@/components/math/math-content";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  generateSampleQuestionsCsv,
  parseBulkQuestionsCsv,
  type SimpleTopic,
} from "@/lib/questions/csv-import";

interface BulkImportQuestionsDialogProps {
  topics: SimpleTopic[];
}

export function BulkImportQuestionsDialog({
  topics,
}: BulkImportQuestionsDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [defaultTopicId, setDefaultTopicId] = useState(topics[0]?.id ?? "");
  const [rawText, setRawText] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const parsedRows = useMemo(
    () => parseBulkQuestionsCsv(rawText, topics, defaultTopicId),
    [rawText, topics, defaultTopicId]
  );

  const validRows = useMemo(
    () => parsedRows.filter((r) => r.valid && r.data),
    [parsedRows]
  );
  const invalidCount = parsedRows.length - validRows.length;

  function handleDownloadSample() {
    const csv = generateSampleQuestionsCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample-questions-m6.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const text = await file.text();
      setRawText(text);
    } catch {
      setError("ไม่สามารถอ่านไฟล์ CSV ได้ กรุณาตรวจสอบว่าเป็นไฟล์ UTF-8");
    } finally {
      e.target.value = "";
    }
  }

  async function handleConfirmImport() {
    if (validRows.length === 0) return;
    setError(null);
    setSuccessMsg(null);
    setIsImporting(true);

    const payload = validRows
      .map((r) => r.data)
      .filter((d): d is NonNullable<typeof d> => Boolean(d));

    const result = await bulkImportQuestionsAction(payload);
    setIsImporting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setSuccessMsg(
      `นำเข้าข้อสอบลงคลังสำเร็จทั้งหมด ${result.importedCount ?? payload.length} ข้อ`
    );
    setRawText("");
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setError(null);
          setSuccessMsg(null);
          setOpen(true);
        }}
      >
        <FileSpreadsheet className="h-4 w-4" />
        นำเข้าข้อสอบหลายข้อ
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        maxWidthClassName="max-w-5xl"
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>นำเข้าข้อสอบหลายข้อเข้าคลัง (Bulk Import)</DialogTitle>
            <DialogDescription>
              อัปโหลดไฟล์ .csv (UTF-8) หรือวางข้อมูลตารางจาก Excel / Google Sheets พร้อมตรวจสอบการแสดงผลสมการ KaTeX ก่อนบันทึก
            </DialogDescription>
          </DialogHeader>

          {error ? (
            <Alert variant="destructive">
              <p>{error}</p>
            </Alert>
          ) : null}

          {successMsg ? (
            <Alert variant="success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <p>{successMsg}</p>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bulk-default-topic">
                บทเรียนเริ่มต้น (กรณีในไฟล์ไม่ได้ระบุหรือชื่อไม่ตรง)
              </Label>
              <select
                id="bulk-default-topic"
                value={defaultTopicId}
                onChange={(e) => setDefaultTopicId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    บทที่ {t.chapter_order}: {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadSample}
              >
                <Download className="h-4 w-4" />
                ดาวน์โหลดไฟล์ตัวอย่าง (.csv)
              </Button>

              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-medium shadow-xs hover:bg-secondary/60">
                <Upload className="h-3.5 w-3.5" />
                เลือกไฟล์ .csv
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={(e) => void handleFileChange(e)}
                />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bulk-csv-textarea">
              หรือวางข้อความ CSV / ตารางที่นี่ (แถวแรกเป็นชื่อคอลัมน์)
            </Label>
            <textarea
              id="bulk-csv-textarea"
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder='type,topic,difficulty,prompt,choice_a,choice_b,choice_c,choice_d,answer,solution,rubric'
              className="w-full rounded-lg border border-input bg-background p-3 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {parsedRows.length > 0 ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  ตัวอย่าง Live Preview ({parsedRows.length} แถว)
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant="success" className="tabular-nums">
                    พร้อมนำเข้า {validRows.length} ข้อ
                  </Badge>
                  {invalidCount > 0 ? (
                    <Badge variant="destructive" className="tabular-nums">
                      ข้อมูลไม่ครบ {invalidCount} แถว
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div className="max-h-80 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">แถว</TableHead>
                      <TableHead className="w-24">ประเภท</TableHead>
                      <TableHead>โจทย์และตัวเลือก (KaTeX Preview)</TableHead>
                      <TableHead className="w-28">สถานะ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedRows.map((row) => (
                      <TableRow
                        key={row.rowNumber}
                        className={row.valid ? undefined : "bg-destructive/5"}
                      >
                        <TableCell className="font-mono text-xs tabular-nums">
                          #{row.rowNumber}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {row.data?.type === "subjective"
                              ? "อัตนัย"
                              : row.data?.type === "short"
                                ? "เติมคำตอบ"
                                : row.data?.type === "mcq"
                                  ? "ปรนัย"
                                  : row.rawType}
                          </Badge>
                        </TableCell>
                        <TableCell className="space-y-1.5 text-xs">
                          <p className="text-[11px] text-muted-foreground">
                            {row.topicLabel}
                          </p>
                          {row.rawPrompt ? (
                            <div className="rounded border bg-white px-2.5 py-1.5">
                              <MathContent content={row.rawPrompt} />
                            </div>
                          ) : null}
                          {row.rawChoices && row.rawChoices.length > 0 ? (
                            <div className="grid gap-1 sm:grid-cols-2">
                              {row.rawChoices.map((c) => (
                                <div
                                  key={c.id}
                                  className="flex items-baseline gap-1 rounded bg-secondary/40 px-2 py-0.5"
                                >
                                  <span className="font-semibold">
                                    {c.id.toUpperCase()}.
                                  </span>
                                  <MathContent content={c.latex || "-"} />
                                </div>
                              ))}
                            </div>
                          ) : null}
                          {row.rawSolution ? (
                            <div className="text-[11px] text-primary">
                              <span className="font-semibold">เฉลย: </span>
                              <MathContent content={row.rawSolution} />
                            </div>
                          ) : null}
                          {row.errors.length > 0 ? (
                            <div className="flex items-start gap-1 text-destructive">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{row.errors.join(" • ")}</span>
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          {row.valid ? (
                            <Badge variant="success">พร้อมนำเข้า</Badge>
                          ) : (
                            <Badge variant="destructive">ต้องแก้ไข</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isImporting}
            >
              ปิดหน้าต่าง
            </Button>
            <Button
              type="button"
              disabled={isImporting || validRows.length === 0}
              onClick={() => void handleConfirmImport()}
            >
              {isImporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              ยืนยันนำเข้าทั้งหมด ({validRows.length} ข้อ)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
