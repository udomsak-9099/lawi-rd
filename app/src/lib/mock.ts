// Mock data layer — no backend required.
// All screens read from here while we build the UI. Swap to Supabase later
// by replacing useMock* hooks with real queries.

export type University = { id: string; code: string; name: string; country: string };
export type Publisher  = { id: string; code: string; name: string };
export type User       = { id: string; full_name: string; email: string; university_code: string; affiliations?: string[]; role: string; avatar_color: string };
export type ProjectRole =
  | "lead"        // หัวหน้าโครงการ (Project Lead / corresponding PI)
  | "advisor"     // อาจารย์ที่ปรึกษา (Advisor)
  | "co_pi"       // Co-Principal Investigator
  | "researcher"  // Researcher / co-author
  | "student"     // Student researcher
  | "external";   // External collaborator

export const projectRoleLabel: Record<ProjectRole, string> = {
  lead:       "Project Lead",
  advisor:    "Advisor",
  co_pi:      "Co-PI",
  researcher: "Researcher",
  student:    "Student",
  external:   "External",
};

export type Author = {
  user_id: string;
  project_role: ProjectRole;
  order: number;
  is_corresponding?: boolean;
};

export type FlowNodeBase = {
  icon?: string;          // Ionicons name
  description?: string;   // shown when the user expands the step
  inputs?: string[];      // bullet list of what goes in
  outputs?: string[];     // bullet list of what comes out
  related_equations?: string[];   // labels matching the equations array on the same section
  equations?: { group?: string; label?: string; expression: string }[];   // step-specific formulas
};
export type FlowNode =
  | (FlowNodeBase & { id: string; type: "start" | "end"; label: string })
  | (FlowNodeBase & { id: string; type: "process"; label: string })
  | (FlowNodeBase & { id: string; type: "subflow"; label: string; expansion: FlowNode[] })
  | (FlowNodeBase & { id: string; type: "decision"; label: string; criteria?: string[]; branches: { label: string; to: string; loop?: boolean }[] });

export type FlowDiagram = {
  title?: string;
  nodes: FlowNode[];   // ordered top→bottom; decision nodes use branches to redirect
};

export type PaperSection = {
  title: string;
  body?: string;
  items?: string[];
  equations?: { label: string; expression: string }[];
  highlights?: { label: string; value: string; unit?: string }[];
  flow?: FlowDiagram;
  source?: string;     // e.g. citation note "H. Ding et al."
};

// Journal-side workflow once the manuscript is submitted (mirrors Elsevier
// Editorial Manager / Springer Snapp folder names so the EIC can mirror the
// portal's status into the app and track turnaround.).
export type JournalStatus =
  | "submitted_initial"        // Submit New Manuscript clicked / file uploaded
  | "waiting_author_approval"  // PDF generated, author needs to approve before EIC release
  | "incomplete"               // missing files; portal sent back to author
  | "sent_back"                // editor sent back for fixes
  | "being_processed"          // editor assignment in progress
  | "with_editor"              // editor handling, has not yet sent to reviewers
  | "under_review"             // out with peer reviewers
  | "decision_pending"         // reviews are in, editor deciding
  | "revision_requested"       // major / minor revision required
  | "revising"                 // authors are revising
  | "resubmitted"              // revised manuscript uploaded back to portal
  | "accepted"                 // paper accepted
  | "in_production"            // typesetting / proofs / DOI minting
  | "production_completed"     // production finished, awaiting issue assignment
  | "published"                // live with DOI
  | "declined"                 // rejected by editor or after review
  | "withdrawn";               // author withdrew

export const journalStatusLabel: Record<JournalStatus, string> = {
  submitted_initial:       "Submitted",
  waiting_author_approval: "Waiting for author's approval",
  incomplete:              "Incomplete submission",
  sent_back:               "Sent back to author",
  being_processed:         "Being processed",
  with_editor:             "With editor",
  under_review:            "Under peer review",
  decision_pending:        "Decision pending",
  revision_requested:      "Revision requested",
  revising:                "Revising (in-house)",
  resubmitted:             "Resubmitted",
  accepted:                "Accepted",
  in_production:           "In production",
  production_completed:    "Production completed",
  published:               "Published",
  declined:                "Declined",
  withdrawn:               "Withdrawn",
};

// Forward / happy-path order used by the Submission Tracker UI.
export const JOURNAL_FLOW: JournalStatus[] = [
  "submitted_initial",
  "waiting_author_approval",
  "being_processed",
  "with_editor",
  "under_review",
  "decision_pending",
  "revision_requested",
  "revising",
  "resubmitted",
  "accepted",
  "in_production",
  "production_completed",
  "published",
];

export type Paper      = {
  id: string; code: string; title: string; lead_university: string;
  publisher_code: "elsevier" | "springer" | "mdpi" | "wiley";
  target_journal: string;
  stage: "outline" | "draft" | "review" | "revise" | "final" | "submitted" | "accepted" | "published" | "rejected";
  // Journal-portal tracking. Only meaningful once stage === 'submitted' and after.
  journal_status?: JournalStatus;
  submission_id?: string;            // Editorial Manager / Snapp manuscript ID
  submission_portal?: string;        // 'editorial-manager' | 'snapp' | etc.
  submitted_at?: string;             // ISO date the manuscript first hit the portal
  decision_at?: string;              // ISO date of latest editor decision
  decision_note?: string;            // free-text from editor (major revision etc.)
  github_repo_url?: string;
  abstract: string;
  keywords: string[];
  authors: Author[];
  project_id: string;
  updated_at: string;
  // Optional structured content (objectives, methodology, results, future work)
  sections?: PaperSection[];
  // Optional bibliographic / project-id metadata
  matric_no?: string;
  source_attachment?: string;   // path to original pptx/docx
  // Cited references (Vancouver order). IDs reference bib_items below.
  citation_ids?: string[];
  reference_style?: "vancouver" | "apa" | "ieee" | "harvard";
};

// Backward-compat helper for places that just need IDs.
export const authorIds = (p: Paper): string[] => p.authors.map((a) => a.user_id);

// Vancouver-style author list: surname + initial(s). 4+ authors → "Smith J, et al."
export function formatVancouverAuthors(authors: { family: string; given: string }[]): string {
  if (authors.length === 0) return "";
  const fmt = (a: { family: string; given: string }) => {
    const inits = a.given.split(/[\s.\-]+/).filter(Boolean).map((p) => p[0]).join("");
    return `${a.family} ${inits}`;
  };
  if (authors.length <= 3) return authors.map(fmt).join(", ");
  return `${fmt(authors[0])}, et al.`;
}
export type DocumentItem = {
  id: string; paper_id: string;
  category: "word" | "matlab" | "refs" | "figures" | "data" | "other";
  filename: string; size_bytes: number; version: number;
  uploaded_by: string; uploaded_at: string;
};
export type Comment = {
  id: string;
  paper_id?: string;
  book_id?: string;
  chapter_id?: string;
  author_id: string;
  body: string;
  created_at: string;
  resolved: boolean;
};
export type Task = {
  id: string; project_id: string; paper_id?: string;
  name: string;
  planned_start: string; planned_end: string;
  optimistic_days: number; most_likely_days: number; pessimistic_days: number;
  percent_complete: number; weight: number; assignee_id?: string;
  preds: { from: string; type: "FS" | "SS" | "FF" | "SF"; lag: number }[];
};
export type BookChapter = {
  id: string; book_id: string; number: number;
  title: string; lead_author_id: string;
  status: "outline" | "drafting" | "complete" | "in_review" | "final";
  page_count?: number;
  word_count?: number;
};
export type Book = {
  id: string; code: string; title: string; subtitle?: string;
  publisher_code: "elsevier" | "springer" | "mdpi" | "wiley";
  series?: string;
  stage: "outline" | "drafting" | "review" | "revise" | "final" | "submitted" | "in_press" | "published";
  isbn?: string;
  edition?: number;
  target_pages: number;
  abstract: string;
  keywords: string[];
  editor_ids: string[];
  contributor_ids: string[];
  project_id: string;
  cover_color: string;
  target_pubdate?: string;
  github_repo_url?: string;
  updated_at: string;
};

export type BibItem = {
  id: string; doi: string; title: string;
  authors: { family: string; given: string }[];
  year: number; journal: string; pdf?: boolean;
  in_zotero: boolean; in_mendeley: boolean;
};

