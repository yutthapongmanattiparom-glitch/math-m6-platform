import "server-only";
import ExcelJS from "exceljs";
import { GRADE_CATEGORY_LABELS } from "@/lib/classroom/assignments";
import type { ClassroomReportModel } from "@/lib/classroom/reports";
import type { AttendanceStatus } from "@/types/database";

const THAI_FONT = "TH Sarabun New";

const ATT_SHORT: Record<AttendanceStatus, string> = {
  present: "ม",
  late: "ส",
  excused: "ล",
  absent: "ข",
};

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 28;
  row.eachCell((cell) => {
    cell.font = { name: THAI_FONT, size: 14, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E40AF" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });
}

function styleDataRow(row: ExcelJS.Row, isAlt: boolean) {
  row.height = 22;
  row.eachCell((cell) => {
    cell.font = { name: THAI_FONT, size: 13, color: { argb: "FF0F172A" } };
    if (isAlt) {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF8FAFC" },
      };
    }
    cell.border = {
      top: { style: "thin", color: { argb: "FFE2E8F0" } },
      left: { style: "thin", color: { argb: "FFE2E8F0" } },
      bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      right: { style: "thin", color: { argb: "FFE2E8F0" } },
    };
  });
}

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export async function generateClassroomReportXlsx(
  report: ClassroomReportModel
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = report.schoolName;
  workbook.created = new Date();

  // =========================================================================
  // Sheet 1: ตารางคะแนนและเกรด
  // =========================================================================
  const wsGrades = workbook.addWorksheet("ตารางคะแนนและเกรด");

  wsGrades.addRow([
    `${report.schoolName} — รายงานคะแนนและผลการเรียน (ปพ.5)`,
  ]).font = { name: THAI_FONT, size: 18, bold: true };
  wsGrades.addRow([
    `ห้องเรียน: ${report.classroomName} | ภาคเรียนที่ ${report.semester}/${report.academicYear} | ครูผู้สอน: ${report.teacherName}`,
  ]).font = { name: THAI_FONT, size: 14 };
  wsGrades.addRow([]);

  const gradeHeaders = [
    "เลขที่",
    "รหัสนักเรียน",
    "ชื่อ-นามสกุล",
    ...report.orderedItems.map(
      (it) =>
        `${GRADE_CATEGORY_LABELS[it.categoryKey]}\n${it.title} (${it.maxScore})`
    ),
    ...report.config.categories.map((c) => `รวม${c.label}\n(${c.max_score})`),
    `คะแนนรวม\n(${report.config.categories.reduce((a, b) => a + b.max_score, 0)})`,
    "เวลาเรียน\n(%)",
    "ผลการเรียน\n(เกรด)",
    "สถานะซ่อม / หมายเหตุ",
  ];

  const headerRow1 = wsGrades.addRow(gradeHeaders);
  styleHeaderRow(headerRow1);

  report.rows.forEach((r, idx) => {
    const rowValues: Array<string | number> = [
      r.student.seatNo ?? "-",
      r.student.studentNo ?? "-",
      r.student.fullName,
      ...report.orderedItems.map((it) => {
        const sc = r.scoresByItem[it.id];
        return sc?.score !== null && sc?.score !== undefined ? sc.score : "-";
      }),
      ...report.config.categories.map((c) => r.grade.categoryTotals[c.key].earned),
      r.grade.totalScore,
      r.attendance.attendancePercent !== null
        ? r.attendance.attendancePercent
        : "-",
      r.grade.finalGrade,
      r.remedialSummaryText || "-",
    ];
    const added = wsGrades.addRow(rowValues);
    styleDataRow(added, idx % 2 === 1);
    added.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    added.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
    added.getCell(3).alignment = { horizontal: "left", vertical: "middle" };
    for (let c = 4; c <= gradeHeaders.length - 1; c += 1) {
      added.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
    }
    added.getCell(gradeHeaders.length).alignment = {
      horizontal: "left",
      vertical: "middle",
    };
  });

  wsGrades.getColumn(1).width = 8;
  wsGrades.getColumn(2).width = 14;
  wsGrades.getColumn(3).width = 28;
  for (let c = 4; c < gradeHeaders.length; c += 1) {
    wsGrades.getColumn(c).width = 14;
  }
  wsGrades.getColumn(gradeHeaders.length).width = 30;

  // =========================================================================
  // Sheet 2: บันทึกเวลาเรียน
  // =========================================================================
  const wsAtt = workbook.addWorksheet("บันทึกเวลาเรียน");
  wsAtt.addRow([
    `${report.schoolName} — บันทึกเวลาเรียน (ม=มา, ส=สาย, ล=ลา, ข=ขาด)`,
  ]).font = { name: THAI_FONT, size: 18, bold: true };
  wsAtt.addRow([
    `ห้องเรียน: ${report.classroomName} | ภาคเรียนที่ ${report.semester}/${report.academicYear} | เกณฑ์เวลาเรียนขั้นต่ำ ${report.config.minAttendancePercent}%`,
  ]).font = { name: THAI_FONT, size: 14 };
  wsAtt.addRow([]);

  const chronoSessions = [...report.sessions].sort((a, b) => {
    const cmp = a.sessionDate.localeCompare(b.sessionDate);
    if (cmp !== 0) return cmp;
    return a.periodNo - b.periodNo;
  });

  const attHeaders = [
    "เลขที่",
    "รหัสนักเรียน",
    "ชื่อ-นามสกุล",
    ...chronoSessions.map(
      (s) => `${formatShortDate(s.sessionDate)}\nคาบ ${s.periodNo}`
    ),
    "มา",
    "สาย",
    "ลา",
    "ขาด",
    "วันที่ลา",
    "วันที่ขาด",
    "เวลาเรียน (%)",
    "สถานะสิทธิ์สอบ",
  ];

  const headerRow2 = wsAtt.addRow(attHeaders);
  styleHeaderRow(headerRow2);

  const excusedColIdx = 3 + chronoSessions.length + 5;
  const absentColIdx = excusedColIdx + 1;

  report.rows.forEach((r, idx) => {
    const vals: Array<string | number> = [
      r.student.seatNo ?? "-",
      r.student.studentNo ?? "-",
      r.student.fullName,
      ...chronoSessions.map((s) => {
        const st = r.attendanceBySession[s.id];
        return st ? ATT_SHORT[st] : "-";
      }),
      r.attendance.presentCount,
      r.attendance.lateCount,
      r.attendance.excusedCount,
      r.attendance.absentCount,
      r.excusedDatesText,
      r.absentDatesText,
      r.attendance.attendancePercent !== null
        ? r.attendance.attendancePercent
        : "-",
      r.attendance.totalRecorded === 0
        ? "ยังไม่มีข้อมูล"
        : r.attendance.isAtRisk
          ? "เสี่ยง มส."
          : "ปกติ",
    ];
    const added = wsAtt.addRow(vals);
    styleDataRow(added, idx % 2 === 1);

    // Increase row height gracefully if student has multiple excused/absent dates
    const maxDateLen = Math.max(
      r.excusedDatesText.length,
      r.absentDatesText.length
    );
    if (maxDateLen > 32) {
      const estLines = Math.ceil(maxDateLen / 28);
      added.height = Math.max(24, estLines * 18);
    }

    added.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    added.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
    added.getCell(3).alignment = { horizontal: "left", vertical: "middle" };
    for (let c = 4; c <= attHeaders.length; c += 1) {
      if (c === excusedColIdx || c === absentColIdx) {
        added.getCell(c).alignment = {
          horizontal: "left",
          vertical: "middle",
          wrapText: true,
        };
      } else {
        added.getCell(c).alignment = {
          horizontal: "center",
          vertical: "middle",
        };
      }
    }
  });

  wsAtt.getColumn(1).width = 8;
  wsAtt.getColumn(2).width = 14;
  wsAtt.getColumn(3).width = 28;
  for (let c = 4; c <= 3 + chronoSessions.length; c += 1) {
    wsAtt.getColumn(c).width = 9;
  }
  wsAtt.getColumn(excusedColIdx).width = 30;
  wsAtt.getColumn(absentColIdx).width = 30;
  wsAtt.getColumn(attHeaders.length - 1).width = 14;
  wsAtt.getColumn(attHeaders.length).width = 16;

  // =========================================================================
  // Sheet 3: สรุปผลการเรียน
  // =========================================================================
  const wsSummary = workbook.addWorksheet("สรุปผลการเรียน");
  wsSummary.addRow([
    `${report.schoolName} — สรุปผลการเรียนประจำภาคเรียน`,
  ]).font = { name: THAI_FONT, size: 18, bold: true };
  wsSummary.addRow([
    `ห้องเรียน: ${report.classroomName} | ภาคเรียนที่ ${report.semester}/${report.academicYear} | ครูผู้สอน: ${report.teacherName}`,
  ]).font = { name: THAI_FONT, size: 14 };
  wsSummary.addRow([]);

  const statHeader = wsSummary.addRow(["รายการสถิติ", "ค่าที่ได้"]);
  styleHeaderRow(statHeader);

  const statPairs: Array<[string, string | number]> = [
    ["จำนวนนักเรียนทั้งหมด (คน)", report.stats.totalStudents],
    ["คะแนนเฉลี่ยทั้งห้อง (Mean)", report.stats.meanScore],
    ["ส่วนเบี่ยงเบนมาตรฐาน (SD)", report.stats.sdScore],
    ["จำนวนผู้เรียนที่ได้เกรด 3 – 4 (คน)", report.stats.grade3To4Count],
    ["จำนวนผู้เรียนติด 0 / ร / มส. (คน)", report.stats.specialOrZeroCount],
    ["จำนวนผู้เรียนเสี่ยงเวลาเรียนต่ำกว่าเกณฑ์ (คน)", report.stats.atRiskAttendanceCount],
  ];

  statPairs.forEach(([k, v], i) => {
    const r = wsSummary.addRow([k, v]);
    styleDataRow(r, i % 2 === 1);
    r.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
  });

  wsSummary.addRow([]);
  const distHeader = wsSummary.addRow([
    "ระดับผลการเรียน (เกรด)",
    "จำนวนนักเรียน (คน)",
    "ร้อยละ (%)",
  ]);
  styleHeaderRow(distHeader);

  report.gradeDistribution.forEach((d, i) => {
    const r = wsSummary.addRow([d.grade, d.count, d.percent]);
    styleDataRow(r, i % 2 === 1);
    r.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    r.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
    r.getCell(3).alignment = { horizontal: "center", vertical: "middle" };
  });

  wsSummary.getColumn(1).width = 36;
  wsSummary.getColumn(2).width = 22;
  wsSummary.getColumn(3).width = 18;

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
