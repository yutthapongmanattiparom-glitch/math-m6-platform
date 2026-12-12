import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_TEAM_CONTENT,
  normalizeTeamContentRow,
  type TeamPageContentData,
} from "@/lib/team/team-helpers";

export {
  DEFAULT_TEAM_CONTENT,
  TEAM_CATEGORY_LABELS,
  getMemberInitials,
  getSafeMediaUrl,
  type TeamConceptItem,
  type TeamMemberCategory,
  type TeamMemberItem,
  type TeamPageContentData,
} from "@/lib/team/team-helpers";

export async function getPublicTeamData(): Promise<{
  content: TeamPageContentData;
  migrationPending: boolean;
}> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("team_page_content")
    .select("*")
    .eq("key", "default")
    .maybeSingle();

  const migrationPending = Boolean(
    error?.code === "42P01" || error?.code === "PGRST205"
  );

  if (error && !migrationPending) {
    console.error("[getPublicTeamData] Error:", error);
  }

  return {
    content: data ? normalizeTeamContentRow(data) : DEFAULT_TEAM_CONTENT,
    migrationPending,
  };
}

export async function getAdminTeamData(): Promise<{
  content: TeamPageContentData;
  migrationPending: boolean;
}> {
  return getPublicTeamData();
}
