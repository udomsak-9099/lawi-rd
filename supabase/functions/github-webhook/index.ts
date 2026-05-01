// github-webhook — receives push/release/pull_request events for paper-linked repos.
// Verifies HMAC-SHA256 signature with X-Hub-Signature-256 against GITHUB_WEBHOOK_SECRET.
//
// TODO Phase 5:
//   - on push: append commit metadata to paper_status_history
//   - on release: tag-based lock of MATLAB script SHA for reproducibility
//   - on PR merged: optional auto-rerun of associated matlab_jobs

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";

async function verifySignature(payload: string, signature: string | null) {
  if (!signature) return false;
  const secret = Deno.env.get("GITHUB_WEBHOOK_SECRET");
  if (!secret) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  const expected = "sha256=" +
    [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return signature === expected;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const payload = await req.text();
  const ok = await verifySignature(payload, req.headers.get("x-hub-signature-256"));
  if (!ok) return new Response("invalid signature", { status: 401 });

  const event = req.headers.get("x-github-event");
  // TODO: route on event type
  return new Response(JSON.stringify({ ok: true, event, stub: true }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
