import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  computeStudentAttendanceSummary,
  DEFAULT_ATTENDANCE_CONFIG,
} from "@/lib/classroom/attendance";
import type {
  AttendanceStatus,
  AvatarBaseCharacter,
  GamifiedAttendanceStatus,
  PointTransactionSourceType,
  ShopItemCategory,
  ShopItemRarity,
  UserRole,
} from "@/types/database";

export interface ShopItemModel {
  id: string;
  code: string;
  name: string;
  description: string | null;
  category: ShopItemCategory;
  rarity: ShopItemRarity;
  price: number;
  imageUrl: string;
  frontImageUrl: string | null;
  sortOrder: number;
}

export interface StudentAvatarState {
  baseCharacter: AvatarBaseCharacter;
  bgItemId: string | null;
  mountItemId: string | null;
  outfitItemId: string | null;
  hatItemId: string | null;
  accessoryItemId: string | null;
  petItemId: string | null;
}

export interface PointHistoryItem {
  id: string;
  amount: number;
  sourceType: PointTransactionSourceType;
  reason: string;
  createdAt: string;
}

export interface PendingAssignmentItem {
  id: string;
  classroomId: string;
  classroomName: string;
  title: string;
  dueAt: string | null;
  maxScore: number;
  isOverdue: boolean;
}

export interface AttendanceDotItem {
  id: string;
  date: string;
  periodNo: number;
  classroomName: string;
  status: GamifiedAttendanceStatus;
  topic: string | null;
  note: string | null;
}

export interface AcademicMetricSummary {
  attendancePercent: number | null;
  attendancePresent: number;
  attendanceLate: number;
  attendanceLeave: number;
  attendanceAbsent: number;
  attendanceTotal: number;
  formativeEarned: number;
  formativeMax: number;
  midtermEarned: number;
  midtermMax: number;
}

export interface StudentProfileDashboardData {
  student: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
    studentNo: string | null;
    gradeLevel: string | null;
    roomNo: string | null;
    seatNo: number | null;
  };
  migrationMissing: boolean;
  pointBalance: number;
  totalEarned: number;
  totalSpent: number;
  pointHistory: PointHistoryItem[];
  avatar: StudentAvatarState;
  ownedItemIds: string[];
  shopItems: ShopItemModel[];
  academic: AcademicMetricSummary;
  pendingAssignments: PendingAssignmentItem[];
  attendanceHistory: AttendanceDotItem[];
  classroomCount: number;
}

const DEFAULT_AVATAR: StudentAvatarState = {
  baseCharacter: "male",
  bgItemId: null,
  mountItemId: null,
  outfitItemId: null,
  hatItemId: null,
  accessoryItemId: null,
  petItemId: null,
};

