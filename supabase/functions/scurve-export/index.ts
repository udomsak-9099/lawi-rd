// scurve-export — returns S-Curve data (planned vs actual cumulative %) for a project.
// Calls SQL functions scurve_planned(project_id, baseline_id) and scurve_actual(project_id).

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );

  const url = new URL(req.url);
  const project_id = url.searchParams.get("project_id");
  const baseline_id = url.searchParams.get("baseline_id");
  if (!project_id) return new Response("project_id required", { status: 400 });

  const [planned, actual] = await Promise.all([
    baseline_id
      ? supabase.rpc("scurve_planned", { p_project_id: project_id, p_baseline_id: baseline_id })
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("scurve_actual", { p_project_id: project_id }),
  ]);

  if (planned.error || actual.error) {
    return new Response(JSON.stringify({
      error: planned.error?.message ?? actual.error?.message,
    }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  return new Response(JSON.stringify({
    planned: planned.data ?? [],
    actual: actual.data ?? [],
  }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
