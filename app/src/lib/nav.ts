// Navigate "back" to a known parent route. We always navigate explicitly
// rather than relying on router.back() because on web the browser history
// can include unrelated routes from earlier in the session, which makes
// "back" land on whatever page the user happened to view before — not on
// the list the user expects (e.g. clicking Back from a paper detail then
// ending up on Books because that was the previously visited tab).
import { router } from "expo-router";

export function safeBack(fallback: string) {
  router.replace(fallback as any);
}