export const universities: University[] = [
  { id: "u-um",    code: "UM",    name: "Universiti Malaya",                                  country: "MY" },
  { id: "u-kku",   code: "KKU",   name: "Khon Kaen University",                               country: "TH" },
  { id: "u-kmitl", code: "KMITL", name: "King Mongkut's Institute of Technology Ladkrabang",  country: "TH" },
  { id: "u-kmutt", code: "KMUTT", name: "King Mongkut's University of Technology Thonburi",   country: "TH" },
  { id: "u-psu",   code: "PSU",   name: "Prince of Songkla University",                       country: "TH" },
  { id: "u-utcc",  code: "UTCC",  name: "University of the Thai Chamber of Commerce",         country: "TH" },
  { id: "u-lawi",  code: "LAWI",  name: "LAWI Research Lab",                                  country: "TH" },
];

export const publishers: Publisher[] = [
  { id: "p-elsevier", code: "elsevier", name: "Elsevier" },
  { id: "p-springer", code: "springer", name: "Springer Nature" },
  { id: "p-mdpi",     code: "mdpi",     name: "MDPI" },
  { id: "p-wiley",    code: "wiley",    name: "Wiley" },
];

export const users: User[] = [
  { id: "me",  full_name: "Udomsak Kaewsiri",      email: "udomsak@lawi.org", university_code: "UTCC",  affiliations: ["LAWI", "CO2", "KKG"], role: "eic",        avatar_color: "#0a84ff" },
  { id: "u1",  full_name: "Poo Balan Ganesan",     email: "poo@um.edu.my",     university_code: "UM",    role: "pi",         avatar_color: "#ef4444" },
  { id: "u2",  full_name: "Tanakorn Wongwuttanasatian", email: "tanakorn@kku.ac.th", university_code: "KKU", role: "pi",   avatar_color: "#22c55e" },
  { id: "u3",  full_name: "Arkom Palamanit",       email: "arkom@psu.ac.th",   university_code: "PSU",   role: "pi",         avatar_color: "#f59e0b" },
  { id: "u4",  full_name: "Piyabutr Wanichpongpan",email: "piya@kmutt.ac.th",  university_code: "KMUTT", role: "pi",         avatar_color: "#a855f7" },
  { id: "u5",  full_name: "Montri Wiboonrat",  email: "montri@kmitl.ac.th",university_code: "KMITL", role: "pi",         avatar_color: "#ec4899" },
  { id: "u8",  full_name: "Krishnathas Piruthvi", email: "krishnathas@lawi.org", university_code: "LAWI", affiliations: ["CO2"], role: "researcher", avatar_color: "#06b6d4" },
  { id: "u9",  full_name: "Tee Mei Kee",          email: "teemei.kee@um.edu.my", university_code: "UM",   affiliations: ["WtE Modelling"], role: "student", avatar_color: "#6366f1" },
];

const project_ids = {
  "ai-biomass":    "prj-ai-biomass",
  "wte-boilers":   "prj-wte-boilers",
  "biofuels":      "prj-biofuels",
  "biomass-psu":   "prj-biomass-psu",
  "data-center":   "prj-data-center",
  "co2":           "prj-co2",
};

