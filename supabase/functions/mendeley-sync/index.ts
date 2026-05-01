// mendeley-sync — secondary citation manager, kept in lockstep with Zotero.
// Mendeley API: https://dev.mendeley.com/  (OAuth2)
// Treat Mendeley as a write-mirror of Zotero. Zotero is source of truth on conflict.
//
// TODO Phase 3:
//   1. OAuth2 PKCE flow → store refresh token (encrypted) in profiles.mendeley_refresh_token
//   2. On bib_item insert/update with zotero_key, also POST/PATCH to Mendeley /documents
//   3. On Mendeley pull (low priority), match by DOI then merge into bib_items

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";

serve((req) =>
  req.method === "OPTIONS"
    ? new Response("ok", { headers: corsHeaders })
    : new Response(JSON.stringify({ ok: true, stub: "mendeley-sync" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
);
