export type UserRole = "admin" | "teacher" | "student";
export type MathTrack = "core" | "additional";
export type SkillDimension = "calculation" | "conceptual" | "application";
export type QuestionType = "mcq" | "short" | "subjective";
export type AssessmentMode = "diagnostic" | "practice" | "exam";
export type SubmissionStatus = "in_progress" | "submitted" | "ai_graded" | "verified";
export type EnrollmentStatus = "active" | "dropped";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type SchoolRow = {
  id: string;
  name: string;
  code: string;
  plan_tier: string;
  settings_json: Json;
  created_at: string;
  updated_at: string;
};

export type ProfileRow = {
  id: string;
  school_id: string;
  role: UserRole;
  email: string;
  full_name: string;
  student_no: string | null;
  grade_level: string | null;
  room_no: string | null;
  classroom_seat_no: number | null;
  created_at: string;
  updated_at: string;
};

export type ClassroomRow = {
  id: string;
  school_id: string;
  teacher_id: string;
  name: string;
  academic_year: number;
  semester: number;
  join_code: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
};

export type ClassroomEnrollmentRow = {
  classroom_id: string;
  student_id: string;
  seat_no: number | null;
  status: EnrollmentStatus;
  enrolled_at: string;
};

export type Database = {
  public: {
    Tables: {
      schools: {
        Row: SchoolRow;
        Insert: {
          id?: string;
          name: string;
          code: string;
          plan_tier?: string;
          settings_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string;
          plan_tier?: string;
          settings_json?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          school_id: string;
          role?: UserRole;
          email: string;
          full_name: string;
          student_no?: string | null;
          grade_level?: string | null;
          room_no?: string | null;
          classroom_seat_no?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          school_id?: string;
          role?: UserRole;
          email?: string;
          full_name?: string;
          student_no?: string | null;
          grade_level?: string | null;
          room_no?: string | null;
          classroom_seat_no?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey";
            columns: ["school_id"];
            referencedRelation: "schools";
            referencedColumns: ["id"];
          }
        ];
      };
      classrooms: {
        Row: ClassroomRow;
        Insert: {
          id?: string;
          school_id: string;
          teacher_id: string;
          name: string;
          academic_year: number;
          semester: number;
          join_code: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          school_id?: string;
          teacher_id?: string;
          name?: string;
          academic_year?: number;
          semester?: number;
          join_code?: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classrooms_school_id_fkey";
            columns: ["school_id"];
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "classrooms_teacher_id_fkey";
            columns: ["teacher_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      classroom_enrollments: {
        Row: ClassroomEnrollmentRow;
        Insert: {
          classroom_id: string;
          student_id: string;
          seat_no?: number | null;
          status?: EnrollmentStatus;
          enrolled_at?: string;
        };
        Update: {
          classroom_id?: string;
          student_id?: string;
          seat_no?: number | null;
          status?: EnrollmentStatus;
          enrolled_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classroom_enrollments_classroom_id_fkey";
            columns: ["classroom_id"];
            referencedRelation: "classrooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "classroom_enrollments_student_id_fkey";
            columns: ["student_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      join_classroom_by_code: {
        Args: {
          p_join_code: string;
        };
        Returns: string;
      };
    };
    Enums: {
      user_role: UserRole;
      math_track: MathTrack;
      skill_dimension: SkillDimension;
      question_type: QuestionType;
      assessment_mode: AssessmentMode;
      submission_status: SubmissionStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