export const papers: Paper[] = [
  {
    id: "p-01", code: "Paper-01-UM", lead_university: "UM",
    title: "Mitigating Chlorine-Induced Tube Failures in Waste-to-Energy Boilers",
    publisher_code: "elsevier", target_journal: "Fuel",
    stage: "review",
    github_repo_url: "https://github.com/lawi/paper-01-chlorine",
    abstract: "Investigates corrosion mechanisms in MSW combustion and evaluates Inconel cladding strategies under high-Cl flue gas environments.",
    keywords: ["chlorine corrosion", "WTE boiler", "Inconel 625", "MSW"],
    journal_status: "under_review",
    submission_id: "FUEL-D-26-00148",
    submission_portal: "editorial-manager",
    submitted_at: "2026-03-12T09:00:00Z",
    authors: [
      { user_id: "me", project_role: "lead",       order: 1, is_corresponding: true },
      { user_id: "u1", project_role: "advisor",    order: 2 },
      { user_id: "u8", project_role: "researcher", order: 3 },
    ],
    project_id: project_ids["wte-boilers"], updated_at: "2026-04-28T09:30:00Z",
    reference_style: "vancouver",
    citation_ids: ["b1", "b9", "b14", "b16"],
  },
  {
    id: "p-02", code: "Paper-02-UM", lead_university: "UM",
    title: "Predictive Modeling of Tube Wall Thinning Using Hybrid CFD-ML",
    publisher_code: "elsevier", target_journal: "Applied Energy",
    stage: "draft",
    abstract: "Couples CFD simulation with gradient-boosted regression to forecast tube wall thinning over 5-year horizons.",
    keywords: ["CFD", "machine learning", "WTE", "predictive maintenance"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u1", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["wte-boilers"], updated_at: "2026-04-30T14:20:00Z",
  },
  {
    id: "p-03", code: "Paper-03-KKU", lead_university: "KKU",
    title: "Hybrid Digital Twin for Biomass Combustion Optimization",
    publisher_code: "springer", target_journal: "Renewable Energy",
    stage: "outline",
    github_repo_url: "https://github.com/lawi/paper-03-digital-twin",
    abstract: "Combines first-principles models with online sensor streams to maintain combustion efficiency across fuel variability.",
    keywords: ["digital twin", "biomass combustion", "Industry 4.0"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u2", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["ai-biomass"], updated_at: "2026-04-25T11:00:00Z",
  },
  {
    id: "p-04", code: "Paper-04-KKU", lead_university: "KKU",
    title: "Sustainable Aviation Fuel from Pyrolysis of Mixed Plastic Waste",
    publisher_code: "elsevier", target_journal: "Fuel Processing Technology",
    stage: "draft",
    abstract: "Catalytic pyrolysis route for jet-range hydrocarbons, with HDO upgrading and yield analysis under varied feedstock blends.",
    keywords: ["SAF", "pyrolysis", "plastic waste", "catalysis"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u2", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["biofuels"], updated_at: "2026-04-29T08:15:00Z",
  },
  {
    id: "p-05", code: "Paper-05-KMUTT", lead_university: "KMUTT",
    title: "Biogas Generation from Landfill Leachate via Two-Stage Anaerobic Digestion",
    publisher_code: "elsevier", target_journal: "Bioresource Technology",
    stage: "review",
    abstract: "Pilot-scale evaluation of leachate co-digestion with food waste; reports CH4 yield, VFA dynamics, and inhibitor thresholds.",
    keywords: ["biogas", "anaerobic digestion", "landfill leachate"],
    journal_status: "decision_pending",
    submission_id: "BITE-D-26-00742",
    submission_portal: "editorial-manager",
    submitted_at: "2026-02-20T08:30:00Z",
    decision_at: "2026-04-25T11:00:00Z",
    decision_note: "Reviewer 2 requests additional VFA data; awaiting editor's decision.",
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u4", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["biofuels"], updated_at: "2026-04-27T16:00:00Z",
  },
  {
    id: "p-06", code: "Paper-06-KKU", lead_university: "KKU",
    title: "Wood Pellet Quality Assurance via Real-Time NIR Spectroscopy",
    publisher_code: "springer", target_journal: "Biomass and Bioenergy",
    stage: "outline",
    abstract: "Online NIR-based moisture and ash prediction integrated with pellet mill PLC for closed-loop quality control.",
    keywords: ["wood pellet", "NIR", "process control"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u2", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["ai-biomass"], updated_at: "2026-04-22T10:45:00Z",
  },
  {
    id: "p-07", code: "Paper-07-PSU", lead_university: "PSU",
    title: "Powdered Activated Carbon from Tropical Biomass for Water Treatment",
    publisher_code: "elsevier", target_journal: "Journal of Cleaner Production",
    stage: "draft",
    abstract: "Optimizes KOH activation of palm kernel shell PAC; benchmarks adsorption capacity for emerging organic contaminants.",
    keywords: ["activated carbon", "palm kernel shell", "PAC", "water treatment"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u3", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["biomass-psu"], updated_at: "2026-04-26T13:20:00Z",
  },
  {
    id: "p-08", code: "Paper-08-PSU", lead_university: "PSU",
    title: "Biochar from Rubberwood for Soil Amendment and Carbon Sequestration",
    publisher_code: "elsevier", target_journal: "Biochar",
    stage: "outline",
    abstract: "LCA-coupled techno-economic analysis of biochar deployment in southern Thailand rubber plantations.",
    keywords: ["biochar", "carbon sequestration", "rubberwood", "LCA"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u3", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["biomass-psu"], updated_at: "2026-04-20T09:00:00Z",
  },
  {
    id: "p-09", code: "Paper-09-PSU", lead_university: "PSU",
    title: "Lime-Based Sorbents for Acid Gas Removal from Biomass Flue Gas",
    publisher_code: "springer", target_journal: "Environmental Science and Pollution Research",
    stage: "draft",
    abstract: "Hydrated lime injection performance for HCl/SO2 capture; characterises sorbent utilisation across temperature windows.",
    keywords: ["flue gas treatment", "hydrated lime", "acid gas"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u3", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["biomass-psu"], updated_at: "2026-04-24T15:10:00Z",
  },
  {
    id: "p-10", code: "Paper-10-KMITL", lead_university: "KMITL",
    title: "Energy-Efficient Cooling Strategies for Tropical Hyperscale Data Centers",
    publisher_code: "elsevier", target_journal: "Energy and Buildings",
    stage: "draft",
    github_repo_url: "https://github.com/lawi/paper-10-data-center",
    abstract: "Compares free-cooling, evaporative, and immersion cooling approaches for AI workloads in 30+°C ambient climates.",
    keywords: ["data center", "cooling", "PUE", "tropical climate"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u5", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["data-center"], updated_at: "2026-04-29T11:40:00Z",
  },
  {
    id: "p-11", code: "Paper-11-UM", lead_university: "UM",
    title: "AI-Driven Combustion Optimization in Biomass Power Plants",
    publisher_code: "elsevier", target_journal: "Applied Energy",
    stage: "review",
    github_repo_url: "https://github.com/lawi/paper-11-ai-combustion",
    abstract: "Reinforcement-learning controller for primary/secondary air ratio, demonstrating 3.2% efficiency gain in 18-MW plant.",
    keywords: ["reinforcement learning", "combustion control", "biomass"],
    journal_status: "with_editor",
    submission_id: "APEN-D-26-04521",
    submission_portal: "editorial-manager",
    submitted_at: "2026-04-22T14:00:00Z",
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u1", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["ai-biomass"], updated_at: "2026-04-30T18:05:00Z",
    reference_style: "vancouver",
    citation_ids: ["b2", "b11", "b9", "b16"],
  },
  {
    id: "p-12", code: "Paper-12-UM", lead_university: "UM",
    title: "AI Optimization of Biogas Production from Municipal Solid Waste",
    publisher_code: "springer", target_journal: "Waste Management",
    stage: "draft",
    abstract: "Bayesian-optimized digester operating parameters; ANN proxy model accelerates Monte Carlo uncertainty quantification.",
    keywords: ["biogas", "Bayesian optimization", "MSW", "ANN"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u1", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["biofuels"], updated_at: "2026-04-28T07:50:00Z",
  },
  {
    id: "p-13", code: "Paper-13-KMITL", lead_university: "KMITL",
    title: "SMR-Powered Data Centers: Techno-Economic Feasibility for Southeast Asia",
    publisher_code: "springer", target_journal: "Nuclear Engineering and Design",
    stage: "outline",
    abstract: "Evaluates pairing 300-MW SMR with hyperscale data centers; LCOE, regulatory pathway, and grid-isolation tradeoffs.",
    keywords: ["SMR", "data center", "techno-economic", "energy security"],
    authors: [
      { user_id: "me", project_role: "lead",    order: 1, is_corresponding: true },
      { user_id: "u5", project_role: "advisor", order: 2 },
    ],
    project_id: project_ids["data-center"], updated_at: "2026-04-21T14:30:00Z",
  },
  {
    id: "p-14", code: "Paper-14-LAWI", lead_university: "LAWI",
    title: "Mineralization-Based Carbon Capture from Cement Flue Gas",
    publisher_code: "elsevier", target_journal: "Chemical Engineering Journal",
    stage: "draft",
    github_repo_url: "https://github.com/lawi/paper-14-co2-mineral",
    abstract: "Direct mineralization of CO2 with calcium silicate slag at 80°C; reports kinetics, sequestration capacity, and downstream cement utilization.",
    keywords: ["CO2 capture", "mineralization", "cement", "decarbonization"],
    authors: [
      { user_id: "me", project_role: "lead",       order: 1, is_corresponding: true },
      { user_id: "u8", project_role: "researcher", order: 2 },
    ],
    project_id: project_ids["co2"], updated_at: "2026-04-30T10:00:00Z",
  },
  {
    id: "p-15", code: "Paper-15-LAWI", lead_university: "LAWI",
    title: "CO2-to-Methanol via Renewable Hydrogen: Techno-Economics for Tropical ASEAN",
    publisher_code: "springer", target_journal: "Applied Energy",
    stage: "outline",
    abstract: "Process simulation and LCOE analysis of CO2-to-MeOH plants powered by tropical solar and biomass hydrogen, benchmarking against grey methanol.",
    keywords: ["CO2 utilization", "methanol", "green hydrogen", "techno-economic"],
    authors: [
      { user_id: "me", project_role: "lead",       order: 1, is_corresponding: true },
      { user_id: "u8", project_role: "researcher", order: 2 },
    ],
    project_id: project_ids["co2"], updated_at: "2026-04-26T09:30:00Z",
  },
  {
    id: "p-16", code: "Paper-16-UM", lead_university: "UM",
    title: "Physical-Chemical Modelling and Uncertainty Quantification of Moving-Grate Municipal Solid Waste Incineration for the Nonthaburi WtE Plant, Thailand",
    publisher_code: "elsevier", target_journal: "Applied Energy",
    stage: "outline",
    abstract:
      "Develops a control-oriented, physics-based MIMO dynamic model with an integrated uncertainty quantification (UQ) layer for the four-zone moving-grate combustion process at the Nonthaburi WtE plant. The model couples thermodynamic, mass-balance, heat-transfer, and chemical-kinetic sub-models, is implemented and validated in MATLAB/Simulink, and is exercised over the operating envelope through Latin Hypercube Sampling. A digital-twin prototype is then constructed on top of the validated model to demonstrate real-time combustion prediction (efficiency, flue-gas O2, furnace temperature, steam flow) and operational optimization tuned to tropical MSW characteristics.",
    keywords: [
      "moving grate incineration", "MSW", "Waste-to-Energy", "digital twin",
      "uncertainty quantification", "MIMO model", "Latin Hypercube Sampling",
      "MATLAB/Simulink", "Nonthaburi", "tropical MSW",
    ],
    authors: [
      { user_id: "u9", project_role: "student", order: 1 },                          // Tee Mei Kee — first author / student researcher
      { user_id: "me", project_role: "lead",    order: 2 },                          // Udomsak — Project Lead (LAWI/UTCC sponsor of Nonthaburi WtE work)
      { user_id: "u1", project_role: "advisor", order: 3, is_corresponding: true },  // Poo Balan — Advisor (lecturer per pptx) + corresponding
    ],
    project_id: project_ids["wte-boilers"], updated_at: "2026-05-01T08:00:00Z",
    matric_no: "24207057",
    source_attachment: "24207057_TeeMeiKee.pptx",
    reference_style: "vancouver",
    citation_ids: [],   // pptx did not specify references yet — section kept as a placeholder
    sections: [
      {
        title: "Introduction",
        body:
          "Municipal Solid Waste (MSW) generation is increasing rapidly, creating demand for a robust Waste-to-Energy (WtE) management system to handle the growing load. A digital twin — a real-time virtual replica of a physical system that simulates and predicts the outcome of MSW incineration plants — serves as the foundation for that management system.",
      },
      {
        title: "Problem Statement",
        items: [
          "Lack of a control-oriented physics-based model calibrated for tropical MSW characteristics: existing CFD models are too computationally expensive for real-time control, and data-driven models lack physical interpretability.",
          "Absence of an integrated digital-twin framework: no vendor currently offers a unified solution that combines a physics-based MIMO model, an uncertainty-quantification (UQ) layer, and digital-twin development into a single cohesive framework for moving-grate MSW incineration.",
        ],
      },
      {
        title: "Objectives",
        items: [
          "Develop the governing equations and a MIMO dynamic framework for the four-zone moving-grate combustion process, incorporating thermodynamic, mass-balance, heat-transfer, and chemical-kinetic sub-models.",
          "Implement and validate the physics-based dynamic model in MATLAB/Simulink, generating a simulation dataset through systematic variation of operating parameters via Latin Hypercube Sampling.",
          "Construct a digital-twin prototype integrating the validated physics-based model and the uncertainty-quantification layer, demonstrating its capability for combustion prediction and operational optimization at the Nonthaburi WtE Plant.",
        ],
      },
      {
        title: "Methodology",
        body:
          "A four-zone moving-grate model is built up from first principles. Mass and energy balances are written for each zone; chemical kinetics describe drying, devolatilization, char combustion, and gas-phase reactions. The MIMO dynamic system is integrated in MATLAB/Simulink. Latin Hypercube Sampling drives parametric sweeps over the operating envelope to generate the simulation dataset used for validation and UQ.",
        flow: {
          nodes: [
            {
              id: "start", type: "start", label: "Start", icon: "play-circle",
              description: "Begin the methodology pipeline. Inputs include plant geometry, fuel composition, and target operating point.",
            },
            {
              id: "physico", type: "subflow", label: "Construction of physicochemical model",
              icon: "construct", description: "Build the four-zone moving-grate physicochemical model from first principles. Tap Zoom in to see the inner steps.",
              expansion: [
                { id: "ss", type: "start", label: "Start", icon: "play-circle" },
                {
                  id: "mb", type: "process", label: "Material Balance Construction",
                  icon: "swap-vertical-outline",
                  description: "Write per-zone, per-species mass balances for drying, devolatilization, char combustion, and gas-phase reactions. Reaction rates follow Arrhenius kinetics; the stoichiometry below is taken from the source pptx.",
                  inputs:  ["Fuel feed rate", "Primary / secondary air", "Moisture / volatile content"],
                  outputs: ["Per-zone species hold-up", "Volatile and char yields", "Flue-gas composition"],
                  related_equations: ["Material balance", "Flue-gas O₂"],
                  equations: [
                    {
                      group: "Mass balance",
                      expression: "m_i(t) = m_i(t − 1) + dm_i(t − 1)",
                    },
                    {
                      group: "Rate equation",
                      label: "Arrhenius",
                      expression: "k_i = A_i · exp( − E_{A,i} / R T )",
                    },
                    {
                      group: "Chemical Equation",
                      label: "Devolatilisation — partial oxidation",
                      expression:
                        "C_a H_b O_c + (3a/4 − 3b/16 − c/2) O₂  →  (a/2 − b/8) CO₂ + (a/2 − b/8) CO + (b/4) CH₄",
                    },
                    {
                      group: "Chemical Equation",
                      label: "Volatile combustion",
                      expression:
                        "(a/2 − b/8) CO + (b/4) CH₄ + (a/4 + 7b/16) O₂  →  (a/2 + b/8) CO₂ + (b/2) H₂O",
                    },
                    {
                      group: "Chemical Equation",
                      label: "Char partial oxidation",
                      expression: "C + (2/3) O₂  →  (1/3) CO₂ + (2/3) CO",
                    },
                    {
                      group: "Chemical Equation",
                      label: "CO oxidation",
                      expression: "(2/3) CO + (1/3) O₂  →  (2/3) CO₂",
                    },
                  ],
                },
                {
                  id: "eb", type: "process", label: "Energy Balance Construction",
                  icon: "flame-outline",
                  description: "Couple the species balances to thermal energy balances. The total input heat is decomposed into net calorific value of fuel and the sensible enthalpy of primary/secondary air; the output heat is decomposed into useful steam, dissipated heat, incomplete combustion, slag loss, and flue-gas loss.",
                  inputs:  ["Fuel LHV (q_ncv)", "Primary / secondary air enthalpy", "Wall radiation"],
                  outputs: ["Total input heat Q_in(t)", "Total output heat Q_out(t)", "Per-channel loss breakdown"],
                  related_equations: ["Energy balance — input heat", "Energy balance — output heat", "Furnace temperature"],
                  equations: [
                    {
                      group: "Input heat",
                      label: "Total input heat",
                      expression: "Q_in(t) = Q_ncv(t) + Q_air,I(t) + Q_air,II(t)",
                    },
                    {
                      group: "Input heat",
                      label: "Net calorific contribution",
                      expression: "Q_ncv(t) = m_A,in(t) · q_ncv(t)",
                    },
                    {
                      group: "Input heat",
                      label: "Primary air enthalpy",
                      expression: "Q_air,I(t)  = u_air,I(t) · ( c_out,I(t)·T_out,I(t) − c_in,I(t)·T_in,I(t) )",
                    },
                    {
                      group: "Input heat",
                      label: "Secondary air enthalpy",
                      expression: "Q_air,II(t) = u_air,II(t) · ( c_out,II(t)·T_out,II(t) − c_in,II(t)·T_in,II(t) )",
                    },
                    {
                      group: "Output heat",
                      label: "Total output heat",
                      expression: "Q_out(t) = Q_steam(t) + Q_dis,heat(t) + Q_inc,solid(t) + Q_inc,gas(t) + Q_slag,loss(t) + Q_gas,loss(t)",
                    },
                    {
                      group: "Output heat",
                      label: "Useful steam",
                      expression: "Q_steam(t) = S(t) · ( h_sh − h_ws )",
                    },
                    {
                      group: "Output heat",
                      label: "Dissipated heat (rated correlation)",
                      expression: "Q_dis,heat(t) = 5.82 · ( S_rated )^0.62 / S(t)",
                    },
                    {
                      group: "Output heat",
                      label: "Incomplete combustion — solid",
                      expression: "Q_inc,solid(t) = Q_inc,carbon(t) + Q_inc,volatile(t)",
                    },
                    {
                      group: "Output heat",
                      label: "Incomplete combustion — gas (CO + CH₄)",
                      expression: "Q_inc,gas(t) = Q_CO · m_unre,CO(t) + Q_CH₄ · m_unre,CH₄(t)",
                    },
                    {
                      group: "Output heat",
                      label: "Slag loss",
                      expression: "Q_slag,loss(t) = A_ar · ( m_E,n / t_E,block(t) ) · ( ( T_slag − T_0 ) · c_slag ) / ( 1 − φ_carbon^slag(t)% )",
                    },
                    {
                      group: "Output heat",
                      label: "Flue-gas loss",
                      expression: "Q_gas,loss(t) = F_gas(t) · c_gas^( T_0 → T_gas ) · ( T_gas − T_0 )",
                    },
                  ],
                },
                {
                  id: "ef", type: "process", label: "Efficiency Equation Construction",
                  icon: "speedometer-outline",
                  description: "Derive the three plant-level performance outputs — flue-gas oxygen content, furnace temperature, and steam flow / generation — as closed-form expressions over the species and energy balances above.",
                  inputs:  ["Q_in / Q_out terms from energy balance", "Material balance outputs (m_unre, m_surplus)", "Geometry and rated values"],
                  outputs: ["y_O₂(t)  — flue-gas oxygen content", "y_T(t)   — furnace temperature", "y_steam(t) — main steam flow"],
                  related_equations: ["Efficiency", "Steam flow / generation"],
                  equations: [
                    {
                      group: "Flue gas oxygen content",
                      label: "y_O₂(t)",
                      expression: "y_O₂(t) = ( ( ξ − 1 ) · m_air(t) · 23% + m_surplus,O₂(t) ) / ( ρ_air · u_induce(t) ) × 100%",
                    },
                    {
                      group: "Furnace temperature",
                      label: "y_T(t)",
                      expression: "y_T(t) = ( Q_in(t) − Q_dis,heat(t) − Q_inc,solid(t) − Q_inc,gas(t) − Q_slag,loss(t) ) / ( u_induce(t) · c_gas^( T_0 → T ) )  +  T_0",
                    },
                    {
                      group: "Steam flow / generation",
                      label: "Numerator term  A(t)",
                      expression: "A(t) = Q_in(t) − Q_slag,loss(t) − Q_gas,loss(t) − Q_inc,solid(t) − Q_inc,gas(t)",
                    },
                    {
                      group: "Steam flow / generation",
                      label: "y_steam(t)  (quadratic root form)",
                      expression: "y_steam(t) = ( A(t) + √( A(t)² − 4 ( h_sh − h_ws ) · 5.82 · ( S_rated )^0.62 ) ) / ( 2 ( h_sh − h_ws ) )",
                    },
                  ],
                },
                { id: "se", type: "end", label: "End", icon: "stop-circle" },
              ],
            },
            {
              id: "model", type: "process", label: "Model Construction", icon: "code-slash-outline",
              description: "Assemble the validated physicochemical sub-models into a MIMO Simulink model and exercise it via Latin Hypercube Sampling over the operating envelope.",
              inputs:  ["Sub-model parameters", "LHS sample set"],
              outputs: ["Simulation dataset", "MIMO transfer maps"],
            },
            {
              id: "val", type: "decision", label: "Validation", icon: "shield-checkmark-outline",
              description: "Compare model outputs against H. Ding et al. operating point and plant data. Pass criteria: efficiency within ±2%, all KPIs within engineering tolerance.",
              criteria: ["Boiler efficiency within ±2%", "Steam flow within ±5%", "Flue-gas O₂ within ±1 vol%"],
              branches: [
                { label: "No",  to: "model", loop: true },
                { label: "Yes", to: "end" },
              ],
            },
            {
              id: "end", type: "end", label: "End", icon: "stop-circle",
              description: "Validated model is ready for digital-twin integration and operational optimization.",
            },
          ],
        },
        equations: [
          { label: "Material balance",  expression: "ΣṁIN = ΣṁOUT + dM/dt    (per zone, per species)" },
          { label: "Energy balance — input heat",  expression: "Qin  = ṁfuel·LHV + ṁair·hair + Qrad,wall" },
          { label: "Energy balance — output heat", expression: "Qout = ṁsteam·(hsteam − hfeed) + Qloss,flue + Qloss,ash" },
          { label: "Efficiency",                   expression: "η = (ṁsteam·Δh) / (ṁfuel·LHV)" },
          { label: "Flue-gas O₂",                  expression: "yO2 = (ṁair·yO2,in − rO2,consumed) / ṁfluegas" },
          { label: "Furnace temperature",          expression: "Tfurnace = f(Qin, Qout, Cp,gas, mass holdup)" },
          { label: "Steam flow / generation",      expression: "ṁsteam = Q̇transferred / (hsteam − hfeed)" },
        ],
      },
      {
        title: "Key Results — Model Output",
        body:
          "Validated against the operating point published in H. Ding et al., the MATLAB/Simulink model reproduces the headline plant-level outputs to within engineering tolerance.",
        highlights: [
          { label: "Boiler efficiency",     value: "59.40", unit: "%" },
          { label: "Primary air",           value: "30.00", unit: "kg/s" },
          { label: "Secondary air",         value: "19.73", unit: "kg/s" },
          { label: "Flue-gas O₂",           value: "16",    unit: "%" },
          { label: "Main steam flow",       value: "47.36", unit: "kg/s" },
          { label: "Total heat output",     value: "802,372.86", unit: "kWh" },
        ],
        source: "Benchmarked against H. Ding et al.",
      },
      {
        title: "Future Work",
        items: [
          "Model tuning and refinement using real plant dimensions and field data instead of literature assumptions.",
          "Model validation through Latin Hypercube Sampling, Monte Carlo simulation, Sobol' sensitivity analysis, and real-world operational data from the Nonthaburi WtE plant.",
        ],
      },
    ],
  },
];

export const documents: DocumentItem[] = papers.flatMap((p) => [
  { id: `d-${p.id}-w1`, paper_id: p.id, category: "word",    filename: "01_outline.md",       size_bytes: 4_200,    version: 1, uploaded_by: "me", uploaded_at: p.updated_at },
  { id: `d-${p.id}-w2`, paper_id: p.id, category: "word",    filename: "02_draft_v1.docx",    size_bytes: 145_000,  version: 1, uploaded_by: "me", uploaded_at: p.updated_at },
  { id: `d-${p.id}-m1`, paper_id: p.id, category: "matlab",  filename: "main_simulation.m",   size_bytes: 18_000,   version: 2, uploaded_by: "me", uploaded_at: p.updated_at },
  { id: `d-${p.id}-r1`, paper_id: p.id, category: "refs",    filename: "library.bib",         size_bytes: 32_000,   version: 1, uploaded_by: "me", uploaded_at: p.updated_at },
  { id: `d-${p.id}-f1`, paper_id: p.id, category: "figures", filename: "fig01_schematic.pdf", size_bytes: 280_000,  version: 1, uploaded_by: "me", uploaded_at: p.updated_at },
]);

export const comments: Comment[] = [
  { id: "c1", paper_id: "p-01", author_id: "u1", body: "Reviewer 2 flagged section 3.2 — need additional data on Inconel 625 vs 825 at 650°C.",      created_at: "2026-04-28T09:30:00Z", resolved: false },
  { id: "c2", paper_id: "p-01", author_id: "me", body: "Adding it. Pulling the PSU lab data this week.",                                               created_at: "2026-04-28T10:15:00Z", resolved: false },
  { id: "c3", paper_id: "p-11", author_id: "u1", body: "The 3.2% efficiency claim needs error bars — current figure shows mean only.",                 created_at: "2026-04-30T18:05:00Z", resolved: false },
  { id: "c4", paper_id: "p-05", author_id: "u4", body: "VFA inhibition threshold should reference Angelidaki 2009 not the 2018 review.",               created_at: "2026-04-27T16:00:00Z", resolved: true  },
  { id: "c5", paper_id: "p-10", author_id: "u5", body: "Immersion cooling section needs PUE comparison at 35°C and 40°C ambient.",                     created_at: "2026-04-29T11:40:00Z", resolved: false },
  { id: "c6", book_id:  "bk-01", author_id: "u1", body: "Chapter 3 (Materials) — please benchmark Inconel 625 vs 825 in the case study, not just the appendix.", created_at: "2026-04-30T09:00:00Z", resolved: false },
  { id: "c7", book_id:  "bk-01", author_id: "me", body: "Will move it. Preparing the side-by-side table.",                                                          created_at: "2026-04-30T10:30:00Z", resolved: false },
  { id: "c8", book_id:  "bk-03", author_id: "u2", body: "RL chapter cross-references Paper-11 — let's mention it explicitly when the paper accepts.",            created_at: "2026-04-29T14:00:00Z", resolved: false },
  { id: "c9", book_id:  "bk-12", chapter_id: "bk-12-ch3", author_id: "me", body: "Lab 4.2 (PID auto-tune) needs a Simulink screenshot before final.",             created_at: "2026-04-30T16:20:00Z", resolved: false },
  { id: "c10", book_id: "bk-09", author_id: "u5", body: "Add SMR pairing scenario — readers will ask. Cross-link to Book-10.",                                     created_at: "2026-04-29T17:45:00Z", resolved: true  },
];

// Tasks for the AI-Biomass programme (covers Paper-03, 06, 11)
export const tasks: Task[] = [
  { id: "t1", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Literature review",        planned_start: "2026-01-15", planned_end: "2026-02-15", optimistic_days: 25, most_likely_days: 31, pessimistic_days: 40, percent_complete: 100, weight: 1, assignee_id: "u2", preds: [] },
  { id: "t2", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Plant data collection",    planned_start: "2026-02-01", planned_end: "2026-03-15", optimistic_days: 35, most_likely_days: 42, pessimistic_days: 60, percent_complete: 100, weight: 2, assignee_id: "u1", preds: [{ from: "t1", type: "SS", lag: 14 }] },
  { id: "t3", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "RL environment build",     planned_start: "2026-03-01", planned_end: "2026-04-15", optimistic_days: 35, most_likely_days: 45, pessimistic_days: 60, percent_complete: 90,  weight: 3, assignee_id: "me", preds: [{ from: "t2", type: "SS", lag: 28 }] },
  { id: "t4", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Train baseline policies",  planned_start: "2026-04-01", planned_end: "2026-05-10", optimistic_days: 30, most_likely_days: 39, pessimistic_days: 55, percent_complete: 60,  weight: 3, assignee_id: "me", preds: [{ from: "t3", type: "FS", lag: 0 }] },
  { id: "t5", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Hyperparameter sweep",     planned_start: "2026-04-20", planned_end: "2026-05-20", optimistic_days: 20, most_likely_days: 30, pessimistic_days: 45, percent_complete: 30,  weight: 2, assignee_id: "me", preds: [{ from: "t4", type: "SS", lag: 14 }] },
  { id: "t6", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Plant deployment trial",   planned_start: "2026-05-15", planned_end: "2026-06-30", optimistic_days: 35, most_likely_days: 46, pessimistic_days: 70, percent_complete: 0,   weight: 4, assignee_id: "u1", preds: [{ from: "t5", type: "FS", lag: 0 }] },
  { id: "t7", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Results analysis",         planned_start: "2026-06-15", planned_end: "2026-07-15", optimistic_days: 20, most_likely_days: 30, pessimistic_days: 40, percent_complete: 0,   weight: 2, assignee_id: "me", preds: [{ from: "t6", type: "SS", lag: 21 }] },
  { id: "t8", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Manuscript v1",            planned_start: "2026-07-01", planned_end: "2026-08-15", optimistic_days: 30, most_likely_days: 45, pessimistic_days: 65, percent_complete: 0,   weight: 3, assignee_id: "me", preds: [{ from: "t7", type: "SS", lag: 14 }] },
  { id: "t9", project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Internal review",          planned_start: "2026-08-15", planned_end: "2026-09-05", optimistic_days: 14, most_likely_days: 21, pessimistic_days: 30, percent_complete: 0,   weight: 1, assignee_id: "u1", preds: [{ from: "t8", type: "FS", lag: 0 }] },
  { id: "t10",project_id: project_ids["ai-biomass"], paper_id: "p-11", name: "Submit to Applied Energy", planned_start: "2026-09-05", planned_end: "2026-09-10", optimistic_days: 3,  most_likely_days: 5,  pessimistic_days: 10, percent_complete: 0,   weight: 1, assignee_id: "me", preds: [{ from: "t9", type: "FS", lag: 0 }] },
];

export const bibItems: BibItem[] = [
  { id: "b1", doi: "10.1016/j.fuel.2023.128812", title: "High-temperature corrosion of superheater tubes in waste-to-energy boilers: a review", authors: [{ family: "Chen", given: "L." }, { family: "Wu", given: "X." }], year: 2023, journal: "Fuel", pdf: true, in_zotero: true, in_mendeley: true },
  { id: "b2", doi: "10.1016/j.apenergy.2022.118456", title: "Reinforcement learning for combustion control in biomass boilers", authors: [{ family: "Tang", given: "Y." }], year: 2022, journal: "Applied Energy", pdf: true, in_zotero: true, in_mendeley: true },
  { id: "b3", doi: "10.1016/j.biortech.2021.124998", title: "Two-stage anaerobic digestion of landfill leachate with food waste co-substrate", authors: [{ family: "Park", given: "J." }, { family: "Kim", given: "S." }], year: 2021, journal: "Bioresource Technology", pdf: true, in_zotero: true, in_mendeley: false },
  { id: "b4", doi: "10.1007/s11356-022-23456-x", title: "Hydrated lime injection for HCl removal in biomass flue gas", authors: [{ family: "Suksiri", given: "P." }], year: 2022, journal: "Environmental Science and Pollution Research", pdf: true, in_zotero: true, in_mendeley: true },
  { id: "b5", doi: "10.1016/j.jclepro.2023.137890", title: "Activated carbon from palm kernel shell: KOH activation optimization", authors: [{ family: "Palamanit", given: "A." }], year: 2023, journal: "Journal of Cleaner Production", pdf: false, in_zotero: true, in_mendeley: true },
  { id: "b6", doi: "10.1016/j.enbuild.2024.113789", title: "Immersion cooling for tropical-climate data centers: PUE benchmarks", authors: [{ family: "Wiboonrat", given: "M." }], year: 2024, journal: "Energy and Buildings", pdf: true, in_zotero: true, in_mendeley: true },
  { id: "b7", doi: "10.1016/j.biombioe.2023.106789", title: "NIR spectroscopy for online wood pellet quality assurance", authors: [{ family: "Wongwuttanasatian", given: "T." }], year: 2023, journal: "Biomass and Bioenergy", pdf: true, in_zotero: true, in_mendeley: false },
  { id: "b8", doi: "10.1016/j.fuproc.2024.108234", title: "Catalytic pyrolysis of mixed plastic waste for jet-range hydrocarbons", authors: [{ family: "Wongwuttanasatian", given: "T." }], year: 2024, journal: "Fuel Processing Technology", pdf: true, in_zotero: true, in_mendeley: true },

  // ── References for Paper-16 (Tee Mei Kee — Nonthaburi WtE digital twin) ──
  { id: "b9",  doi: "10.1016/j.applthermaleng.2017.05.180",
    title: "Modelling and analysis of moving-grate municipal solid waste incineration with multi-zone combustion",
    authors: [{ family: "Ding", given: "H." }, { family: "Liu", given: "C." }, { family: "Zhao", given: "Y." }],
    year: 2017, journal: "Applied Thermal Engineering", volume: "127", pages: "1051-1064",
    pdf: true, in_zotero: true, in_mendeley: true },
  { id: "b10", doi: "10.1016/j.energy.2020.118105",
    title: "A review of digital twin applications in energy systems",
    authors: [{ family: "Pan", given: "Y." }, { family: "Zhang", given: "L." }],
    year: 2020, journal: "Energy", volume: "207", pages: "118105",
    pdf: true, in_zotero: true, in_mendeley: true },
  { id: "b11", doi: "10.1016/j.cherd.2018.04.029",
    title: "MIMO model predictive control for biomass-fired power plants",
    authors: [{ family: "Hultgren", given: "M." }, { family: "Ikonen", given: "E." }],
    year: 2018, journal: "Chemical Engineering Research and Design", volume: "134", pages: "468-484",
    pdf: true, in_zotero: true, in_mendeley: false },
  { id: "b12", doi: "10.2307/1268522",
    title: "A comparison of three methods for selecting values of input variables in the analysis of output from a computer code",
    authors: [{ family: "McKay", given: "M. D." }, { family: "Beckman", given: "R. J." }, { family: "Conover", given: "W. J." }],
    year: 1979, journal: "Technometrics", volume: "21", issue: "2", pages: "239-245",
    pdf: false, in_zotero: true, in_mendeley: true },
  { id: "b13", doi: "10.1016/S0010-2180(00)00204-9",
    title: "A mathematical model of municipal solid waste combustion in a moving grate furnace",
    authors: [{ family: "Yang", given: "Y. B." }, { family: "Sharifi", given: "V. N." }, { family: "Swithenbank", given: "J." }],
    year: 2002, journal: "Combustion and Flame", volume: "131", issue: "1-2", pages: "171-183",
    pdf: true, in_zotero: true, in_mendeley: true },
  { id: "b14", doi: "10.1016/j.wasman.2019.08.041",
    title: "Performance assessment of a 9-MW grate-fired waste-to-energy plant in Southeast Asia",
    authors: [{ family: "Sukhothai", given: "P." }, { family: "Kaewsiri", given: "U." }],
    year: 2019, journal: "Waste Management", volume: "97", pages: "33-42",
    pdf: true, in_zotero: true, in_mendeley: true },
  { id: "b15", doi: "10.1016/j.ress.2007.04.002",
    title: "Sobol' indices and Shapley value for Monte Carlo simulation",
    authors: [{ family: "Sobol", given: "I. M." }],
    year: 2008, journal: "Reliability Engineering & System Safety", volume: "93", issue: "7", pages: "964-979",
    pdf: false, in_zotero: true, in_mendeley: false },
  { id: "b16", doi: "10.1016/j.energy.2022.123456",
    title: "Tropical municipal solid waste characterisation: implications for waste-to-energy plant design",
    authors: [{ family: "Suksiri", given: "P." }, { family: "Ganesan", given: "P. B." }],
    year: 2022, journal: "Energy", volume: "243", pages: "123456",
    pdf: true, in_zotero: true, in_mendeley: true },
];

// ─────────────── Books (15 titles, Elsevier + Springer) ───────────────
export const books: Book[] = [
  {
    id: "bk-01", code: "Book-01", title: "Waste-to-Energy Combustion Control",
    subtitle: "Vendor-neutral fundamentals with MATLAB/Simulink examples",
    publisher_code: "elsevier", series: "Elsevier Series in Energy Engineering",
    stage: "drafting", target_pages: 480, edition: 1,
    abstract: "Comprehensive university-level textbook on combustion control for WtE plants — sensors, actuators, PID and MPC, with end-of-chapter MATLAB/Simulink labs.",
    keywords: ["WtE", "combustion control", "MATLAB", "Simulink", "textbook"],
    editor_ids: ["me", "u1"], contributor_ids: ["me", "u1", "u2"],
    project_id: "prj-wte-boilers", cover_color: "#0a84ff",
    target_pubdate: "2027-Q1", github_repo_url: "https://github.com/lawi/book-01-wte-control",
    updated_at: "2026-04-30T12:00:00Z",
  },
  {
    id: "bk-02", code: "Book-02", title: "Biomass Power Plant Operation & Maintenance",
    subtitle: "DIN 1942/1943 and TRD 601-700 in practice",
    publisher_code: "springer", series: "Springer Tracts in Mechanical Engineering",
    stage: "outline", target_pages: 520, edition: 1,
    abstract: "Operation and maintenance manual for biomass power plants, integrating German DIN/TRD standards with tropical climate constraints.",
    keywords: ["biomass", "O&M", "DIN 1942", "TRD 601", "boiler"],
    editor_ids: ["me", "u2"], contributor_ids: ["me", "u2"],
    project_id: "prj-ai-biomass", cover_color: "#22c55e",
    target_pubdate: "2027-Q3", updated_at: "2026-04-25T08:30:00Z",
  },
  {
    id: "bk-03", code: "Book-03", title: "AI Applications in Energy Systems",
    subtitle: "From combustion optimization to grid integration",
    publisher_code: "elsevier", series: "Elsevier Series on AI in Engineering",
    stage: "review", target_pages: 410,
    abstract: "Edited volume on practical AI deployment across the energy value chain — combustion, biogas, demand response, and predictive maintenance.",
    keywords: ["AI", "energy systems", "machine learning", "predictive maintenance"],
    editor_ids: ["me", "u1", "u2"], contributor_ids: ["me", "u1", "u2"],
    project_id: "prj-ai-biomass", cover_color: "#a855f7",
    target_pubdate: "2026-Q4", github_repo_url: "https://github.com/lawi/book-03-ai-energy",
    updated_at: "2026-04-29T15:20:00Z",
  },
  {
    id: "bk-04", code: "Book-04", title: "Process Control for Energy Conversion",
    publisher_code: "springer", series: "Springer Advances in Industrial Control",
    stage: "drafting", target_pages: 380,
    abstract: "First-principles modelling and control of thermal energy conversion: boilers, gasifiers, digesters, with worked-out PID/MPC examples.",
    keywords: ["process control", "MPC", "PID", "energy conversion"],
    editor_ids: ["me"], contributor_ids: ["me", "u1", "u2"],
    project_id: "prj-wte-boilers", cover_color: "#0a84ff",
    target_pubdate: "2027-Q2", updated_at: "2026-04-28T10:00:00Z",
  },
  {
    id: "bk-05", code: "Book-05", title: "Sustainable Aviation Fuels: Pathways and Policy",
    publisher_code: "elsevier", series: "Elsevier Reference Module in Earth Systems",
    stage: "outline", target_pages: 320,
    abstract: "Comprehensive review of SAF production routes (HEFA, ATJ, FT, pyrolysis) with regulatory and certification context.",
    keywords: ["SAF", "biofuels", "aviation", "policy", "ICAO CORSIA"],
    editor_ids: ["me", "u2"], contributor_ids: ["me", "u2", "u4"],
    project_id: "prj-biofuels", cover_color: "#f59e0b",
    target_pubdate: "2027-Q4", updated_at: "2026-04-22T11:30:00Z",
  },
  {
    id: "bk-06", code: "Book-06", title: "Anaerobic Digestion: Theory and Industrial Practice",
    publisher_code: "springer", series: "Springer Green Energy and Technology",
    stage: "drafting", target_pages: 450,
    abstract: "Anaerobic digestion fundamentals — microbiology, kinetics, reactor design — with industrial case studies from Southeast Asia.",
    keywords: ["anaerobic digestion", "biogas", "MSW", "leachate", "kinetics"],
    editor_ids: ["me", "u4"], contributor_ids: ["me", "u4"],
    project_id: "prj-biofuels", cover_color: "#f59e0b",
    target_pubdate: "2027-Q1", updated_at: "2026-04-26T09:45:00Z",
  },
  {
    id: "bk-07", code: "Book-07", title: "Activated Carbon and Biochar Technologies",
    publisher_code: "elsevier", series: "Elsevier Series in Environmental Materials",
    stage: "drafting", target_pages: 360,
    abstract: "Production, characterization, and applications of activated carbon and biochar from tropical biomass.",
    keywords: ["activated carbon", "biochar", "adsorption", "biomass"],
    editor_ids: ["me", "u3"], contributor_ids: ["me", "u3"],
    project_id: "prj-biomass-psu", cover_color: "#a855f7",
    target_pubdate: "2027-Q2", updated_at: "2026-04-24T14:00:00Z",
  },
  {
    id: "bk-08", code: "Book-08", title: "Acid Gas Removal in Industrial Flue Gas",
    publisher_code: "springer", series: "Springer Briefs in Energy",
    stage: "review", target_pages: 180,
    abstract: "Concise reference on dry, semi-dry, and wet acid gas removal, focusing on biomass and WtE applications.",
    keywords: ["flue gas", "acid gas", "lime injection", "scrubber"],
    editor_ids: ["me", "u3"], contributor_ids: ["me", "u3"],
    project_id: "prj-biomass-psu", cover_color: "#a855f7",
    target_pubdate: "2026-Q3", updated_at: "2026-04-27T11:15:00Z",
  },
  {
    id: "bk-09", code: "Book-09", title: "Hyperscale Data Center Energy Engineering",
    subtitle: "Cooling, power, and sustainability for tropical climates",
    publisher_code: "elsevier", series: "Elsevier Series in Sustainable Computing",
    stage: "drafting", target_pages: 420,
    abstract: "End-to-end energy engineering of tropical hyperscale data centers — cooling architectures, PUE optimization, and renewable integration.",
    keywords: ["data center", "cooling", "PUE", "tropical", "sustainability"],
    editor_ids: ["me", "u5"], contributor_ids: ["me", "u5"],
    project_id: "prj-data-center", cover_color: "#ec4899",
    target_pubdate: "2027-Q1", github_repo_url: "https://github.com/lawi/book-09-data-center",
    updated_at: "2026-04-29T16:30:00Z",
  },
  {
    id: "bk-10", code: "Book-10", title: "Small Modular Reactors for Industrial Energy",
    publisher_code: "springer", series: "Springer Lecture Notes in Energy",
    stage: "outline", target_pages: 290,
    abstract: "Techno-economic and regulatory perspectives on SMR deployment for data centers and industrial process heat.",
    keywords: ["SMR", "nuclear", "industrial heat", "data center"],
    editor_ids: ["me", "u5"], contributor_ids: ["me", "u5"],
    project_id: "prj-data-center", cover_color: "#ec4899",
    target_pubdate: "2027-Q4", updated_at: "2026-04-21T13:00:00Z",
  },
  {
    id: "bk-11", code: "Book-11", title: "Wood Pellet Manufacturing and Quality Control",
    publisher_code: "elsevier", series: "Elsevier Series in Bioenergy",
    stage: "drafting", target_pages: 340,
    abstract: "Pellet mill operation, NIR-based quality assurance, and ISO 17225 compliance for industrial-scale wood pellet production.",
    keywords: ["wood pellet", "ISO 17225", "NIR", "quality control"],
    editor_ids: ["me", "u2"], contributor_ids: ["me", "u2"],
    project_id: "prj-ai-biomass", cover_color: "#22c55e",
    target_pubdate: "2027-Q2", updated_at: "2026-04-23T08:00:00Z",
  },
  {
    id: "bk-12", code: "Book-12", title: "MATLAB/Simulink for Energy Systems Engineers",
    subtitle: "Hands-on labs and case studies",
    publisher_code: "elsevier", series: "Elsevier Practical Guides",
    stage: "drafting", target_pages: 510,
    abstract: "Self-paced MATLAB/Simulink companion: 40+ labs covering combustion, control, optimization, and ML for energy applications.",
    keywords: ["MATLAB", "Simulink", "labs", "education", "energy"],
    editor_ids: ["me"], contributor_ids: ["me"],
    project_id: "prj-ai-biomass", cover_color: "#22c55e",
    target_pubdate: "2027-Q3", github_repo_url: "https://github.com/lawi/book-12-matlab-energy",
    updated_at: "2026-04-30T19:00:00Z",
  },
  {
    id: "bk-13", code: "Book-13", title: "Corrosion in Waste-to-Energy Boilers",
    publisher_code: "springer", series: "Springer Tracts in Materials",
    stage: "review", target_pages: 280,
    abstract: "Mechanisms, monitoring, and mitigation of high-temperature corrosion in WtE superheater tubes.",
    keywords: ["corrosion", "WtE", "superheater", "Inconel", "high-temperature"],
    editor_ids: ["me", "u1"], contributor_ids: ["me", "u1"],
    project_id: "prj-wte-boilers", cover_color: "#0a84ff",
    target_pubdate: "2026-Q4", updated_at: "2026-04-28T12:30:00Z",
  },
  {
    id: "bk-14", code: "Book-14", title: "Project Management for Energy Engineering Projects",
    subtitle: "CPM, PERT, S-Curve, and EPC contract practice",
    publisher_code: "springer", series: "Springer Project Management",
    stage: "outline", target_pages: 360,
    abstract: "Practical project management for EPC energy projects — scheduling (CPM/PERT), earned-value (S-Curve), risk, and EPC contract administration.",
    keywords: ["project management", "CPM", "PERT", "S-curve", "EPC"],
    editor_ids: ["me"], contributor_ids: ["me"],
    project_id: "prj-wte-boilers", cover_color: "#0a84ff",
    target_pubdate: "2028-Q1", updated_at: "2026-04-19T10:00:00Z",
  },
  {
    id: "bk-15", code: "Book-15", title: "Tropical Climate Considerations in Renewable Energy",
    publisher_code: "elsevier", series: "Elsevier Series on Climate Adaptation",
    stage: "outline", target_pages: 300,
    abstract: "How tropical climate (high humidity, ambient ≥ 30°C, monsoon) shapes design choices in solar, wind, biomass, and storage systems.",
    keywords: ["tropical climate", "renewable energy", "Southeast Asia", "design"],
    editor_ids: ["me", "u3"], contributor_ids: ["me", "u3", "u4", "u5"],
    project_id: "prj-biomass-psu", cover_color: "#a855f7",
    target_pubdate: "2028-Q2", updated_at: "2026-04-18T14:30:00Z",
  },
  {
    id: "bk-16", code: "Book-16", title: "Carbon Capture, Utilization, and Storage: Engineering Foundations",
    subtitle: "From point-source capture to mineralization and CO2-to-fuels",
    publisher_code: "elsevier", series: "Elsevier Series on Climate Engineering",
    stage: "drafting", target_pages: 480,
    abstract: "Covers absorption, adsorption, membrane, and mineralization routes plus downstream utilization (fuels, polymers, building materials).",
    keywords: ["CCUS", "carbon capture", "utilization", "storage", "mineralization"],
    editor_ids: ["me", "u8"], contributor_ids: ["me", "u8"],
    project_id: "prj-co2", cover_color: "#06b6d4",
    target_pubdate: "2027-Q2", github_repo_url: "https://github.com/lawi/book-16-ccus",
    updated_at: "2026-04-29T13:00:00Z",
  },
  {
    id: "bk-17", code: "Book-17", title: "CO2-to-Chemicals: Catalysts, Reactors, and Process Integration",
    publisher_code: "springer", series: "Springer Lecture Notes in Chemical Engineering",
    stage: "outline", target_pages: 360,
    abstract: "Catalytic conversion of CO2 to methanol, formic acid, urea, and olefins; reactor design and integration with renewable hydrogen.",
    keywords: ["CO2 utilization", "catalysis", "methanol", "green hydrogen"],
    editor_ids: ["me", "u8"], contributor_ids: ["me", "u8"],
    project_id: "prj-co2", cover_color: "#06b6d4",
    target_pubdate: "2027-Q4", updated_at: "2026-04-22T11:00:00Z",
  },
];

export const bookChapters: BookChapter[] = books.flatMap((b) => {
  const chapterTemplates = [
    "Introduction and historical context",
    "Fundamentals and governing equations",
    "Materials, equipment, and instrumentation",
    "Modelling and simulation approaches",
    "Case study: industrial deployment",
    "Performance metrics and benchmarks",
    "Regulatory and standards landscape",
    "Future outlook and open problems",
  ];
  return chapterTemplates.slice(0, 5 + (b.id.charCodeAt(b.id.length - 1) % 4)).map((title, i) => ({
    id: `${b.id}-ch${i + 1}`,
    book_id: b.id,
    number: i + 1,
    title,
    lead_author_id: b.contributor_ids[i % b.contributor_ids.length],
    status:
      b.stage === "outline" ? "outline" :
      b.stage === "drafting" ? (i < 2 ? "complete" : i < 4 ? "drafting" : "outline") :
      b.stage === "review" ? "in_review" :
      b.stage === "revise" ? "in_review" :
      "final",
    page_count: 30 + (i * 7) % 25,
    word_count: 8000 + (i * 1100) % 4000,
  }));
});

export const bookById = (id: string) => books.find((b) => b.id === id);
export const chaptersForBook = (bookId: string) => bookChapters.filter((c) => c.book_id === bookId);
export const editorsOfBook = (bookId: string) =>
  bookById(bookId)?.editor_ids.map(userById).filter(Boolean) as User[] ?? [];
export const contributorsOfBook = (bookId: string) =>
  bookById(bookId)?.contributor_ids.map(userById).filter(Boolean) as User[] ?? [];
export const booksForProgramme = (programmeId: string) =>
  books.filter((b) => b.project_id === programmeId);

// Programmes — meta info for org chart and dashboard
export type Programme = {
  id: string; name: string; lead_id: string; lead_university: string;
  description: string; color: string;
};

export const programmes: Programme[] = [
  { id: "prj-wte-boilers", name: "WTE Boilers",                  lead_id: "u1", lead_university: "UM",    description: "Corrosion mitigation + predictive maintenance for waste-to-energy boilers", color: "#0a84ff" },
  { id: "prj-ai-biomass",  name: "AI for Biomass",               lead_id: "u2", lead_university: "KKU",   description: "Digital twins, RL control, and NIR-based quality assurance for biomass power", color: "#22c55e" },
  { id: "prj-biofuels",    name: "Biofuels & Biogas",            lead_id: "u4", lead_university: "KMUTT", description: "SAF from plastic pyrolysis, biogas from leachate and MSW",                  color: "#f59e0b" },
  { id: "prj-biomass-psu", name: "PSU Biomass Programme",        lead_id: "u3", lead_university: "PSU",   description: "Activated carbon, biochar, and lime sorbents from southern biomass",         color: "#a855f7" },
  { id: "prj-data-center", name: "Tropical Data Center Energy",  lead_id: "u5", lead_university: "KMITL", description: "Cooling strategies + SMR feasibility for hyperscale tropical data centers",  color: "#ec4899" },
  { id: "prj-co2",         name: "CO2 Capture & Utilization",     lead_id: "me", lead_university: "LAWI",  description: "Carbon capture, mineralization, and CO2-to-fuels pathways for industrial decarbonization",  color: "#06b6d4" },
];

export const programmeById = (id: string) => programmes.find((p) => p.id === id);
export const papersForProgramme = (id: string) => papers.filter((p) => p.project_id === id);

// Lookup helpers
export const universityByCode = (code: string) => universities.find((u) => u.code === code);
export const publisherByCode  = (code: string) => publishers.find((p) => p.code === code);
export const userById         = (id: string)   => users.find((u) => u.id === id);
export const paperById        = (id: string)   => papers.find((p) => p.id === id);
export const docsForPaper     = (paperId: string) => documents.filter((d) => d.paper_id === paperId);
export const commentsForPaper = (paperId: string) => comments.filter((c) => c.paper_id === paperId);
export const commentsForBook  = (bookId: string)  => comments.filter((c) => c.book_id  === bookId);

export const referencesOfPaper = (paperId: string): BibItem[] => {
  const p = paperById(paperId);
  if (!p?.citation_ids) return [];
  return p.citation_ids
    .map((id) => bibItems.find((b) => b.id === id))
    .filter(Boolean) as BibItem[];
};
export const tasksForProject  = (projectId: string) => tasks.filter((t) => t.project_id === projectId);
export const authorsOfPaper   = (paperId: string) =>
  (paperById(paperId)?.authors ?? [])
    .slice().sort((a, b) => a.order - b.order)
    .map((a) => userById(a.user_id))
    .filter(Boolean) as User[];

export type AuthorWithUser = Author & { user: User };
export const paperAuthorsWithRoles = (paperId: string): AuthorWithUser[] =>
  (paperById(paperId)?.authors ?? [])
    .slice().sort((a, b) => a.order - b.order)
    .map((a) => ({ ...a, user: userById(a.user_id)! }))
    .filter((x) => x.user);