export async function loadStudentProfileDashboard(): Promise<StudentProfileDashboardData | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, role, student_no, grade_level, room_no, classroom_seat_no"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return null;

  // Fetch gamification data & enrollments in parallel
  const [
    balanceRes,
    txRes,
    shopRes,
    invRes,
    avatarRes,
    enrollmentsRes,
  ] = await Promise.all([
    supabase
      .from("student_point_balances")
      .select("balance, total_earned, total_spent")
      .eq("student_id", user.id)
      .maybeSingle(),
    supabase
      .from("point_transactions")
      .select("id, amount, source_type, reason, created_at")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("shop_items")
      .select("*")
      .eq("is_active", true)
      .order("category", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("price", { ascending: true }),
    supabase
      .from("student_inventory")
      .select("item_id")
      .eq("student_id", user.id),
    supabase
      .from("student_avatars")
      .select("*")
      .eq("student_id", user.id)
      .maybeSingle(),
    supabase
      .from("classroom_enrollments")
      .select("classroom_id")
      .eq("student_id", user.id)
      .eq("status", "active"),
  ]);

  const migrationMissing = Boolean(
    shopRes.error &&
      (shopRes.error.code === "42P01" || shopRes.error.code === "PGRST205")
  );

  const shopItems: ShopItemModel[] = (shopRes.data ?? []).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    description: item.description,
    category: item.category,
    rarity: item.rarity,
    price: item.price,
    imageUrl: item.image_url,
    frontImageUrl: item.front_image_url,
    sortOrder: item.sort_order,
  }));

  const ownedItemIds = (invRes.data ?? []).map((row) => row.item_id);

  const avatar: StudentAvatarState = avatarRes.data
    ? {
        baseCharacter: avatarRes.data.base_character,
        bgItemId: avatarRes.data.bg_item_id,
        mountItemId: avatarRes.data.mount_item_id,
        outfitItemId: avatarRes.data.outfit_item_id,
        hatItemId: avatarRes.data.hat_item_id,
        accessoryItemId: avatarRes.data.accessory_item_id,
        petItemId: avatarRes.data.pet_item_id,
      }
    : DEFAULT_AVATAR;

  const pointHistory: PointHistoryItem[] = (txRes.data ?? []).map((tx) => ({
    id: tx.id,
    amount: tx.amount,
    sourceType: tx.source_type,
    reason: tx.reason,
    createdAt: tx.created_at,
  }));

  const classroomIds = (enrollmentsRes.data ?? []).map((e) => e.classroom_id);

  // Academic data across all enrolled active classrooms
  let classroomMap = new Map<string, string>();
  const pendingAssignments: PendingAssignmentItem[] = [];
  const attendanceDots: AttendanceDotItem[] = [];
  let formativeEarned = 0;
  let formativeMax = 0;
  let midtermEarned = 0;
  let midtermMax = 0;

  if (classroomIds.length > 0) {
    const [
      classroomsRes,
      cmsSessionsRes,
      cmsAttRes,
      v2AttRes,
      gradeItemsRes,
      studentScoresRes,
      assignmentsRes,
      submissionsRes,
    ] = await Promise.all([
      supabase
        .from("classrooms")
        .select("id, name, is_archived")
        .in("id", classroomIds)
        .eq("is_archived", false),
      supabase
        .from("classroom_attendance_sessions")
        .select("id, classroom_id, session_date, period_no, topic")
        .in("classroom_id", classroomIds)
        .order("session_date", { ascending: false })
        .order("period_no", { ascending: false }),
      supabase
        .from("classroom_attendance_records")
        .select("id, session_id, classroom_id, status, note")
        .in("classroom_id", classroomIds)
        .eq("student_id", user.id),
      supabase
        .from("attendance_records")
        .select("id, classroom_id, attendance_date, period_no, status, note")
        .in("classroom_id", classroomIds)
        .eq("student_id", user.id)
        .order("attendance_date", { ascending: false })
        .order("period_no", { ascending: false }),
      supabase
        .from("classroom_grade_items")
        .select("id, classroom_id, category_key, max_score")
        .in("classroom_id", classroomIds),
      supabase
        .from("classroom_student_scores")
        .select("grade_item_id, score")
        .in("classroom_id", classroomIds)
        .eq("student_id", user.id),
      supabase
        .from("classroom_assignments")
        .select("id, classroom_id, title, due_at, max_score")
        .in("classroom_id", classroomIds)
        .eq("is_published", true),
      supabase
        .from("classroom_assignment_submissions")
        .select("assignment_id, status")
        .in("classroom_id", classroomIds)
        .eq("student_id", user.id),
    ]);

    const activeClassrooms = classroomsRes.data ?? [];
    classroomMap = new Map(activeClassrooms.map((c) => [c.id, c.name]));

    // 1. Attendance merge (prefer classroom_attendance_records, include any extra attendance_records)
    const sessionById = new Map(
      (cmsSessionsRes.data ?? []).map((s) => [s.id, s])
    );
    const seenKeys = new Set<string>();

    for (const rec of cmsAttRes.data ?? []) {
      const session = sessionById.get(rec.session_id);
      if (!session) continue;
      const clsName = classroomMap.get(rec.classroom_id);
      if (!clsName) continue;
      const key = `${rec.classroom_id}:${session.session_date}:${session.period_no}`;
      seenKeys.add(key);
      attendanceDots.push({
        id: rec.id,
        date: session.session_date,
        periodNo: session.period_no,
        classroomName: clsName,
        status: rec.status === "excused" ? "leave" : rec.status,
        topic: session.topic,
        note: rec.note,
      });
    }

    for (const rec of v2AttRes.data ?? []) {
      const clsName = classroomMap.get(rec.classroom_id);
      if (!clsName) continue;
      const key = `${rec.classroom_id}:${rec.attendance_date}:${rec.period_no}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      attendanceDots.push({
        id: rec.id,
        date: rec.attendance_date,
        periodNo: rec.period_no,
        classroomName: clsName,
        status: rec.status,
        topic: null,
        note: rec.note,
      });
    }

    attendanceDots.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.periodNo - b.periodNo;
    });

    // 2. Scores: Formative (pre_midterm + pre_final + extra) vs Midterm (midterm)
    const scoreByItemId = new Map<string, number>();
    for (const s of studentScoresRes.data ?? []) {
      if (s.score !== null && s.score !== undefined) {
        scoreByItemId.set(s.grade_item_id, Number(s.score));
      }
    }

    for (const item of gradeItemsRes.data ?? []) {
      if (!classroomMap.has(item.classroom_id)) continue;
      const maxVal = Number(item.max_score) || 0;
      const earnedVal = scoreByItemId.get(item.id) ?? 0;

      if (
        item.category_key === "pre_midterm" ||
        item.category_key === "pre_final" ||
        item.category_key === "extra"
      ) {
        formativeMax += maxVal;
        formativeEarned += earnedVal;
      } else if (item.category_key === "midterm") {
        midtermMax += maxVal;
        midtermEarned += earnedVal;
      }
    }

    // 3. Pending Assignments (published & not yet submitted/graded/returned)
    const submittedAssignmentIds = new Set(
      (submissionsRes.data ?? [])
        .filter((s) => s.status !== "assigned")
        .map((s) => s.assignment_id)
    );

    const nowMs = Date.now();
    for (const a of assignmentsRes.data ?? []) {
      const clsName = classroomMap.get(a.classroom_id);
      if (!clsName) continue;
      if (submittedAssignmentIds.has(a.id)) continue;
      const dueMs = a.due_at ? new Date(a.due_at).getTime() : null;
      pendingAssignments.push({
        id: a.id,
        classroomId: a.classroom_id,
        classroomName: clsName,
        title: a.title,
        dueAt: a.due_at,
        maxScore: Number(a.max_score) || 0,
        isOverdue: dueMs !== null && !Number.isNaN(dueMs) && dueMs < nowMs,
      });
    }

    pendingAssignments.sort((a, b) => {
      if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt);
      if (a.dueAt) return -1;
      if (b.dueAt) return 1;
      return a.title.localeCompare(b.title);
    });
  }

  const statusesForSummary: AttendanceStatus[] = attendanceDots.map((d) =>
    d.status === "leave" ? "excused" : d.status
  );
  const attSummary = computeStudentAttendanceSummary(
    user.id,
    statusesForSummary,
    DEFAULT_ATTENDANCE_CONFIG
  );

  return {
    student: {
      id: profile.id,
      fullName: profile.full_name,
      email: profile.email,
      role: profile.role,
      studentNo: profile.student_no,
      gradeLevel: profile.grade_level,
      roomNo: profile.room_no,
      seatNo: profile.classroom_seat_no,
    },
    migrationMissing,
    pointBalance: balanceRes.data?.balance ?? 0,
    totalEarned: balanceRes.data?.total_earned ?? 0,
    totalSpent: balanceRes.data?.total_spent ?? 0,
    pointHistory,
    avatar,
    ownedItemIds,
    shopItems,
    academic: {
      attendancePercent: attSummary.attendancePercent,
      attendancePresent: attSummary.presentCount,
      attendanceLate: attSummary.lateCount,
      attendanceLeave: attSummary.excusedCount,
      attendanceAbsent: attSummary.absentCount,
      attendanceTotal: attSummary.totalRecorded,
      formativeEarned: Math.round(formativeEarned * 10) / 10,
      formativeMax: Math.round(formativeMax * 10) / 10,
      midtermEarned: Math.round(midtermEarned * 10) / 10,
      midtermMax: Math.round(midtermMax * 10) / 10,
    },
    pendingAssignments,
    attendanceHistory: attendanceDots,
    classroomCount: classroomMap.size,
  };
}
