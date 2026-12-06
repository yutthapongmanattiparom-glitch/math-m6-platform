-- ============================================================================
-- Migration: Exam Proctoring, Anti-Cheat & Auto-Save Drafts
-- Target tables: public.assessments, public.submissions
-- Safe to run multiple times (idempotent)
-- ============================================================================

-- 1. Add proctoring controls to public.assessments (default false for backward compatibility)
ALTER TABLE public.assessments
  ADD COLUMN IF NOT EXISTS shuffle_questions BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS shuffle_choices BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS track_tab_switches BOOLEAN NOT NULL DEFAULT false;

-- Sync existing shuffle settings from config_json if present
UPDATE public.assessments
SET
  shuffle_questions = COALESCE((config_json->>'shuffle_questions')::boolean, false),
  shuffle_choices = COALESCE((config_json->>'shuffle_choices')::boolean, false)
WHERE config_json IS NOT NULL;

-- 2. Add tab-switch tracking & auto-save draft columns to public.submissions
ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS tab_switch_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tab_switch_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS draft_answers JSONB;
