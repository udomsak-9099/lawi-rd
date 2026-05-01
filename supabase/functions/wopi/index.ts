// wopi — OnlyOffice / WOPI handler for Word real-time co-editing.
//
// Flow:
//   1. App requests signed JWT for a documents.id
//   2. OnlyOffice loads file via signed Storage URL embedded in JWT
//   3. On save, OnlyOffice POSTs back here → upload new version to Storage,
//      bump documents.version, mark old version is_current=false.
//
// JWT signing: HMAC SHA-256 with OnlyOffice secret (env: ONLYOFFICE_JWT_SECRET).
// WOPI spec: https://api.onlyoffice.com/editors/integration/wopi
//
// TODO Phase 2:
//   - sign JWT { document: { url, key, fileType, title }, editorConfig: { user, callbackUrl } }
//   - implement /callback handler for status codes 0..7 (saved, force-save, error, etc.)

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";

serve((req) =>
  req.method === "OPTIONS"
    ? new Response("ok", { headers: corsHeaders })
    : new Response(JSON.stringify({ ok: true, stub: "wopi" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
);
