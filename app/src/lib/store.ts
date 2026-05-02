// Mutable data store for the app. Uses zustand persist middleware to keep
// state in localStorage so refresh / reopen doesn't lose user edits.
//
// On first load the store is hydrated from the static mock data; from then
// on it's the source of truth. When a Supabase backend is wired up later,
// each mutation here gets a matching `supabase.from(...).insert/update`
// call — the rest of the app keeps reading via the same selectors.

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  papers as seedPapers,
  books as seedBooks,
  tasks as seedTasks,
  comments as seedComments,
  bookChapters as seedChapters,
  bibItems as seedBib,
  type Paper, type Book, type Task, type Comment, type BookChapter, type BibItem,
} from "./mock";

type State = {
  papers: Paper[];
  books: Book[];
  tasks: Task[];
  comments: Comment[];
  chapters: BookChapter[];
  bibItems: BibItem[];
};

type Actions = {
  // ── Comments ──────────────────────────────────────────────────
  addComment: (input: {
    paper_id?: string; book_id?: string; chapter_id?: string;
    author_id: string; body: string;
  }) => void;
  resolveComment: (id: string, resolved?: boolean) => void;
  deleteComment: (id: string) => void;

  // ── Papers ────────────────────────────────────────────────────
  addPaper: (input: Omit<Paper, "id" | "code"> & { code?: string }) => Paper;
  updatePaper: (id: string, patch: Partial<Paper>) => void;
  setPaperStage: (id: string, stage: Paper["stage"]) => void;
  setJournalStatus: (id: string, status: import("./mock").JournalStatus, note?: string) => void;
  recordSubmission: (id: string, input: { submission_id: string; submission_portal?: string; submitted_at?: string }) => void;
  deletePaper: (id: string) => void;

  // ── Books ─────────────────────────────────────────────────────
  addBook: (input: Omit<Book, "id" | "code"> & { code?: string }) => Book;
  updateBook: (id: string, patch: Partial<Book>) => void;
  deleteBook: (id: string) => void;

  // ── Tasks ─────────────────────────────────────────────────────
  addTask: (input: Omit<Task, "id">) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  setTaskProgress: (id: string, percent: number) => void;
  deleteTask: (id: string) => void;

  // ── Citations / bib_items ─────────────────────────────────────
  addBibItem: (input: Omit<BibItem, "id">) => BibItem;
  attachCitation: (paperId: string, bibItemId: string) => void;
  detachCitation: (paperId: string, bibItemId: string) => void;

  // ── Demo controls ─────────────────────────────────────────────
  resetDemoData: () => void;
};

const initialState: State = {
  papers: seedPapers,
  books: seedBooks,
  tasks: seedTasks,
  comments: seedComments,
  chapters: seedChapters,
  bibItems: seedBib,
};

