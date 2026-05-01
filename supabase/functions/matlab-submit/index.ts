// matlab-submit — accept a MATLAB job request and enqueue it for the worker.
//
// Body: { paper_id, script_document_id?, script_github_sha?, inputs }
// Action:
//   1. validate user has access to paper
//   2. insert matlab_jobs row (status=queued)
//   3. push job onto Redis queue (BullMQ-compatible)
//   4. return job id; client subscribes via Realtime to matlab_jobs row
//
// Worker (separate VM): pulls job, downloads script + inputs from Storage,
// runs MATLAB Engine, uploads outputs, updates matlab_jobs row.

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

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const { paper_id, script_document_id, script_github_sha, inputs } = await req.json();

  const { data, error } = await supabase
    .from("matlab_jobs")
    .insert({
      paper_id,
      script_document_id,
      script_github_sha,
      inputs,
      submitted_by: user.id,
      status: "queued",
    })
    .select("id")
    .single();

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // TODO Phase 4: push onto Redis queue
  // await redis.lpush("matlab-jobs", JSON.stringify({ jobId: data.id }));

  return new Response(JSON.stringify({ job_id: data.id }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
