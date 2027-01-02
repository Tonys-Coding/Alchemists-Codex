/** Ideas for what comes next: courses nobody has written yet, and what the Codex itself could learn to do. */
import { SHORT_COURSES } from './slate.mjs?v=9';
import { readStore, writeStore } from './store.mjs?v=1';

const SUBJECTS = [
  {
    slug: SHORT_COURSES,
    label: 'Short Courses',
    ideas: [
      { title: 'What WebAssembly Is', familiarity: 'new', scope: 'Programs from Rust and C++ in the browser, as in Figma, and when that beats JavaScript.' },
      { title: 'How Live Updates Work', familiarity: 'new', scope: 'How new text gets to a page by itself, as in an AI chat or a shared document: polling, server-sent events, and WebSockets.' },
    ],
  },
  {
    slug: 'artificial-intelligence',
    label: 'Artificial Intelligence',
    ideas: [
      { title: 'Evaluation Harnesses for AI Features', familiarity: 'familiar', scope: 'Fixed eval sets, grounding checks, graders, and regression gates.' },
      { title: 'Permission-Aware Retrieval', familiarity: 'new', scope: 'Chunking, hybrid search, citations, and access control for RAG.' },
    ],
  },
  {
    slug: 'security',
    label: 'Security & Cryptography',
    ideas: [
      { title: 'OAuth 2.0, OIDC & Passkeys', familiarity: 'familiar', scope: 'PKCE, JWT pitfalls, WebAuthn ceremonies, and session hardening.' },
      { title: 'Zero-Trust Network Architecture', familiarity: 'advanced', scope: 'mTLS, SPIFFE/SPIRE identities, and lateral movement defense.' },
    ],
  },
  {
    slug: 'system-design',
    label: 'System Design',
    ideas: [
      { title: 'Consistent Hashing & Partitioning', familiarity: 'new', scope: 'Virtual nodes, rebalancing hotspots, and ring topology.' },
      { title: 'Raft Consensus & Replication', familiarity: 'familiar', scope: 'Leader election, log replication, split-brain safety.' },
    ],
  },
  {
    slug: 'databases',
    label: 'Databases',
    ideas: [
      { title: 'PostgreSQL MVCC & Isolation Levels', familiarity: 'familiar', scope: 'Snapshots, phantom reads, VACUUM, and write skew.' },
      { title: 'B-Trees vs LSM-Trees Internals', familiarity: 'new', scope: 'Write amplification, compaction, WAL durability.' },
    ],
  },
  {
    slug: 'software-engineering',
    label: 'Software Engineering',
    ideas: [
      { title: 'Finding and Fixing Bugs', familiarity: 'new', scope: 'Reading errors, reproducing problems, debuggers, logs, and narrowing down a cause.' },
      { title: 'Changing Old Code Safely', familiarity: 'familiar', scope: 'Tests around code you did not write, small steps, and removing what nobody uses.' },
    ],
  },
  {
    slug: 'concurrency',
    label: 'Concurrency & OS',
    ideas: [
      { title: 'Async Event Loops & Backpressure', familiarity: 'new', scope: 'Non-blocking I/O, task queues, and starvation traps.' },
      { title: 'Mutexes, Atomics & Memory Ordering', familiarity: 'advanced', scope: 'CAS loops, ABA problem, acquire-release semantics.' },
    ],
  },
  {
    slug: 'algorithms',
    label: 'Algorithms',
    ideas: [
      { title: 'Shortest Paths & Graph Flow', familiarity: 'new', scope: 'BFS, Dijkstra, A*, Bellman-Ford, and topological sort.' },
      { title: 'Dynamic Programming Mental Models', familiarity: 'familiar', scope: 'State transitions, memoization vs tabulation, DAG view.' },
    ],
  },
  {
    slug: 'frontend-architecture',
    label: 'Frontend Architecture',
    ideas: [
      { title: 'Browser Rendering & Core Web Vitals', familiarity: 'familiar', scope: 'Layout thrashing, LCP, INP, compositing layers.' },
      { title: 'Accessible UI Primitives & Dialogs', familiarity: 'new', scope: 'Top-layer modals, focus rings, ARIA contracts.' },
    ],
  },
];

/** Ideas that aren't a course yet, by subject. Subjects that already have courses come first. */
export function courseIdeas(workspace) {
  const taken = new Set(workspace.categories.flatMap((category) => category.topics.map((topic) => topic.title)));
  const order = workspace.categories.map((category) => category.slug);
  const place = ({ slug }) => (order.includes(slug) ? order.indexOf(slug) : order.length);
  return SUBJECTS.map((subject) => ({ ...subject, ideas: subject.ideas.filter(({ title }) => !taken.has(title)) }))
    .filter(({ ideas }) => ideas.length)
    .sort((a, b) => place(a) - place(b));
}

/* ---------- The app itself ---------- */

const PINS_KEY = 'codex-roadmap-pins';

const APP_IDEAS = [
  { id: 'knowledge-graph', title: 'A map of how ideas connect', text: 'See how hashes lead to TLS, Git commits, and consistent hashing, across all your courses.' },
  { id: 'socratic-grader', title: 'Feedback on your written answers', text: 'An AI compares what you wrote with the lesson, points out a misunderstanding, and asks a follow-up question.' },
  { id: 'timed-drills', title: 'Design exercises with a clock', text: 'A system to design or an outage to fix in a set time, with lessons from several courses in it.' },
  { id: 'vault-export', title: 'Export to Anki, Obsidian, and Git', text: 'Take your lessons, cheat sheets, and review cards with you.' },
];

const readPins = () => {
  const pins = readStore(PINS_KEY, []);
  return Array.isArray(pins) ? pins : [];
};

/** The ones the learner wants most come first. */
export function appIdeas() {
  const pins = readPins();
  return APP_IDEAS.map((idea) => ({ ...idea, isPinned: pins.includes(idea.id) })).sort((a, b) => b.isPinned - a.isPinned);
}

export function togglePin(id) {
  const pins = readPins();
  writeStore(PINS_KEY, pins.includes(id) ? pins.filter((other) => other !== id) : [...pins, id]);
}
