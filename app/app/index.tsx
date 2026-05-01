import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { supabase } from "@/lib/supabase";

export default function Entry() {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setAuthed(!!data.session));
    const sub = supabase.auth.onAuthStateChange((_e, s) => setAuthed(!!s));
    return () => { sub.data.subscription.unsubscribe(); };
  }, []);

  if (authed === null) return null;
  return <Redirect href={authed ? "/(app)" : "/(auth)/login"} />;
}
