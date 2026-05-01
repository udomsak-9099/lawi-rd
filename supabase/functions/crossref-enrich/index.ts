// crossref-enrich — given a DOI, fetch metadata from Crossref and upsert into bib_items.
// API: https://api.crossref.org/works/{doi}  (no auth; polite pool with email param)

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

  const { doi } = await req.json();
  if (!doi) return new Response("doi required", { status: 400 });

  const r = await fetch(
    `https://api.crossref.org/works/${encodeURIComponent(doi)}` +
      `?mailto=${Deno.env.get("CROSSREF_CONTACT_EMAIL") ?? "lawi@example.org"}`,
  );
  if (!r.ok) return new Response("crossref lookup failed", { status: 502 });

  const json = await r.json();
  const m = json.message;
  const item = {
    doi,
    title: m.title?.[0] ?? "",
    authors: m.author ?? [],
    year: m.issued?.["date-parts"]?.[0]?.[0],
    journal: m["container-title"]?.[0],
    volume: m.volume,
    issue: m.issue,
    pages: m.page,
    url: m.URL,
    abstract: m.abstract,
  };

  const { data, error } = await supabase
    .from("bib_items")
    .upsert(item, { onConflict: "doi" })
    .select()
    .single();

  if (error) return new Response(error.message, { status: 400 });
  return new Response(JSON.stringify(data), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
