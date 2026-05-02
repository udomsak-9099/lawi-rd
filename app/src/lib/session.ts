// Active "viewing as" user — controls visibility filters across the app.
// Default = "me" (Udomsak Kaewsiri / EIC) who can see everything.
// Used so we can demo permission rules in the frontend mock without a backend.

import { create } from "zustand";
import { users, programmes, type User, type Paper, type Book } from "./mock";
import { useDataStore } from "./store";

type SessionState = {
  userId: string;
  setUserId: (id: string) => void;
};

export const useSession = create<SessionState>((set) => ({
  userId: "me",
  setUserId: (id) => set({ userId: id }),
}));

// Dev hook so we can switch persona from devtools / preview eval.
if (typeof window !== "undefined") {
  (window as any).__lawiSetUser = (id: string) => useSession.getState().setUserId(id);
  (window as any).__lawiGetUser = () => useSession.getState().userId;
}

export const useCurrentUser = (): User => {
  const { userId } = useSession();
  return users.find((u) => u.id === userId) ?? users[0];
};

// ─── Permission rules ──────────────────────────────────────────────────────
// EIC (and admin) sees every paper and book. Anyone else sees only items
// where they are listed as author / editor / contributor.

export const isEic = (user: User) => user.role === "eic" || user.role === "admin";

export const canSeePaper = (user: User, paper: Paper) =>
  isEic(user) || paper.authors.some((a) => a.user_id === user.id);

export const canSeeBook = (user: User, book: Book) =>
  isEic(user) ||
  book.editor_ids.includes(user.id) ||
  book.contributor_ids.includes(user.id);

export const visiblePapers = (user: User) => useDataStore.getState().papers.filter((p) => canSeePaper(user, p));
export const visibleBooks  = (user: User) => useDataStore.getState().books.filter((b) => canSeeBook(user, b));

export const visibleProgrammes = (user: User) => {
  if (isEic(user)) return programmes;
  const visible = new Set<string>();
  visiblePapers(user).forEach((p) => visible.add(p.project_id));
  visibleBooks(user).forEach((b) => visible.add(b.project_id));
  return programmes.filter((p) => visible.has(p.id));
};
