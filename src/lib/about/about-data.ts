import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_ABOUT_SETTINGS,
  type AboutFaqRow,
  type AboutPageSettingsRow,
  type AboutTeacherProfileRow,
} from "@/lib/about/about-helpers";

export {
  DEFAULT_ABOUT_SETTINGS,
  getSafeExternalUrl,
  getTeacherAvatarSrc,
  getTeacherInitials,
  type AboutFaqRow,
  type AboutPageSettingsRow,
  type AboutTeacherProfileRow,
} from "@/lib/about/about-helpers";

export async function getPublicAboutData(): Promise<{
  settings: AboutPageSettingsRow;
  teachers: AboutTeacherProfileRow[];
  faqs: AboutFaqRow[];
  migrationPending: boolean;
}> {
  const supabase = await createClient();

  const [settingsRes, teachersRes, faqsRes] = await Promise.all([
    supabase
      .from("about_page_settings")
      .select("*")
      .eq("key", "default")
      .maybeSingle(),
    supabase
      .from("about_teacher_profiles")
      .select("*")
      .eq("is_visible", true)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("about_faqs")
      .select("*")
      .eq("is_visible", true)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  const migrationPending = Boolean(
    settingsRes.error?.code === "42P01" ||
      teachersRes.error?.code === "42P01" ||
      faqsRes.error?.code === "42P01"
  );

  return {
    settings: settingsRes.data ?? DEFAULT_ABOUT_SETTINGS,
    teachers: teachersRes.data ?? [],
    faqs: faqsRes.data ?? [],
    migrationPending,
  };
}

export async function getAdminAboutData(): Promise<{
  settings: AboutPageSettingsRow;
  teachers: AboutTeacherProfileRow[];
  faqs: AboutFaqRow[];
  migrationPending: boolean;
}> {
  const supabase = await createClient();

  const [settingsRes, teachersRes, faqsRes] = await Promise.all([
    supabase
      .from("about_page_settings")
      .select("*")
      .eq("key", "default")
      .maybeSingle(),
    supabase
      .from("about_teacher_profiles")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("about_faqs")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  const migrationPending = Boolean(
    settingsRes.error?.code === "42P01" ||
      teachersRes.error?.code === "42P01" ||
      faqsRes.error?.code === "42P01"
  );

  return {
    settings: settingsRes.data ?? DEFAULT_ABOUT_SETTINGS,
    teachers: teachersRes.data ?? [],
    faqs: faqsRes.data ?? [],
    migrationPending,
  };
}
