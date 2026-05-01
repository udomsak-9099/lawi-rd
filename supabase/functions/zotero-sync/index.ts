// zotero-sync — bidirectional sync with Zotero (primary citation manager).
// Triggered by: cron (every 15 min) for pull, on user citation add for push.
//
// TODO Phase 3:
//   1. Pull: GET /users/{userID}/items?since={lastVersion}
//   2. Upsert into bib_items keyed by zotero_key
//   3. Push: POST /users/{userID}/items when new bib_item.added_by = self
//   4. After Zotero sync, mirror to Mendeley via mendeley-sync function
//
// API: https://www.zotero.org/support/dev/web_api/v3/start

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

  const body = await req.json().catch(() => ({}));
  const direction = body.direction ?? "pull";

  // Stub — implement in Phase 3
  return new Response(
    JSON.stringify({ ok: true, stub: true, direction, user: user.id }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
