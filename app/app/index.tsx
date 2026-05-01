import { Redirect } from "expo-router";

// Frontend-only mode (no backend wired up yet) — go straight to app shell.
// When auth is wired, restore the session check that was here previously.
export default function Entry() {
  return <Redirect href="/(app)/dashboard" />;
}