const id = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const useDataStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Comments
      addComment: (input) => set((s) => ({
        comments: [
          ...s.comments,
          {
            id: id("c"),
            paper_id: input.paper_id,
            book_id: input.book_id,
            chapter_id: input.chapter_id,
            author_id: input.author_id,
            body: input.body,
            created_at: new Date().toISOString(),
            resolved: false,
          },
        ],
      })),
      resolveComment: (id, resolved = true) => set((s) => ({
        comments: s.comments.map((c) => c.id === id ? { ...c, resolved } : c),
      })),
      deleteComment: (id) => set((s) => ({
        comments: s.comments.filter((c) => c.id !== id),
      })),

      // Papers
      addPaper: (input) => {
        const code = input.code ?? `Paper-${(get().papers.length + 1).toString().padStart(2, "0")}-${input.lead_university}`;
        const paper: Paper = { ...input, id: id("p"), code, updated_at: new Date().toISOString() };
        set((s) => ({ papers: [...s.papers, paper] }));
        return paper;
      },
      updatePaper: (id, patch) => set((s) => ({
        papers: s.papers.map((p) => p.id === id ? { ...p, ...patch, updated_at: new Date().toISOString() } : p),
      })),
      setPaperStage: (id, stage) => set((s) => ({
        papers: s.papers.map((p) => {
          if (p.id !== id) return p;
          // When advancing to 'submitted', auto-seed journal_status so the
          // submission tracker is meaningful right away.
          const nextJournal: Partial<Paper> =
            stage === "submitted" && !p.journal_status
              ? { journal_status: "submitted_initial", submitted_at: p.submitted_at ?? new Date().toISOString() }
              : {};
          return { ...p, stage, ...nextJournal, updated_at: new Date().toISOString() };
        }),
      })),
      setJournalStatus: (id, status, note) => set((s) => ({
        papers: s.papers.map((p) => {
          if (p.id !== id) return p;
          // Terminal statuses also flip the high-level stage so dashboards stay correct.
          let stage: Paper["stage"] = p.stage;
          if (status === "accepted") stage = "accepted";
          else if (status === "published") stage = "published";
          else if (status === "declined") stage = "rejected";
          // Transition to / from 'submitted' bucket when status implies an active submission
          else if (
            status === "submitted_initial" || status === "with_editor" ||
            status === "under_review" || status === "decision_pending" ||
            status === "in_production"
          ) stage = "submitted";
          return {
            ...p,
            journal_status: status,
            decision_note: note ?? p.decision_note,
            decision_at: ["revision_requested", "accepted", "declined", "decision_pending"].includes(status)
              ? new Date().toISOString() : p.decision_at,
            stage,
            updated_at: new Date().toISOString(),
          };
        }),
      })),
      recordSubmission: (id, input) => set((s) => ({
        papers: s.papers.map((p) => p.id === id
          ? { ...p, ...input, submitted_at: input.submitted_at ?? new Date().toISOString(),
              journal_status: p.journal_status ?? "submitted_initial",
              stage: p.stage === "final" ? "submitted" : p.stage,
              updated_at: new Date().toISOString() }
          : p),
      })),
      deletePaper: (id) => set((s) => ({
        papers: s.papers.filter((p) => p.id !== id),
        comments: s.comments.filter((c) => c.paper_id !== id),
      })),

      // Books
      addBook: (input) => {
        const code = input.code ?? `Book-${(get().books.length + 1).toString().padStart(2, "0")}`;
        const book: Book = { ...input, id: id("bk"), code, updated_at: new Date().toISOString() };
        set((s) => ({ books: [...s.books, book] }));
        return book;
      },
      updateBook: (id, patch) => set((s) => ({
        books: s.books.map((b) => b.id === id ? { ...b, ...patch, updated_at: new Date().toISOString() } : b),
      })),
      deleteBook: (id) => set((s) => ({
        books: s.books.filter((b) => b.id !== id),
        comments: s.comments.filter((c) => c.book_id !== id),
      })),

      // Tasks
      addTask: (input) => {
        const task: Task = { ...input, id: id("t") };
        set((s) => ({ tasks: [...s.tasks, task] }));
        return task;
      },
      updateTask: (id, patch) => set((s) => ({
        tasks: s.tasks.map((t) => t.id === id ? { ...t, ...patch } : t),
      })),
      setTaskProgress: (id, percent) => set((s) => ({
        tasks: s.tasks.map((t) => t.id === id ? { ...t, percent_complete: Math.max(0, Math.min(100, percent)) } : t),
      })),
      deleteTask: (id) => set((s) => ({
        tasks: s.tasks.filter((t) => t.id !== id),
      })),

      // Bib items
      addBibItem: (input) => {
        const item: BibItem = { ...input, id: id("b") };
        set((s) => ({ bibItems: [...s.bibItems, item] }));
        return item;
      },
      attachCitation: (paperId, bibItemId) => set((s) => ({
        papers: s.papers.map((p) => p.id === paperId
          ? { ...p, citation_ids: [...new Set([...(p.citation_ids ?? []), bibItemId])] }
          : p),
      })),
      detachCitation: (paperId, bibItemId) => set((s) => ({
        papers: s.papers.map((p) => p.id === paperId
          ? { ...p, citation_ids: (p.citation_ids ?? []).filter((b) => b !== bibItemId) }
          : p),
      })),

      // Demo
      resetDemoData: () => set({ ...initialState }),
    }),
    {
      name: "lawi-rd-data-v2",
      storage: createJSONStorage(() => {
        if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
        // RN: AsyncStorage would go here once we ship native; for the web preview
        // the in-memory shim is fine.
        return { getItem: () => null, setItem: () => {}, removeItem: () => {} } as any;
      }),
    },
  ),
);

// Convenience selectors that delegate to the store but match the shape the
// rest of the app already imports from ./mock.
export const usePapers = () => useDataStore((s) => s.papers);
export const useBooks = () => useDataStore((s) => s.books);
export const useTasks = () => useDataStore((s) => s.tasks);
export const useComments = () => useDataStore((s) => s.comments);
export const useBibItems = () => useDataStore((s) => s.bibItems);

if (typeof window !== "undefined") {
  // Dev hook: window.__lawiResetData() to nuke localStorage and reseed from mock
  (window as any).__lawiResetData = () => useDataStore.getState().resetDemoData();
}
