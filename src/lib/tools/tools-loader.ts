import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { MathToolRow } from "@/lib/tools/tools-helpers";

export async function getPublicTools(): Promise<{
  tools: MathToolRow[];
  migrationPending: boolean;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("math_additional_tools")
    .select("*")
    .eq("is_visible", true)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  return {
    tools: data ?? [],
    migrationPending: error?.code === "42P01",
  };
}

export async function getAdminTools(): Promise<{
  tools: MathToolRow[];
  migrationPending: boolean;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("math_additional_tools")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  return {
    tools: data ?? [],
    migrationPending: error?.code === "42P01",
  };
}
