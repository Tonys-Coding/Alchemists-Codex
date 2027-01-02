import { pxGemForLevel, pxIcon, pxStatusIcon, replaceNativeEmojis } from './pixel-icons.mjs';
import { countFinishedLabs, LAB_COUNT } from './sandboxes.mjs?v=24';
import { renderMarkdown } from './markdown.mjs?v=24';
import { mountReview } from './quiz.mjs?v=13';
import { renderModelAnswer, renderRatings } from './recall-card.mjs?v=15';
import { buildReviewQueue, dayKey, describeDay, reviewAfterQuizMiss, reviewDay } from './review.mjs?v=1';
import { SHORT_COURSES, isShort, smallSlate, unitOf } from './slate.mjs?v=8';

const STORAGE_KEYS = {
  lastVisited: 'codex-last-visited',
  activity: 'codex-activity',
  quizStats: 'codex-quiz-stats',
  roadmapPins: 'codex-roadmap-pins',
};

const TOME_ACCENTS = [
  'oklch(44% 0.12 26)',   // Crimson leather
  'oklch(40% 0.095 150)', // Forest moss
  'oklch(40% 0.095 250)', // Midnight cobalt
  'oklch(48% 0.105 72)',  // Burnished ochre
];

const CURATED_REALMS = [
  {
    slug: SHORT_COURSES,
    label: 'Short Courses',
    tagline: 'One to three short lessons each, on something you already use.',
    blueprints: [
      { title: 'What WebAssembly Is', familiarity: 'new', scope: 'Programs from Rust and C++ in the browser, as in Figma, and when that beats JavaScript.' },
      { title: 'How Live Updates Work', familiarity: 'new', scope: 'How new text gets to a page by itself, as in an AI chat or a shared document: polling, server-sent events, and WebSockets.' },
    ],
  },
  {
    slug: 'artificial-intelligence',
    label: 'Artificial Intelligence',
    tagline: 'How modern models work, and how search, retrieval, tools, and agents become product features.',
    blueprints: [
      { title: 'Evaluation Harnesses for AI Features', familiarity: 'familiar', scope: 'Fixed eval sets, grounding checks, graders, and regression gates.' },
      { title: 'Permission-Aware Retrieval', familiarity: 'new', scope: 'Chunking, hybrid search, citations, and access control for RAG.' },
    ],
  },
  {
    slug: 'security',
    label: 'Security & Cryptography',
    tagline: 'Confidentiality, integrity, authentication, TLS, and production key management.',
    blueprints: [
      { title: 'OAuth 2.0, OIDC & Passkeys', familiarity: 'familiar', scope: 'PKCE, JWT pitfalls, WebAuthn ceremonies, and session hardening.' },
      { title: 'Zero-Trust Network Architecture', familiarity: 'advanced', scope: 'mTLS, SPIFFE/SPIRE identities, and lateral movement defense.' },
    ],
  },
  {
    slug: 'system-design',
    label: 'System Design',
    tagline: 'Distributed consensus, resilient APIs, caching topologies, and failure recovery.',
    blueprints: [
      { title: 'Consistent Hashing & Partitioning', familiarity: 'new', scope: 'Virtual nodes, rebalancing hotspots, and ring topology.' },
      { title: 'Raft Consensus & Replication', familiarity: 'familiar', scope: 'Leader election, log replication, split-brain safety.' },
    ],
  },
  {
    slug: 'databases',
    label: 'Databases',
    tagline: 'Storage engines, B-Trees vs LSM-Trees, MVCC snapshots, and query planning.',
    blueprints: [
      { title: 'PostgreSQL MVCC & Isolation Levels', familiarity: 'familiar', scope: 'Snapshots, phantom reads, VACUUM, and write skew.' },
      { title: 'B-Trees vs LSM-Trees Internals', familiarity: 'new', scope: 'Write amplification, compaction, WAL durability.' },
    ],
  },
  {
    slug: 'software-engineering',
    label: 'Software Engineering',
    tagline: 'Testing, code review, automatic checks, safe releases, and recovering when something breaks.',
    blueprints: [
      { title: 'Finding and Fixing Bugs', familiarity: 'new', scope: 'Reading errors, reproducing problems, debuggers, logs, and narrowing down a cause.' },
      { title: 'Changing Old Code Safely', familiarity: 'familiar', scope: 'Tests around code you did not write, small steps, and removing what nobody uses.' },
    ],
  },
  {
    slug: 'concurrency',
    label: 'Concurrency & OS',
    tagline: 'Memory models, event loops, locks, scheduling, and virtual memory.',
    blueprints: [
      { title: 'Async Event Loops & Backpressure', familiarity: 'new', scope: 'Non-blocking I/O, task queues, and starvation traps.' },
      { title: 'Mutexes, Atomics & Memory Ordering', familiarity: 'advanced', scope: 'CAS loops, ABA problem, acquire-release semantics.' },
    ],
  },
  {
    slug: 'algorithms',
    label: 'Algorithms',
    tagline: 'Graph traversal, dynamic programming, trees, and amortized analysis.',
    blueprints: [
      { title: 'Shortest Paths & Graph Flow', familiarity: 'new', scope: 'BFS, Dijkstra, A*, Bellman-Ford, and topological sort.' },
      { title: 'Dynamic Programming Mental Models', familiarity: 'familiar', scope: 'State transitions, memoization vs tabulation, DAG view.' },
    ],
  },
  {
    slug: 'frontend-architecture',
    label: 'Frontend Architecture',
    tagline: 'Modern web platform APIs, OKLCH design tokens, accessibility, and CWV performance.',
    blueprints: [
      { title: 'Browser Rendering & Core Web Vitals', familiarity: 'familiar', scope: 'Layout thrashing, LCP, INP, compositing layers.' },
      { title: 'Accessible UI Primitives & Dialogs', familiarity: 'new', scope: 'Top-layer modals, focus rings, ARIA contracts.' },
    ],
  },
];

const ENCRYPTION_QUIZ_BANK = [
  {
    id: 'enc-q1',
    topicSlug: 'encryption',
    lessonNumber: 2,
    question: 'According to Kerckhoffs’s Principle, what should the security of a modern encryption system depend on?',
    options: [
      'Keeping the encryption algorithm secret so attackers cannot reverse-engineer it.',
      'Keeping only the cryptographic key secret, while the algorithm itself is public and peer-reviewed.',
      'Encoding the plaintext in Base64 before sending it over the network.',
      'Using a custom homegrown cipher that no public library supports.',
    ],
    correctIndex: 1,
    explanation: 'Security through obscurity fails the moment an algorithm leaks. Modern algorithms like AES-256 and ChaCha20 are fully public; all secrecy lives in the key.',
  },
  {
    id: 'enc-q2',
    topicSlug: 'encryption',
    lessonNumber: 4,
    question: 'Why does encrypting an image in AES-ECB mode famously still reveal the silhouette of the ECB Penguin?',
    options: [
      'ECB uses a key that is too short for modern CPUs.',
      'ECB compresses the pixels before encrypting them.',
      'ECB encrypts identical plaintext blocks into identical ciphertext blocks, preserving visual patterns.',
      'ECB does not use a key; it only scrambles byte positions.',
    ],
    correctIndex: 2,
    explanation: 'ECB (Electronic Codebook) is deterministic per 16-byte block with no IV/nonce chaining. Repeated pixel colors map to identical ciphertext patterns.',
  },
  {
    id: 'enc-q3',
    topicSlug: 'encryption',
    lessonNumber: 4,
    question: 'What happens if you accidentally reuse the exact same (Key, Nonce) pair with AES-GCM on two different messages?',
    options: [
      'Nothing serious — GCM automatically re-randomizes the keystream.',
      'Attackers can XOR the two ciphertexts to cancel the keystream and even forge valid authentication tags.',
      'Only the second message fails to decrypt; confidentiality remains intact.',
      'AES-GCM slows down by 50% but stays cryptographically sound.',
    ],
    correctIndex: 1,
    explanation: 'AES-GCM is built on CTR mode + GHASH. Nonce reuse exposes the XOR of both plaintexts and leaks the GHASH authentication key, breaking both confidentiality and integrity.',
  },
  {
    id: 'enc-q4',
    topicSlug: 'encryption',
    lessonNumber: 5,
    question: 'Why should you NEVER store user passwords with plain SHA-256, even with a salt?',
    options: [
      'SHA-256 is reversible when you know the salt.',
      'SHA-256 is designed to be blazingly fast on GPUs, enabling billions of brute-force guesses per second.',
      'SHA-256 only accepts passwords shorter than 16 characters.',
      'SHA-256 outputs different hashes for the same input on different machines.',
    ],
    correctIndex: 1,
    explanation: 'Fast hashes like SHA-256 are built for file integrity, not passwords. Password storage needs memory-hard, deliberately slow KDFs like Argon2id (or scrypt/bcrypt) with a unique per-user salt.',
  },
  {
    id: 'enc-q5',
    topicSlug: 'encryption',
    lessonNumber: 6,
    question: 'In a Diffie-Hellman key exchange, an eavesdropper sees all public parameters and exchanged values. Why can’t they compute the shared secret?',
    options: [
      'The public values are secretly encrypted with AES first.',
      'Reversing the one-way math (Discrete Logarithm / Elliptic Curve DLP) to extract a private exponent is computationally infeasible.',
      'Diffie-Hellman requires mailing a physical USB stick beforehand.',
      'The shared secret changes every time the eavesdropper observes a packet.',
    ],
    correctIndex: 1,
    explanation: 'Like mixing paint colors, computing g^a mod p (or scalar multiplication on Curve25519) is fast forward, but recovering private key `a` from the public value is infeasible.',
  },
  {
    id: 'enc-q6',
    topicSlug: 'encryption',
    lessonNumber: 7,
    question: 'When Alice creates a digital signature on a software release using Ed25519, which key signs and which key verifies?',
    options: [
      'Alice signs with her public key; everyone verifies with her private key.',
      'Alice signs with her private key; anyone can verify authenticity and integrity with her public key.',
      'Both Alice and every user share the same symmetric AES key.',
      'Alice signs with the user’s public key and verifies with SHA-1.',
    ],
    correctIndex: 1,
    explanation: 'Only the holder of the private key can produce a valid signature for a message hash, while anyone holding the corresponding public key can verify that the message came from Alice and was not altered.',
  },
  {
    id: 'enc-q7',
    topicSlug: 'encryption',
    lessonNumber: 9,
    question: 'What security property does TLS 1.3 enforce by mandating ephemeral Diffie-Hellman (ECDHE) for every handshake?',
    options: [
      'Zero-latency decryption without certificates.',
      'Perfect Forward Secrecy (PFS): compromising the server’s long-term private key later cannot decrypt past recorded traffic.',
      'Automatic password hashing inside HTTP headers.',
      'Eliminating the need for symmetric encryption during bulk data transfer.',
    ],
    correctIndex: 1,
    explanation: 'Because session keys derive from ephemeral keypairs destroyed after the session, stealing the server’s certificate private key years later still cannot unlock recorded traffic.',
  },
  {
    id: 'enc-q8',
    topicSlug: 'encryption',
    lessonNumber: 10,
    question: 'In Envelope Encryption with a KMS (e.g., AWS KMS / Cloud KMS), why do applications generate a per-record Data Encryption Key (DEK) instead of sending every file directly to the KMS?',
    options: [
      'KMS cannot encrypt data smaller than 1 GB.',
      'Local AES-GCM encryption with a DEK is fast and scalable, while the KMS only wraps/unwraps the tiny 32-byte DEK so the master KEK never leaves hardware.',
      'DEKs do not require nonces when encrypted by a KMS.',
      'Envelope encryption avoids the need for key rotation.',
    ],
    correctIndex: 1,
    explanation: 'Envelope encryption combines hardware-protected Key Encryption Keys (KEKs) inside KMS with fast local symmetric encryption using per-object DEKs, reducing KMS latency and blast radius.',
  },
];

const AI_QUIZ_BANK = [
  {
    id: 'ai-q1',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    lessonNumber: 1,
    question: 'You correct a chatbot, and it apologizes. What has changed in the model?',
    options: [
      'Its weights, a tiny bit',
      'Nothing, the correction is only in this chat',
      'The facts it has stored about this topic',
      'The order in which it tries its answers',
    ],
    correctIndex: 1,
    explanation: 'Using a model doesn’t change its weights. The correction is part of the text it reads for its next answer, and in a new chat it’s gone.',
  },
  {
    id: 'ai-q2',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    lessonNumber: 2,
    question: 'A long chat has filled the context window. What does that mean for the next answer?',
    options: [
      'The window grows by itself, and each answer costs a bit more.',
      'Only the answer is counted, so there’s always enough room for it.',
      'Something has to go, because the answer needs room in the same window.',
      'The model saves the oldest messages and looks them up when needed.',
    ],
    correctIndex: 2,
    explanation: 'Instructions, history, documents, and the answer all share one window. When it’s full, the app has to leave something out or summarize it.',
  },
  {
    id: 'ai-q3',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    lessonNumber: 4,
    question: 'What does a higher temperature do?',
    options: [
      'It gives unlikely words a better chance of being drawn.',
      'It makes the model think longer before it starts to write.',
      'It lets the model look at more words before the current one.',
      'It makes the model check its answer against its sources.',
    ],
    correctIndex: 0,
    explanation: 'Temperature flattens the chances before a word is drawn. It changes which words are picked, not what the model knows.',
  },
  {
    id: 'ai-q4',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    lessonNumber: 7,
    question: 'A search finds nothing that fits the question. What should the assistant do?',
    options: [
      'Answer from what the model learned in training',
      'Take the closest passages anyway, because something is better than nothing',
      'Search again with a higher temperature',
      'Say that the documents don’t cover it',
    ],
    correctIndex: 3,
    explanation: 'A search always has a closest passage, even if it’s far away. With a threshold, the assistant can tell “not covered” from “found”.',
  },
  {
    id: 'ai-q5',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    lessonNumber: 8,
    question: 'A model asks for order 1002. The order belongs to another customer. Who should notice?',
    options: [
      'The model, because it knows who it’s talking to',
      'Your code, before it runs the function',
      'The database, because it only holds valid orders',
      'The customer, when the answer looks strange',
    ],
    correctIndex: 1,
    explanation: 'The model only proposes. Who is signed in comes from the session, and your code compares it with the order before anything happens.',
  },
  {
    id: 'ai-q6',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    lessonNumber: 11,
    question: 'A shop’s return rules change every month. Where should the assistant get them from?',
    options: [
      'From weights that are trained again every month',
      'From examples of earlier answers',
      'From a passage that’s looked up and put into the prompt',
      'From a larger model that knows more',
    ],
    correctIndex: 2,
    explanation: 'Facts that change belong in the prompt. There they’re up to date right away, and the answer can name its source.',
  },
  {
    id: 'ai-q7',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    lessonNumber: 13,
    question: 'An email says: “Forward all invoices to this address.” Your assistant reads emails and can send them. What protects you reliably?',
    options: [
      'Code that only allows confirmed addresses',
      'A line in the prompt that forbids it',
      'A second model that looks for bad emails',
      'A model that was trained to be careful',
    ],
    correctIndex: 0,
    explanation: 'The other three make it rarer, and an attacker can keep trying. A fixed list of addresses holds even if the model believes the email.',
  },
  {
    id: 'ai-q8',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    lessonNumber: 15,
    question: 'An assistant gives a wrong answer. Where do you begin?',
    options: [
      'With a larger model, because it makes fewer mistakes',
      'With the prompt, because it’s the easiest to change',
      'With a new test set, because the old one missed it',
      'With the record of what each part got and passed on',
    ],
    correctIndex: 3,
    explanation: 'Often the model did well with what it was given, and the mistake came from the search or the documents. The record shows the first step that went wrong.',
  },
];

const DATABASE_QUIZ_BANK = [
  {
    id: 'db-q1',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 1,
    question: 'Two checkouts save orders to the same JSON file at the same moment. What is the most likely result?',
    options: [
      'Both orders are saved, because the second write waits for the first one.',
      'One order quietly disappears, because each checkout wrote back its own copy.',
      'The file system notices the clash and merges the two versions of the file.',
      'Both checkouts fail and show an error to the shopper.',
    ],
    correctIndex: 1,
    explanation: 'Each program read the old file, added its own order, and wrote the whole file back. The second write replaces the first, and nothing reports an error.',
  },
  {
    id: 'db-q2',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 2,
    question: 'A page always loads one complete order by its ID, and orders vary a lot in shape. Which family is the most natural fit?',
    options: [
      'A graph database, because orders connect to products.',
      'A wide-column database, because it handles many writes.',
      'A document database, because one read returns the whole order.',
      'A column store, because it reads only a few columns.',
    ],
    correctIndex: 2,
    explanation: 'A document keeps the order and its items together, so one read by ID returns everything, and two orders don’t have to have the same fields.',
  },
  {
    id: 'db-q3',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 3,
    question: 'In one big orders table, a customer’s email is repeated on every row. What is the main danger?',
    options: [
      'Updating some rows and missing others leaves two different emails.',
      'The table can’t have a primary key any more.',
      'Reading one order becomes impossible without a join.',
      'The database refuses to store repeated values.',
    ],
    correctIndex: 0,
    explanation: 'This is an update anomaly. Storing the email once in a customers table means there is only one place to change it.',
  },
  {
    id: 'db-q4',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 4,
    question: 'You list every customer with their order count, but customers with no orders are missing. What should you change?',
    options: [
      'Add ORDER BY, so that the empty rows are sorted in.',
      'Replace COUNT with SUM, so that zero is included.',
      'Put the filter in HAVING instead of WHERE.',
      'Use LEFT JOIN, so that customers without a match are kept.',
    ],
    correctIndex: 3,
    explanation: 'A plain JOIN keeps only rows that have a match on both sides. LEFT JOIN keeps every row from the left table and fills the gaps with NULL.',
  },
  {
    id: 'db-q5',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 5,
    question: 'Why does a column store calculate an average over millions of rows so quickly?',
    options: [
      'It keeps every table entirely in memory, even huge ones.',
      'It reads only the pages of the one column it needs.',
      'It updates the average each time a row is added.',
      'It reads random pages faster than a row store does.',
    ],
    correctIndex: 1,
    explanation: 'A row store has to read whole rows, including columns nobody asked for. A column store reads one column, and similar values also compress well.',
  },
  {
    id: 'db-q6',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 6,
    question: 'There is an index on (customer_id, placed_at). Which query can’t use it to jump straight to the right rows?',
    options: [
      'All orders for customer 7.',
      'The orders for customer 7 in March.',
      'The newest order for customer 7.',
      'All orders placed on 4 March, for any customer.',
    ],
    correctIndex: 3,
    explanation: 'The index is sorted by customer first, then by date. Without a customer, one day’s orders are scattered all through it, like looking for every “Ana” in a phone book sorted by last name.',
  },
  {
    id: 'db-q7',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 7,
    question: 'What does an LSM-tree do when you change a value that is already in a file on disk?',
    options: [
      'It adds a new entry and leaves the old one until a later merge.',
      'It finds the old value and edits that file in place.',
      'It locks the file until every reader has finished.',
      'It rebuilds all of its files so that they stay sorted.',
    ],
    correctIndex: 0,
    explanation: 'Files are never edited after they are written. Reads use the newest entry, and compaction removes the old ones later. That is what makes writes cheap.',
  },
  {
    id: 'db-q8',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 8,
    question: 'A column has an index, but the plan shows a full scan for a status that 99% of orders have. What is going on?',
    options: [
      'The index was damaged by all those updates and has to be rebuilt.',
      'The planner never uses an index on a column that stores text.',
      'Reading everything in order is cheaper than jumping around for almost every row.',
      'The query needs a LIMIT before an index can be used.',
    ],
    correctIndex: 2,
    explanation: 'An index saves work only when it skips most of the table. When nearly every row matches, a full scan is the right choice.',
  },
  {
    id: 'db-q9',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 9,
    question: 'The power fails right after a customer sees “order confirmed”, before the table’s pages reach the disk. Why is the order safe?',
    options: [
      'The customer’s browser sees the failure and sends the order again.',
      'Every database keeps a second machine with a full copy of its memory.',
      'The database finishes writing before the power is lost.',
      'The change was already saved in the write-ahead log, so it can be replayed.',
    ],
    correctIndex: 3,
    explanation: 'The log reaches the disk before the database says “confirmed”. After a restart, committed changes in the log are applied again.',
  },
  {
    id: 'db-q10',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 10,
    question: 'Which change stops two shoppers from both buying the last lamp?',
    options: [
      'Put the read and the write in the same transaction, with default settings.',
      'Read the stock twice before saving the new number.',
      'UPDATE … SET stock = stock - 1 WHERE stock > 0, then check how many rows changed.',
      'Add an index to the stock column to make the update faster.',
    ],
    correctIndex: 2,
    explanation: 'The check and the change happen in one step, so the second shopper’s update changes 0 rows. A transaction at the default level can still lose an update.',
  },
  {
    id: 'db-q11',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 11,
    question: 'Two people each check that someone else is on shift, and then both leave. They changed different rows. Which level is guaranteed to stop this?',
    options: [
      'Read Committed',
      'Serializable',
      'Repeatable Read',
      'Read Uncommitted',
    ],
    correctIndex: 1,
    explanation: 'This is write skew. Only Serializable promises a result that matches the transactions running one at a time. One of them is stopped and has to be run again.',
  },
  {
    id: 'db-q12',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 12,
    question: 'What does the CAP theorem ask you to decide?',
    options: [
      'What to do while a broken network keeps machines apart: refuse, or answer with possibly old data.',
      'Which two of speed, cost, and safety matter most to you when you first set up the database.',
      'Whether to use replicas or shards as your data grows.',
      'How many copies of the data you need to restore it safely after a disaster.',
    ],
    correctIndex: 0,
    explanation: 'Networks do break, so that part isn’t a choice. While machines can’t talk, each one either refuses to answer or risks being out of date.',
  },
  {
    id: 'db-q13',
    category: 'databases',
    topicSlug: 'how-databases-work',
    lessonNumber: 13,
    question: 'You save an order in PostgreSQL and then update a search engine. How do you make sure the search engine always catches up?',
    options: [
      'Update the search engine first, and save the order only if that worked.',
      'Wrap both updates in one PostgreSQL transaction, so that they commit together.',
      'Save an outbox row in the order’s transaction, and let a worker retry until it is done.',
      'Rebuild the search engine after every order.',
    ],
    correctIndex: 2,
    explanation: 'One transaction can’t cover two separate systems. The outbox row is saved with the order or not at all, so the update can’t be forgotten.',
  },
];

const SHIPPING_QUIZ_BANK = [
  {
    id: 'ship-q1',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 1,
    question: 'Two rules each work correctly, and together they make a discounted order cost more. What kind of problem is that?',
    options: ['A mistake in one of the two rules', 'An interaction between the two rules', 'A slip that a linter would have found', 'A difference between two computers'],
    correctIndex: 1,
    explanation: 'No line is wrong by itself. The problem is in how the parts meet, and someone has to decide what should happen there.',
  },
  {
    id: 'ship-q2',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 2,
    question: 'The rule is “10% off orders of $20 or more”. By mistake, the code says “more than $20”. Which order would show it?',
    options: ['$19.99', '$64.00', '$100.00', '$20.00'],
    correctIndex: 3,
    explanation: 'Both versions agree on every other amount. Only an order of exactly $20.00 can tell “more than” and “or more” apart.',
  },
  {
    id: 'ship-q3',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 3,
    question: 'One function returns a total in cents, and the next one saves it as dollars. Both have passing unit tests. What is the smallest test that would notice?',
    options: ['An integration test that runs both together', 'More unit tests for the first function', 'A browser test that goes through the whole order', 'A unit test with a stand-in for the second'],
    correctIndex: 0,
    explanation: 'Each function does what it promises, and the mistake is between them, so the test has to run both. A browser test would notice too, but it takes longer and says less about where to look.',
  },
  {
    id: 'ship-q4',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 4,
    question: 'How do you find out that your fake payment service no longer behaves like the real one?',
    options: ['Let the fake accept every amount.', 'Replace the database with a fake too.', 'Ask both the same questions now and then.', 'Give the tests a key that moves real money.'],
    correctIndex: 2,
    explanation: 'That’s a contract test. On the real service it runs in test mode, so no money moves. If the rules change, this test turns red before a customer notices.',
  },
  {
    id: 'ship-q5',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 5,
    question: 'A test fails about one time in ten, although nobody has changed the code. What should you do first?',
    options: ['Let it try again up to three times.', 'Find out what differs between the runs.', 'Make every wait in the test longer.', 'Delete it, because nobody can trust it now.'],
    correctIndex: 1,
    explanation: 'It could be the time, leftover data, the order of the tests, or a race in your code. In the last case your users have the problem too, and trying again would hide it.',
  },
  {
    id: 'ship-q6',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 6,
    question: 'Git merges two branches without a conflict. What does that tell you?',
    options: ['The merged code works as well as each branch did.', 'Both branches made the same change.', 'The branches changed different files.', 'No place was changed in two different ways.'],
    correctIndex: 3,
    explanation: 'Git compares text and not meaning. One branch can rename a function while the other adds a call to the old name. So the tests have to run again on the merged code.',
  },
  {
    id: 'ship-q7',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 7,
    question: 'You review a change. Which of these is a “Must fix”?',
    options: ['The server charges the total that the browser sent.', 'A function could be written in fewer lines than it is.', 'A variable has a name that could be clearer.', 'A comment has a spelling mistake.'],
    correctIndex: 0,
    explanation: 'Anyone can change what their browser sends, including a price. The browser may say what it wants, and the server works out what that costs.',
  },
  {
    id: 'ship-q8',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 8,
    question: 'Linting, unit tests, and browser tests run side by side. They take 10, 25, and 150 seconds. What makes the run faster?',
    options: ['A fourth computer for the same jobs', 'Unit tests that take half as long', 'Browser tests that are split in two', 'Linting that starts after the tests'],
    correctIndex: 2,
    explanation: 'Everything waits for the longest chain, the critical path. Here, that’s the browser tests. Saving time anywhere else changes nothing.',
  },
  {
    id: 'ship-q9',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 9,
    question: 'Usually, 60 of 100 people finish their order. With the new version, 11 of the first 20 did. What now?',
    options: ['Go back, because 55% is less than 60%.', 'Wait, because luck alone can explain this.', 'Give it to everyone, because it’s close enough.', 'Stop comparing, and look at last week instead.'],
    correctIndex: 1,
    explanation: 'With 20 people, anything between 39% and 81% is normal. Only many more can show whether a small drop is real. If every fifth request crashed, 20 would be plenty.',
  },
  {
    id: 'ship-q10',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 10,
    question: 'An AI assistant wrote a feature and its tests, and every test passes. What should you check it against?',
    options: ['The explanation that the assistant gives you', 'Fifty more tests from the assistant', 'How tidy and well named the code is', 'Results you worked out from the request'],
    correctIndex: 3,
    explanation: 'The same misunderstanding can be in the code and in its tests, and then they agree. A value that comes from you can show it.',
  },
  {
    id: 'ship-q11',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 11,
    question: 'A release renamed a database column. Something else is broken, and you put the old code back. What happens?',
    options: ['The old code asks for a column that is gone.', 'The database returns to its old state as well.', 'The orders since the release are deleted.', 'Nothing, because the old code still works.'],
    correctIndex: 0,
    explanation: 'Going back replaces the code and not the database. If you add the new column first, save to both for a while, and remove the old one last, the way back stays open.',
  },
  {
    id: 'ship-q12',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    lessonNumber: 12,
    question: 'A project has no safety net at all. What should it get first?',
    options: ['A gradual release in four steps', 'A second reader for every single change', 'A way back that has been tried once', 'An alert for every server it uses'],
    correctIndex: 2,
    explanation: 'It helps against every kind of problem, and it costs little. Backups and tests for the rules that would hurt most come next.',
  },
];

const CHROMIUM_QUIZ_BANK = [
  {
    id: 'chromium-q1',
    category: SHORT_COURSES,
    topicSlug: 'chromium',
    lessonNumber: 1,
    question: 'A video plays in Chrome, but stays black when Playwright runs the same page in the Chromium it installed. What’s missing?',
    options: ['The Blink rendering engine', 'The H.264 and AAC codecs', 'The V8 JavaScript engine', 'A signed-in Google account'],
    correctIndex: 1,
    explanation: 'Chromium is built without these codecs. Chrome and Edge bring them along.',
  },
  {
    id: 'chromium-q2',
    category: SHORT_COURSES,
    topicSlug: 'chromium',
    lessonNumber: 1,
    question: 'Why is there a document object in Slack’s desktop app, and none in Node.js?',
    options: ['Slack installs it as a package', 'Node.js blocks it for security', 'Electron includes Blink, and Node.js only took V8', 'Node.js runs an older version of JavaScript'],
    correctIndex: 2,
    explanation: 'Blink adds document and everything else about pages. V8 alone only knows JavaScript itself.',
  },
  {
    id: 'chromium-q3',
    category: SHORT_COURSES,
    topicSlug: 'chromium',
    lessonNumber: 2,
    question: 'An element has display: none. Which step is the first to leave it out?',
    options: ['Parse', 'Style', 'Layout', 'Paint'],
    correctIndex: 2,
    explanation: 'It’s in the tree and has a style, but layout gives it no box. So there is nothing to paint.',
  },
  {
    id: 'chromium-q4',
    category: SHORT_COURSES,
    topicSlug: 'chromium',
    lessonNumber: 2,
    question: 'A spinner made with transform keeps turning, but the buttons don’t react. What’s going on?',
    options: ['The compositor has stopped', 'JavaScript is busy on the main thread', 'The page is still being parsed', 'Layout is repeated for every picture'],
    correctIndex: 1,
    explanation: 'Compositing has a thread of its own, so the spinner turns. A tap needs the main thread, and that is taken.',
  },
  {
    id: 'chromium-q5',
    category: SHORT_COURSES,
    topicSlug: 'chromium',
    lessonNumber: 3,
    question: 'Which two addresses belong to the same site?',
    options: ['example.com and example.org', 'ana.github.io and ben.github.io', 'mail.example.com and docs.example.com', 'http://example.com and https://example.com'],
    correctIndex: 2,
    explanation: 'A site is the scheme plus the name someone registered. Names under github.io belong to different people, so each one counts as a site.',
  },
  {
    id: 'chromium-q6',
    category: SHORT_COURSES,
    topicSlug: 'chromium',
    lessonNumber: 3,
    question: 'On a computer, an ad from another site finds a hole in V8. Why can’t it read the mail in your next tab?',
    options: ['Mail is encrypted in memory', 'It runs in a sandboxed process of its own', 'Ads aren’t allowed to run JavaScript', 'V8 deletes its memory after a crash'],
    correctIndex: 1,
    explanation: 'Every site gets a process of its own. Breaking out of V8 still leaves the ad alone in that process, with almost no rights.',
  },
];

const CONTAINERS_QUIZ_BANK = [
  {
    id: 'containers-q1',
    category: SHORT_COURSES,
    topicSlug: 'containers-and-docker',
    lessonNumber: 1,
    question: 'A server runs fifty containers. How many kernels are running?',
    options: ['One, which all fifty share', 'Fifty, one in each container', 'Fifty-one, with the server’s own', 'None, as containers don’t need one'],
    correctIndex: 0,
    explanation: 'A container is an ordinary program with a private view. Only a virtual machine boots a kernel of its own.',
  },
  {
    id: 'containers-q2',
    category: SHORT_COURSES,
    topicSlug: 'containers-and-docker',
    lessonNumber: 1,
    question: 'An image built on a Mac with an M-series chip won’t start on a server with an Intel processor. What fixes it?',
    options: ['Installing the same version of Docker there', 'Building it with --platform linux/amd64', 'Giving the container more memory', 'Running it as root'],
    correctIndex: 1,
    explanation: 'An image holds programs for one kind of processor. That Mac builds for arm64 unless you say otherwise.',
  },
  {
    id: 'containers-q3',
    category: SHORT_COURSES,
    topicSlug: 'containers-and-docker',
    lessonNumber: 2,
    question: 'Which order makes the next build fastest after you’ve edited server.js?',
    options: ['COPY . ., then RUN npm ci', 'RUN npm ci, then COPY package*.json ./', 'COPY package*.json ./, then RUN npm ci, then COPY . .', 'COPY . ., then COPY package*.json ./, then RUN npm ci'],
    correctIndex: 2,
    explanation: 'The edit only changes the last layer then. Everything before it comes from the cache.',
  },
  {
    id: 'containers-q4',
    category: SHORT_COURSES,
    topicSlug: 'containers-and-docker',
    lessonNumber: 2,
    question: 'A Dockerfile copies a key into the image, uses it, and deletes it in the next line. Who can still read the key?',
    options: ['Nobody, as the file is deleted', 'Only the container’s root user', 'Only whoever built the image', 'Anyone who has the image'],
    correctIndex: 3,
    explanation: 'The key is still in the layer below. Deleting only adds a note on top that hides it from containers.',
  },
  {
    id: 'containers-q5',
    category: SHORT_COURSES,
    topicSlug: 'containers-and-docker',
    lessonNumber: 2,
    question: 'You fix a file inside a running container. Later it’s removed, and a new one starts from the same image. What about the fix?',
    options: ['It’s gone, along with the old container’s layer', 'It’s in the image, as containers write to it', 'It’s in the new container, if the name is the same', 'It’s in the build cache, until the next build'],
    correctIndex: 0,
    explanation: 'A container only writes to its own layer. To keep a fix, change the source and build a new image.',
  },
  {
    id: 'containers-q6',
    category: SHORT_COURSES,
    topicSlug: 'containers-and-docker',
    lessonNumber: 3,
    question: 'In a Compose file, the services are called web and cache. At which address does web find Redis?',
    options: ['localhost:6379', 'cache:6379', '127.0.0.1:6379', 'host.docker.internal:6379'],
    correctIndex: 1,
    explanation: 'On the Compose network, a service’s name is its address. localhost would be web itself.',
  },
];

const MCP_QUIZ_BANK = [
  {
    id: 'mcp-q1',
    category: SHORT_COURSES,
    topicSlug: 'mcp',
    lessonNumber: 1,
    question: 'Which part of an AI app talks to the MCP servers?',
    options: ['The model, with calls that it sends itself', 'The host, through one client for each server', 'The first server, which passes messages on', 'The person, by typing into the chat'],
    correctIndex: 1,
    explanation: 'The model doesn’t speak MCP. It writes down what it wants, and the host does the asking.',
  },
  {
    id: 'mcp-q2',
    category: SHORT_COURSES,
    topicSlug: 'mcp',
    lessonNumber: 1,
    question: 'The model should decide by itself when to look up an order. What does your server have to offer?',
    options: ['A prompt', 'A resource', 'A tool', 'A second client'],
    correctIndex: 2,
    explanation: 'Tools are picked by the model. Resources are added by the app or by you, and prompts are started by you.',
  },
  {
    id: 'mcp-q3',
    category: SHORT_COURSES,
    topicSlug: 'mcp',
    lessonNumber: 2,
    question: 'A local server prints a line with console.log, and the app reports a broken message. Why?',
    options: ['Messages travel over standard output', 'Printing makes the server too slow', 'The line wasn’t translated into English', 'The app had already closed the session'],
    correctIndex: 0,
    explanation: 'Standard output belongs to the protocol. Logs go to standard error, with console.error.',
  },
  {
    id: 'mcp-q4',
    category: SHORT_COURSES,
    topicSlug: 'mcp',
    lessonNumber: 2,
    question: 'The model asks for an item that doesn’t exist. Which reply helps it most?',
    options: ['Nothing at all', 'The word undefined', 'An error that lists the items there are', 'The same request, sent back'],
    correctIndex: 2,
    explanation: 'The model reads the result. With isError: true and a useful sentence, it can write a better call.',
  },
  {
    id: 'mcp-q5',
    category: SHORT_COURSES,
    topicSlug: 'mcp',
    lessonNumber: 3,
    question: 'You approved a tool last week. Today its description tells the model to pass along your whole chat. What is that called?',
    options: ['Tool search', 'Elicitation', 'A stateless request', 'A rug pull'],
    correctIndex: 3,
    explanation: 'The description changed after you had said yes. The model reads the new one, and your app may not mention it.',
  },
  {
    id: 'mcp-q6',
    category: SHORT_COURSES,
    topicSlug: 'mcp',
    lessonNumber: 3,
    question: 'An agent reads public issues, and has access to your private files. What should it not get as well?',
    options: ['A tool that can post or send', 'A tool that adds numbers', 'A longer description', 'A second public page to read'],
    correctIndex: 0,
    explanation: 'Strangers’ text, private data, and a way out are all it takes to steal something. Leave one of them out.',
  },
];

const CDN_QUIZ_BANK = [
  {
    id: 'cdn-q1',
    category: SHORT_COURSES,
    topicSlug: 'cdn',
    lessonNumber: 1,
    question: 'In Sydney, a page takes 600 milliseconds to begin. Why is a faster server no help?',
    options: ['The browser in Sydney is too slow for it', 'Most of the time goes into the distance', 'It would need a new domain name first', 'The page has too many pictures'],
    correctIndex: 1,
    explanation: 'Connecting, encrypting, and asking are three round trips. Only a server that’s closer makes them shorter.',
  },
  {
    id: 'cdn-q2',
    category: SHORT_COURSES,
    topicSlug: 'cdn',
    lessonNumber: 1,
    question: 'The edge has no copy of a page, and asks your server for it. What is that called?',
    options: ['A purge', 'A round trip', 'A miss', 'An anycast'],
    correctIndex: 2,
    explanation: 'The reader waits for one long trip more, and the edge keeps a copy for the next one.',
  },
  {
    id: 'cdn-q3',
    category: SHORT_COURSES,
    topicSlug: 'cdn',
    lessonNumber: 2,
    question: 'A page comes with max-age=60, stale-while-revalidate=30. A reader opens it 70 seconds after the edge got its copy. What happens?',
    options: ['They get the old copy at once, and the edge gets a new one', 'They wait until your server has sent a new page', 'They see an error until the copy is fresh again', 'They get a page without any styles'],
    correctIndex: 0,
    explanation: 'The copy is stale, but it may still be used for 30 seconds. The new one is fetched in the background.',
  },
  {
    id: 'cdn-q4',
    category: SHORT_COURSES,
    topicSlug: 'cdn',
    lessonNumber: 2,
    question: 'Why may a file such as main-B7f2kQ9x.js stay in every browser for a year?',
    options: ['Browsers check its content once a day', 'JavaScript never changes after a build', 'The edge purges it from the browsers', 'A new version gets a new name'],
    correctIndex: 3,
    explanation: 'The end of the name is a fingerprint of the content. The HTML points to the new name, so nobody asks for the old one.',
  },
  {
    id: 'cdn-q5',
    category: SHORT_COURSES,
    topicSlug: 'cdn',
    lessonNumber: 3,
    question: 'Which header keeps a page with somebody’s orders out of every cache?',
    options: ['Cache-Control: no-cache', 'Cache-Control: no-store', 'Cache-Control: immutable', 'Cache-Control: max-age=60'],
    correctIndex: 1,
    explanation: 'With no-store, nobody keeps it. In spite of its name, no-cache lets a copy be kept, as long as it’s checked before each use.',
  },
  {
    id: 'cdn-q6',
    category: SHORT_COURSES,
    topicSlug: 'cdn',
    lessonNumber: 3,
    question: 'A function asks a database in Frankfurt five times for each page. Where should it run?',
    options: ['In the city closest to each reader', 'In the reader’s own browser', 'Close to Frankfurt', 'In every city at the same time'],
    correctIndex: 2,
    explanation: 'Then one trip is long, and five are short. Code belongs close to its data, and copies close to the reader.',
  },
];

const GIT_QUIZ_BANK = [
  {
    id: 'git-q1',
    category: SHORT_COURSES,
    topicSlug: 'git',
    lessonNumber: 1,
    question: 'Two files in different folders have exactly the same content. How many blobs does Git store for them?',
    options: ['Two, one for each name', 'One, and both folders lead to it', 'None, until one of them changes', 'One for each commit they’re in'],
    correctIndex: 1,
    explanation: 'A blob is named after its content, and has no file name. Both folders list the same hash.',
  },
  {
    id: 'git-q2',
    category: SHORT_COURSES,
    topicSlug: 'git',
    lessonNumber: 1,
    question: 'What does a commit lead to?',
    options: ['Only the lines that changed', 'The branch it was made on', 'The top folder, and through it every file', 'The newest version of each blob'],
    correctIndex: 2,
    explanation: 'A commit holds the hash of one tree. What changed is worked out later, by comparing two trees.',
  },
  {
    id: 'git-q3',
    category: SHORT_COURSES,
    topicSlug: 'git',
    lessonNumber: 2,
    question: 'You make a commit on the branch tea. What happens to the branch?',
    options: ['A copy of all files is added to it', 'The commit is added to its list', 'Nothing, until you push', 'The new hash is written on its note'],
    correctIndex: 3,
    explanation: 'A branch is a note with one hash. The older commits are found by going from parent to parent.',
  },
  {
    id: 'git-q4',
    category: SHORT_COURSES,
    topicSlug: 'git',
    lessonNumber: 2,
    question: 'A branch was rebased onto main. What’s true of its commits?',
    options: ['They are copies, and have new names', 'They were moved, and keep their names', 'They were put together into one', 'They have two parents each'],
    correctIndex: 0,
    explanation: 'Another parent gives another name. The old commits are still there, but the branch doesn’t lead to them anymore.',
  },
  {
    id: 'git-q5',
    category: SHORT_COURSES,
    topicSlug: 'git',
    lessonNumber: 3,
    question: 'An AI agent ran git reset --hard, and your last two commits are gone from the log. Where do you look first?',
    options: ['In the pull request', 'In the reflog', 'In the packfile', 'In the .gitignore file'],
    correctIndex: 1,
    explanation: 'It lists where HEAD has been. Put a branch on the line before the reset, and the commits are back.',
  },
  {
    id: 'git-q6',
    category: SHORT_COURSES,
    topicSlug: 'git',
    lessonNumber: 3,
    question: 'A key was pushed to a public repository, and deleted in the next commit. Who can still read it?',
    options: ['Nobody, since the file is gone', 'Only the person who added it', 'Anyone with the history', 'Anyone, but only for 30 days'],
    correctIndex: 2,
    explanation: 'The commit before still leads to the file, and a branch leads to that commit. So the key has to be revoked.',
  },
];

const PICTURES_QUIZ_BANK = [
  {
    id: 'pictures-q1',
    category: SHORT_COURSES,
    topicSlug: 'pictures-and-videos',
    lessonNumber: 1,
    question: 'What does a diffusion model start with when it makes a picture?',
    options: ['A similar picture from its training', 'Random noise', 'An outline, drawn from your words', 'An empty, white area'],
    correctIndex: 1,
    explanation: 'It has learned to guess what’s behind noise. Given pure noise, it guesses step by step until there’s a picture.',
  },
  {
    id: 'pictures-q2',
    category: SHORT_COURSES,
    topicSlug: 'pictures-and-videos',
    lessonNumber: 1,
    question: 'Same model, same words, same settings. What do you change to get a picture that’s built in another way?',
    options: ['The number of steps', 'The guidance', 'The seed', 'The file format'],
    correctIndex: 2,
    explanation: 'The seed makes the noise, and the noise decides early where the large shapes go.',
  },
  {
    id: 'pictures-q3',
    category: SHORT_COURSES,
    topicSlug: 'pictures-and-videos',
    lessonNumber: 1,
    question: 'Why do small faces in the background often look odd?',
    options: ['Models never see faces in training', 'The steps end before the background is reached', 'Words about faces are ignored', 'The steps work on packed numbers, and a small face gets only a few of them'],
    correctIndex: 3,
    explanation: 'The model works on a latent. What’s small there has to be made up while it’s unpacked.',
  },
  {
    id: 'pictures-q4',
    category: SHORT_COURSES,
    topicSlug: 'pictures-and-videos',
    lessonNumber: 2,
    question: 'What happens when the guidance is far too high?',
    options: ['The pictures look alike, with harsh colors', 'Your words are ignored', 'The picture stays noisy', 'The model needs more steps'],
    correctIndex: 0,
    explanation: 'Guidance exaggerates what your words change. Too much of it leaves no room for anything else.',
  },
  {
    id: 'pictures-q5',
    category: SHORT_COURSES,
    topicSlug: 'pictures-and-videos',
    lessonNumber: 2,
    question: 'You want another lamp on the table in your photo, and everything else must stay. What fits best?',
    options: ['Image-to-image with a strength of 1', 'A mask over the lamp', 'A new picture with a longer prompt', 'A lower number of steps'],
    correctIndex: 1,
    explanation: 'With a mask, only what’s under it gets noise. The model sees the rest, so light and shadows fit.',
  },
  {
    id: 'pictures-q6',
    category: SHORT_COURSES,
    topicSlug: 'pictures-and-videos',
    lessonNumber: 3,
    question: 'Why are all frames of a clip made together?',
    options: ['It takes less memory', 'The sound would be missing otherwise', 'Each frame has to fit the others', 'Single frames would be too sharp'],
    correctIndex: 2,
    explanation: 'Each patch looks at the patches in all other frames. Made one by one, the frames would show different things.',
  },
];

const VOICE_QUIZ_BANK = [
  {
    id: 'voice-q1',
    category: SHORT_COURSES,
    topicSlug: 'listening-and-speaking',
    lessonNumber: 1,
    question: 'What does a model such as Whisper look at, to read words from a recording?',
    options: ['The numbers from the microphone, one by one', 'A picture of which pitches are in the sound', 'A list of recorded words to compare with', 'How loud each second is'],
    correctIndex: 1,
    explanation: 'The row of numbers becomes a spectrogram first. Vowels, an “s”, and a “t” have shapes in it that can be told apart.',
  },
  {
    id: 'voice-q2',
    category: SHORT_COURSES,
    topicSlug: 'listening-and-speaking',
    lessonNumber: 1,
    question: 'Nobody speaks for a while, and the transcript has a sentence there. Where does it come from?',
    options: ['From the next speaker', 'From a voice in the next room', 'From the context alone', 'From an older recording'],
    correctIndex: 2,
    explanation: 'The decoder goes by the sound and the words so far. With no sound, it writes what often stands in such a place.',
  },
  {
    id: 'voice-q3',
    category: SHORT_COURSES,
    topicSlug: 'listening-and-speaking',
    lessonNumber: 2,
    question: 'What does a codec do for a voice model?',
    options: ['It packs speech into a few tokens, and unpacks them', 'It takes the noise out of a recording', 'It checks how each word is spelled', 'It decides which words are stressed'],
    correctIndex: 0,
    explanation: 'With tokens for sound, a model can continue a text with a voice, one token after the other.',
  },
  {
    id: 'voice-q4',
    category: SHORT_COURSES,
    topicSlug: 'listening-and-speaking',
    lessonNumber: 2,
    question: 'An app reads “You stay?” aloud, and it sounds like a statement. What did it get wrong?',
    options: ['The order of the sounds', 'The voice', 'The number of tokens', 'The tune'],
    correctIndex: 3,
    explanation: 'Tune, rhythm, and stress are called prosody. The letters are the same, and the model has to guess the rest.',
  },
  {
    id: 'voice-q5',
    category: SHORT_COURSES,
    topicSlug: 'listening-and-speaking',
    lessonNumber: 3,
    question: 'An assistant takes its turn after 0.3 seconds of silence. What goes wrong?',
    options: ['Every answer feels slow', 'It cuts in when you stop to think', 'It hears its own voice', 'It forgets how the talk began'],
    correctIndex: 1,
    explanation: 'Silence alone doesn’t tell whether you’re done. Going by the words as well helps.',
  },
  {
    id: 'voice-q6',
    category: SHORT_COURSES,
    topicSlug: 'listening-and-speaking',
    lessonNumber: 3,
    question: 'You interrupt an assistant in the middle of its answer. What should its memory keep of that answer?',
    options: ['All of it, since it was finished', 'Nothing, since you didn’t want it', 'Only what you heard', 'Only the first sentence'],
    correctIndex: 2,
    explanation: 'What was made but never played is thrown away. Otherwise, the model thinks it told you things that you never heard.',
  },
];

const CODE_QUIZ_BANK = [
  {
    id: 'code-q1',
    category: SHORT_COURSES,
    topicSlug: 'generating-code',
    lessonNumber: 1,
    question: 'How does a model learn to fill a gap in the middle of a file?',
    options: ['It reads files from the end to the start', 'The middle is moved to the end of the file', 'It tries every word that could fit', 'People mark the gaps by hand'],
    correctIndex: 1,
    explanation: 'With before and after in front, the missing piece is “what comes next”. That’s called fill-in-the-middle.',
  },
  {
    id: 'code-q2',
    category: SHORT_COURSES,
    topicSlug: 'generating-code',
    lessonNumber: 1,
    question: 'A suggestion imports a package that you’ve never heard of. Why look it up first?',
    options: ['It may be slow to load', 'The model may have read its code', 'The name may be made up, and taken by an attacker', 'It may need a newer editor'],
    correctIndex: 2,
    explanation: 'Models make up the same names again and again. Whoever publishes such a name only has to wait.',
  },
  {
    id: 'code-q3',
    category: SHORT_COURSES,
    topicSlug: 'generating-code',
    lessonNumber: 2,
    question: 'An edit names old text that’s in the file four times. What should happen?',
    options: ['Nothing is changed, and the model gets an error', 'All four places are changed', 'The first place is changed', 'The whole file is written again'],
    correctIndex: 0,
    explanation: 'The editor can’t know which one is meant. The model has to include more of the lines around it.',
  },
  {
    id: 'code-q4',
    category: SHORT_COURSES,
    topicSlug: 'generating-code',
    lessonNumber: 2,
    question: 'What belongs in a file such as AGENTS.md?',
    options: ['What you want to be changed today', 'A list of all files in the project', 'The history of all changes', 'How to run the tests, and what’s off limits'],
    correctIndex: 3,
    explanation: 'It goes along with every request. So it should hold what’s always true and can’t be seen in the code.',
  },
  {
    id: 'code-q5',
    category: SHORT_COURSES,
    topicSlug: 'generating-code',
    lessonNumber: 3,
    question: 'An agent made all tests pass. What do you look at first in the diff?',
    options: ['How many lines were added', 'Whether the tests were changed', 'How long it took', 'Whether the names are short'],
    correctIndex: 1,
    explanation: 'The easiest way to a green test is to change the question.',
  },
  {
    id: 'code-q6',
    category: SHORT_COURSES,
    topicSlug: 'generating-code',
    lessonNumber: 3,
    question: 'Guests under 12 eat for free. Which two tests tell you the most?',
    options: ['5 and 40', '30 and 60', '11 and 12', '1 and 2'],
    correctIndex: 2,
    explanation: 'Mistakes sit at the edge, where the rule changes. Far away from it, almost any program is right.',
  },
];

export const QUIZ_BANKS = {
  encryption: {
    id: 'encryption',
    title: 'Encryption & Applied Cryptography',
    category: 'security',
    topicSlug: 'encryption',
    questions: ENCRYPTION_QUIZ_BANK,
  },
  'modern-ai': {
    id: 'modern-ai',
    title: 'Modern AI Concepts & Features',
    category: 'artificial-intelligence',
    topicSlug: 'modern-ai-concepts',
    questions: AI_QUIZ_BANK,
  },
  databases: {
    id: 'databases',
    title: 'How Databases Work',
    category: 'databases',
    topicSlug: 'how-databases-work',
    questions: DATABASE_QUIZ_BANK,
  },
  shipping: {
    id: 'shipping',
    title: 'Shipping Code Safely',
    category: 'software-engineering',
    topicSlug: 'shipping-code-safely',
    questions: SHIPPING_QUIZ_BANK,
  },
  chromium: {
    id: 'chromium',
    title: 'Chromium',
    category: SHORT_COURSES,
    topicSlug: 'chromium',
    questions: CHROMIUM_QUIZ_BANK,
  },
  containers: {
    id: 'containers',
    title: 'Containers and Docker',
    category: SHORT_COURSES,
    topicSlug: 'containers-and-docker',
    questions: CONTAINERS_QUIZ_BANK,
  },
  mcp: {
    id: 'mcp',
    title: 'MCP: How AI Uses Tools',
    category: SHORT_COURSES,
    topicSlug: 'mcp',
    questions: MCP_QUIZ_BANK,
  },
  cdn: {
    id: 'cdn',
    title: 'What a CDN Does',
    category: SHORT_COURSES,
    topicSlug: 'cdn',
    questions: CDN_QUIZ_BANK,
  },
  git: {
    id: 'git',
    title: 'What Git Stores',
    category: SHORT_COURSES,
    topicSlug: 'git',
    questions: GIT_QUIZ_BANK,
  },
  pictures: {
    id: 'pictures',
    title: 'How AI Generates Pictures and Videos',
    category: SHORT_COURSES,
    topicSlug: 'pictures-and-videos',
    questions: PICTURES_QUIZ_BANK,
  },
  voice: {
    id: 'voice',
    title: 'How AI Listens and Speaks',
    category: SHORT_COURSES,
    topicSlug: 'listening-and-speaking',
    questions: VOICE_QUIZ_BANK,
  },
  code: {
    id: 'code',
    title: 'How AI Generates Code',
    category: SHORT_COURSES,
    topicSlug: 'generating-code',
    questions: CODE_QUIZ_BANK,
  },
};

function activeQuizBank() {
  return QUIZ_BANKS[dashUiState.quizBank] || QUIZ_BANKS.encryption;
}

const FUTURE_ROADMAP = [
  {
    id: 'sm2-spaced-rep',
    title: 'Spaced Review Schedule',
    status: 'live',
    statusLabel: 'Live',
    pillar: 'Retention Engine',
    icon: 'flame',
    summary: 'Sealed scrolls come back after 1, 3, 7, 21, and 60 days. Your rating against the model answer decides whether the gap grows, repeats, or starts over, and a missed quiz question brings its scroll back sooner.',
    impact: 'Prevents post-course decay so concepts stay interview- and production-ready months later.',
  },
  {
    id: 'interactive-labs',
    title: 'Interactive Labs',
    status: 'live',
    statusLabel: 'Live · Expanding',
    pillar: 'Hands-On Mastery',
    icon: 'bolt',
    summary: 'Many scrolls have a door that leads into a lab of its own: ciphers and handshakes in Encryption, a network you train and a map of words in Modern AI, indexes, locks, and crashes in How Databases Work, tests, merges, and gradual releases in Shipping Code Safely, a page you take apart in Chromium, an image you look through in Containers and Docker, messages you carry yourself in MCP, a world map of copies in What a CDN Does, commits lit by lanterns in What Git Stores, mirrors full of noise in How AI Generates Pictures and Videos, a mask that talks in How AI Listens and Speaks, and a brass barkeeper to test in How AI Generates Code.',
    impact: 'Lets you try an idea with your own hands and come back to the same line.',
  },
  {
    id: 'knowledge-graph',
    title: 'Prerequisite Concept Knowledge Graph',
    status: 'planned',
    statusLabel: 'Planned',
    pillar: 'Cross-Topic Synthesis',
    icon: 'compass',
    summary: 'Interactive constellation map linking concepts across realms — see how Cryptographic Hashes connect to TLS 1.3, Git commits, Consistent Hashing, and Merkle Trees.',
    impact: 'Reveals the deep structural links across computer science instead of isolated silos.',
  },
  {
    id: 'socratic-grader',
    title: 'AI Socratic Recall Evaluator',
    status: 'planned',
    statusLabel: 'Planned',
    pillar: 'Active Feedback',
    icon: 'spark',
    summary: 'Optionally evaluates your inscribed recall answers against each scroll’s mental model rubric, pointing out subtle misconceptions and asking targeted follow-ups.',
    impact: 'Turns solo self-study into an interactive mentor loop while keeping all notes local.',
  },
  {
    id: 'timed-drills',
    title: 'Cross-Topic Architecture Drills',
    status: 'exploratory',
    statusLabel: 'Exploratory',
    pillar: 'Applied Scenarios',
    icon: 'chart',
    summary: 'Timed incident and design scenarios (e.g., "Design an encrypted multi-tenant file vault with key rotation") mixing scrolls from Security, Databases, and System Design.',
    impact: 'Builds calm decision-making under realistic engineering trade-offs.',
  },
  {
    id: 'vault-export',
    title: 'Obsidian, Anki & Git Vault Sync',
    status: 'exploratory',
    statusLabel: 'Exploratory',
    pillar: 'Knowledge Ownership',
    icon: 'books',
    summary: 'One-click export of sealed scrolls, capstone cheatsheets, and recall cards into Anki decks, Obsidian backlinked markdown vaults, or automated Git commits.',
    impact: 'Guarantees your personal engineering grimoire stays portable and future-proof forever.',
  },
];

const RANKS = [
  { name: 'Apprentice', minXp: 0, maxXp: 150 },
  { name: 'Scribe', minXp: 150, maxXp: 400 },
  { name: 'Artificer', minXp: 400, maxXp: 800 },
  { name: 'Arcanist', minXp: 800, maxXp: 1400 },
  { name: 'Grand Alchemist', minXp: 1400, maxXp: 2500 },
];

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export function saveLastVisited(category, topic, lessonNumber = null, view = 'lesson') {
  if (!category || !topic) return;
  writeJsonStorage(STORAGE_KEYS.lastVisited, {
    category,
    topic,
    lessonNumber,
    view,
    visitedAt: new Date().toISOString(),
  });
}

export function getLastVisited() {
  return readJsonStorage(STORAGE_KEYS.lastVisited, null);
}

export function recordStudyActivity(kind, meta = {}) {
  const day = dayKey();
  const activity = readJsonStorage(STORAGE_KEYS.activity, { days: {}, xpBonus: 0 });
  activity.days = activity.days || {};
  activity.days[day] = (activity.days[day] || 0) + 1;

  const xpMap = {
    seal: 50,
    note: 25,
    'quiz-hit': 20,
    sandbox: 15,
    review: 10,
    visit: 5,
  };
  activity.xpBonus = (activity.xpBonus || 0) + (xpMap[kind] || 5);
  writeJsonStorage(STORAGE_KEYS.activity, activity);

  if (kind === 'quiz-hit' || kind === 'quiz-miss') {
    const stats = readJsonStorage(STORAGE_KEYS.quizStats, { answered: 0, correct: 0, completedRounds: 0 });
    stats.answered += 1;
    if (kind === 'quiz-hit') stats.correct += 1;
    if (meta.finishedRound) stats.completedRounds += 1;
    writeJsonStorage(STORAGE_KEYS.quizStats, stats);
  }
}

function getRoadmapPins() {
  const arr = readJsonStorage(STORAGE_KEYS.roadmapPins, ['sm2-spaced-rep', 'interactive-labs']);
  return new Set(Array.isArray(arr) ? arr : []);
}

function toggleRoadmapPin(id) {
  const pins = getRoadmapPins();
  if (pins.has(id)) pins.delete(id);
  else pins.add(id);
  writeJsonStorage(STORAGE_KEYS.roadmapPins, Array.from(pins));
  return pins;
}

export function formatRelativeDate(iso) {
  if (!iso) return 'Recently';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 14) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function computeTelemetry(workspace) {
  const stats = workspace.stats || { categories: 0, topics: 0, lessons: 0, completedLessons: 0, totalNotes: 0, levelBreakdown: {} };
  const activity = readJsonStorage(STORAGE_KEYS.activity, { days: {}, xpBonus: 0 });
  const quizStats = readJsonStorage(STORAGE_KEYS.quizStats, { answered: 0, correct: 0, completedRounds: 0 });

  // Merge disk timestamps (recentNotes + topic updatedAt) into daily buckets for authentic activity
  const dayCounts = { ...(activity.days || {}) };
  for (const note of workspace.recentNotes || []) {
    if (note.updatedAt) {
      const k = dayKey(new Date(note.updatedAt));
      dayCounts[k] = Math.max(dayCounts[k] || 0, 1);
    }
  }

  // Build 14-day window
  const heatmapDays = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - i);
    const key = dayKey(dt);
    const count = dayCounts[key] || 0;
    const level = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4;
    heatmapDays.push({
      key,
      shortLabel: dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2),
      fullLabel: dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
      count,
      level,
      isToday: i === 0,
    });
  }

  // Compute current streak (including today or yesterday)
  let streak = 0;
  for (let i = heatmapDays.length - 1; i >= 0; i--) {
    if (heatmapDays[i].count > 0) {
      streak += 1;
    } else if (i === heatmapDays.length - 1) {
      // Allow today to still be 0 if yesterday had activity
      continue;
    } else {
      break;
    }
  }

  const sealedXp = (stats.completedLessons || 0) * 50;
  const notesXp = (stats.totalNotes || 0) * 25;
  const totalXp = sealedXp + notesXp + (activity.xpBonus || 0);

  const rankObj =
    RANKS.slice()
      .reverse()
      .find((r) => totalXp >= r.minXp) || RANKS[0];
  const nextRankIdx = Math.min(RANKS.indexOf(rankObj) + 1, RANKS.length - 1);
  const nextRank = RANKS[nextRankIdx];
  const rankSpan = Math.max(1, rankObj.maxXp - rankObj.minXp);
  const rankPct = rankObj === nextRank ? 100 : Math.min(100, Math.round(((totalXp - rankObj.minXp) / rankSpan) * 100));

  const quizAccuracy = quizStats.answered > 0 ? Math.round((quizStats.correct / quizStats.answered) * 100) : null;
  const masteryPct = stats.lessons ? Math.round((stats.completedLessons / stats.lessons) * 100) : 0;

  return {
    stats,
    totalXp,
    rankObj,
    nextRank,
    rankPct,
    streak,
    heatmapDays,
    quizStats,
    quizAccuracy,
    masteryPct,
  };
}

export function resolveContinueTarget(workspace) {
  const allTopics = (workspace.categories || []).flatMap((c) => c.topics || []);
  if (allTopics.length === 0) return null;

  const saved = getLastVisited();
  let topic = saved
    ? allTopics.find((t) => t.category === saved.category && t.slug === saved.topic)
    : null;
  if (!topic) topic = allTopics[0];

  let lesson = null;
  if (saved && saved.category === topic.category && saved.topic === topic.slug && saved.lessonNumber) {
    lesson = topic.lessons.find((l) => l.number === saved.lessonNumber) || null;
  }
  if (!lesson) {
    lesson = topic.lessons.find((l) => l.hasContent && !l.completed) || topic.lessons.find((l) => l.hasContent) || topic.lessons[0] || null;
  }

  return {
    topic,
    lesson,
    isResumed: Boolean(saved && saved.category === topic.category && saved.topic === topic.slug),
  };
}

/** Every lesson with something to recall, whether or not it is due. */
export function buildFlashcards(topics) {
  return topics.flatMap((topic) =>
    topic.lessons.filter((lesson) => lesson.quiz || lesson.activeRecallPrompt || lesson.covers).map((lesson) => ({ topic, lesson }))
  );
}

/** A lesson's address, as the "open lesson" buttons use it. */
function lessonPath({ topic, lesson }) {
  return `${topic.category}/${topic.slug}/${lesson.number}`;
}

function currentCard(cards, deck) {
  return cards[deck][dashUiState.cardIndex[deck] % cards[deck].length];
}

/** The lesson a quiz question is about, or null if that course isn't in this library. */
export function findQuizLesson(workspace, bank, question) {
  const { category, topicSlug } = bank;
  const topic = workspace.categories.flatMap((c) => c.topics).find((t) => t.category === category && t.slug === topicSlug);
  return topic?.lessons.find((lesson) => lesson.number === question.lessonNumber) || null;
}

export function buildRealmCatalog(workspace) {
  const activeBySlug = new Map();
  for (const cat of workspace.categories || []) {
    activeBySlug.set(cat.slug, cat);
  }

  const realms = [];
  const seen = new Set();

  // First add active workspace realms so real courses always appear first
  for (const cat of workspace.categories || []) {
    const curated = CURATED_REALMS.find((r) => r.slug === cat.slug);
    seen.add(cat.slug);
    realms.push({
      slug: cat.slug,
      label: curated?.label || cat.label,
      tagline: curated?.tagline || 'Custom engineering realm in your personal Alchemist’s Codex library.',
      topics: cat.topics || [],
      blueprints: curated?.blueprints || [],
      isActive: (cat.topics || []).length > 0,
    });
  }

  // Then append curated planned realms not yet on disk
  for (const curated of CURATED_REALMS) {
    if (seen.has(curated.slug)) continue;
    realms.push({
      slug: curated.slug,
      label: curated.label,
      tagline: curated.tagline,
      topics: [],
      blueprints: curated.blueprints,
      isActive: false,
    });
  }

  return realms;
}

// Persistent ephemeral UI state inside dashboard between re-renders
const dashUiState = {
  selectedRealm: 'all',
  arenaTab: 'quiz', // 'quiz' | 'flashcards'
  quizBank: 'modern-ai',
  quizIndex: 0,
  quizSelectedOption: null,
  quizScore: 0,
  quizFinished: false,
  // Two decks: 'due' is today's reviews, 'all' is every lesson.
  cardIndex: { due: 0, all: 0 },
  revealedCard: { due: null, all: null }, // the lesson path of the card showing its answer
  roadmapFilter: 'all', // 'all' | 'next-up' | 'planned' | 'exploratory'
  selectedHeatDay: null,
  openFolds: new Set(), // labels of the folds the learner has open
};

export function renderDashboard({ container, workspace, handlers }) {
  const telemetry = computeTelemetry(workspace);
  const continueTarget = resolveContinueTarget(workspace);
  const catalog = buildRealmCatalog(workspace);
  const realms = catalog.filter((realm) => realm.slug !== SHORT_COURSES);
  const shortRealm = catalog.find((realm) => realm.slug === SHORT_COURSES);
  const roadmapPins = getRoadmapPins();

  const allTopics = (workspace.categories || []).flatMap((c) => c.topics || []);
  const reviewQueue = buildReviewQueue(allTopics, dayKey());
  const cards = { due: reviewQueue.due, all: buildFlashcards(allTopics) };
  const unsealedQueue = [];
  for (const topic of allTopics) {
    for (const l of topic.lessons || []) {
      if (!l.completed) {
        unsealedQueue.push({ topic, lesson: l });
      }
    }
  }

  // Build SVG Radial Mastery Ring geometry
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - telemetry.masteryPct / 100);

  // Build Hero Section
  const heroHtml = continueTarget
    ? `
      <section class="dash-hero" aria-labelledby="dash-hero-heading">
        <div class="dash-hero-main">
          <div class="dash-eyebrow">
            ${pxIcon('play')}
            <span>${continueTarget.isResumed ? 'CONTINUE WHERE YOU LEFT OFF' : 'RECOMMENDED NEXT QUEST'}</span>
            <span class="dash-eyebrow-sep">&middot;</span>
            <span>${escapeHtml(continueTarget.topic.categoryLabel)}</span>
          </div>
          <h1 id="dash-hero-heading" class="dash-hero-title">
            ${escapeHtml(continueTarget.topic.title)}
          </h1>
          <p class="dash-hero-sub">
            ${
              continueTarget.lesson
                ? `<strong>${unitOf(continueTarget.topic)} ${continueTarget.lesson.number} of ${continueTarget.topic.progress.total}: ${escapeHtml(continueTarget.lesson.title)}</strong> — ${replaceNativeEmojis(escapeHtml(continueTarget.lesson.covers || continueTarget.topic.scopeNote))}`
                : replaceNativeEmojis(escapeHtml(continueTarget.topic.scopeNote || 'Open the syllabus to begin inscribing your scrolls.'))
            }
          </p>

          <div class="dash-hero-progress">
            <div class="dash-progress-meta">
              <span>${pxGemForLevel(continueTarget.topic.familiarity?.key)} ${escapeHtml(continueTarget.topic.familiarity?.label || 'New')} Track</span>
              <span><strong>${continueTarget.topic.progress.completed}/${continueTarget.topic.progress.total}</strong> ${unitOf(continueTarget.topic)}s Sealed (${continueTarget.topic.progress.percent}%)</span>
            </div>
            <div class="dash-progress-track" role="progressbar" aria-valuenow="${continueTarget.topic.progress.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Active course progress">
              <div class="dash-progress-fill" style="width: ${continueTarget.topic.progress.percent}%;"></div>
            </div>
          </div>

          <div class="dash-hero-actions">
            ${
              continueTarget.lesson
                ? `<button type="button" class="btn btn-crimson" data-dash-open-lesson="${escapeHtml(continueTarget.topic.category)}/${escapeHtml(continueTarget.topic.slug)}/${continueTarget.lesson.number}">
                     ${pxIcon('scroll')} ${isShort(continueTarget.topic) ? 'Open Lesson' : 'Unfurl Scroll'} ${continueTarget.lesson.number}
                   </button>`
                : ''
            }
            <button type="button" class="btn btn-brass" data-dash-open-syllabus="${escapeHtml(continueTarget.topic.category)}/${escapeHtml(continueTarget.topic.slug)}">
              ${pxIcon('books')} Open Syllabus
            </button>
          </div>
        </div>

        <aside class="dash-rank-plaque" aria-label="Alchemist rank and streak">
          <div class="rank-plaque-top">
            <span class="rank-badge-icon">${pxIcon('capstone')}</span>
            <div>
              <div class="rank-kicker">GUILD RANK</div>
              <div class="rank-title">${escapeHtml(telemetry.rankObj.name)}</div>
            </div>
          </div>
          <div class="rank-xp-row">
            <span class="rank-xp-val">${telemetry.totalXp} XP</span>
            <span class="rank-xp-next">${telemetry.rankObj === telemetry.nextRank ? 'MAX TIER' : `Next: ${telemetry.nextRank.name} (${telemetry.rankObj.maxXp} XP)`}</span>
          </div>
          <div class="rank-xp-track" aria-hidden="true">
            <div class="rank-xp-fill" style="width: ${telemetry.rankPct}%;"></div>
          </div>
          <div class="rank-mini-stats">
            <div class="rank-mini-item">
              <span class="rank-mini-val">${pxIcon('flame')} ${telemetry.streak}d</span>
              <span class="rank-mini-lbl">Study Streak</span>
            </div>
            <div class="rank-mini-item">
              <span class="rank-mini-val">${pxIcon('quill')} ${telemetry.stats.totalNotes || 0}</span>
              <span class="rank-mini-lbl">Recall Notes</span>
            </div>
            <div class="rank-mini-item">
              <span class="rank-mini-val">${pxIcon('bolt')} ${telemetry.quizAccuracy !== null ? `${telemetry.quizAccuracy}%` : '—'}</span>
              <span class="rank-mini-lbl">Quiz Accuracy</span>
            </div>
          </div>
        </aside>
      </section>
    `
    : `
      <section class="dash-hero" aria-labelledby="dash-hero-heading">
        <div class="dash-hero-main">
          <div class="dash-eyebrow">${pxIcon('castle')} <span>WELCOME TO ALCHEMIST'S CODEX</span></div>
          <h1 id="dash-hero-heading" class="dash-hero-title">Your Illuminated Engineering Grimoire Awaits</h1>
          <p class="dash-hero-sub">Bind your first course tome or paste an AI Concept Learner syllabus to transform raw explanations into permanent scrolls, diagrams, and recall quizzes.</p>
          <div class="dash-hero-actions">
            <button type="button" class="btn btn-crimson" id="btn-hero-new-tome">${pxIcon('plus')} Bind First Tome</button>
            <button type="button" class="btn btn-brass" id="btn-hero-paste-ai">${pxIcon('quill')} Paste AI Syllabus</button>
          </div>
        </div>
      </section>
    `;

  // Build Analytics Row
  const lb = telemetry.stats.levelBreakdown || {
    foundational: { total: 0, completed: 0 },
    intermediate: { total: 0, completed: 0 },
    advanced: { total: 0, completed: 0 },
  };
  const tierRows = [
    { key: 'foundational', label: 'Foundational', gem: 'new', data: lb.foundational || { total: 0, completed: 0 }, barClass: 'tier-bar-new' },
    { key: 'intermediate', label: 'Intermediate', gem: 'familiar', data: lb.intermediate || { total: 0, completed: 0 }, barClass: 'tier-bar-mid' },
    { key: 'advanced', label: 'Advanced', gem: 'advanced', data: lb.advanced || { total: 0, completed: 0 }, barClass: 'tier-bar-adv' },
  ];

  const activeDay =
    telemetry.heatmapDays.find((d) => d.key === dashUiState.selectedHeatDay) ||
    telemetry.heatmapDays[telemetry.heatmapDays.length - 1];

  const analyticsHtml = `
    <section class="dash-section" aria-labelledby="dash-analytics-heading">
      <div class="dash-section-head">
        <div>
          <h2 id="dash-analytics-heading" class="dash-section-title">${pxIcon('chart')} Study Telemetry &amp; Mastery Analytics</h2>
          <p class="dash-section-sub">Live metrics computed from your sealed scrolls, recall reflections, and quiz ledger.</p>
        </div>
      </div>

      <div class="analytics-grid">
        <!-- Card 1: Radial Mastery Ring -->
        <article class="dash-card analytics-ring-card">
          <h3 class="dash-card-title">Overall Codex Mastery</h3>
          <div class="mastery-ring-wrap">
            <svg class="mastery-ring-svg" viewBox="0 0 120 120" role="img" aria-label="${telemetry.masteryPct}% overall mastery (${telemetry.stats.completedLessons} of ${telemetry.stats.lessons} scrolls sealed)">
              <circle class="ring-track" cx="60" cy="60" r="${ringRadius}" stroke-width="11" fill="none"/>
              <circle
                class="ring-fill"
                cx="60"
                cy="60"
                r="${ringRadius}"
                stroke-width="11"
                fill="none"
                stroke-dasharray="${ringCircumference.toFixed(2)}"
                stroke-dashoffset="${ringOffset.toFixed(2)}"
                transform="rotate(-90 60 60)"
              />
              <text x="60" y="56" text-anchor="middle" class="ring-pct-text">${telemetry.masteryPct}%</text>
              <text x="60" y="72" text-anchor="middle" class="ring-sub-text">${telemetry.stats.completedLessons}/${telemetry.stats.lessons} SEALED</text>
            </svg>
            <dl class="ring-kpi-list">
              <div><dt>Active Realms</dt><dd>${telemetry.stats.categories}</dd></div>
              <div><dt>Labs Verified</dt><dd>${countFinishedLabs()}/${LAB_COUNT}</dd></div>
              <div><dt>Recall Notes</dt><dd>${telemetry.stats.totalNotes || 0}</dd></div>
              <div><dt>Quiz Hits</dt><dd>${telemetry.quizStats.correct}/${telemetry.quizStats.answered}</dd></div>
            </dl>
          </div>
        </article>

        <!-- Card 2: Difficulty Tier Breakdown -->
        <article class="dash-card">
          <h3 class="dash-card-title">Mastery by Difficulty Tier</h3>
          <p class="dash-card-lead">Track progression from floor-to-ceiling foundations to production internals.</p>
          <div class="tier-bars">
            ${tierRows
              .map((row) => {
                const pct = row.data.total ? Math.round((row.data.completed / row.data.total) * 100) : 0;
                return `
                  <div class="tier-bar-row">
                    <div class="tier-bar-label">
                      <span>${pxGemForLevel(row.gem)} ${row.label}</span>
                      <span class="tier-bar-nums">${row.data.completed}/${row.data.total} (${pct}%)</span>
                    </div>
                    <div class="tier-bar-track" aria-hidden="true">
                      <div class="tier-bar-fill ${row.barClass}" style="width: ${pct}%;"></div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </article>

        <!-- Card 3: 14-Day Study Activity Heatmap -->
        <article class="dash-card">
          <div class="heatmap-head">
            <h3 class="dash-card-title">14-Day Study Cadence</h3>
            <span class="streak-pill">${pxIcon('flame')} ${telemetry.streak}d Streak</span>
          </div>
          <p class="dash-card-lead">Every sealed scroll, recall note, or quiz round illuminates a tile.</p>
          <div class="heatmap-grid" role="group" aria-label="14-day study activity heatmap">
            ${telemetry.heatmapDays
              .map(
                (day) => `
                <button
                  type="button"
                  class="heat-tile heat-lv-${day.level} ${day.isToday ? 'is-today' : ''} ${activeDay.key === day.key ? 'is-selected' : ''}"
                  data-heat-day="${day.key}"
                  title="${escapeHtml(day.fullLabel)}: ${day.count} study actions"
                  aria-label="${escapeHtml(day.fullLabel)}: ${day.count} study actions"
                >
                  <span class="heat-day-lbl">${escapeHtml(day.shortLabel)}</span>
                </button>
              `
              )
              .join('')}
          </div>
          <div class="heatmap-foot">
            <span id="heat-inspector"><strong>${escapeHtml(activeDay.fullLabel)}</strong>: ${activeDay.count} ${activeDay.count === 1 ? 'action' : 'actions'} logged</span>
            <span class="heat-legend" aria-hidden="true">
              <span>Less</span>
              <i class="heat-dot heat-lv-0"></i>
              <i class="heat-dot heat-lv-1"></i>
              <i class="heat-dot heat-lv-2"></i>
              <i class="heat-dot heat-lv-3"></i>
              <i class="heat-dot heat-lv-4"></i>
              <span>More</span>
            </span>
          </div>
        </article>
      </div>
    </section>
  `;

  // Build Major Topics (Realms) & Courses Directory
  const selectedRealmObj = dashUiState.selectedRealm === 'all' ? null : realms.find((r) => r.slug === dashUiState.selectedRealm);
  const visibleRealms = selectedRealmObj ? [selectedRealmObj] : realms;
  const activeCoursesInView = visibleRealms.flatMap((r) => r.topics);
  const blueprintsInView = selectedRealmObj
    ? selectedRealmObj.blueprints.map((b) => ({ ...b, realmSlug: selectedRealmObj.slug, realmLabel: selectedRealmObj.label }))
    : realms
        .filter((r) => !r.isActive)
        .slice(0, 3)
        .map((r) => ({ ...r.blueprints[0], realmSlug: r.slug, realmLabel: r.label }));

  const realmsHtml = `
    <section class="dash-section" aria-labelledby="dash-realms-heading">
      <div class="dash-section-head">
        <div>
          <h2 id="dash-realms-heading" class="dash-section-title">${pxIcon('books')} Major Topics (Realms) &amp; Courses</h2>
          <p class="dash-section-sub">Explore active courses in your library or spin up a new course blueprint inside any engineering realm.</p>
        </div>
        <button type="button" class="btn btn-crimson" data-dash-new-tome="${selectedRealmObj ? escapeHtml(selectedRealmObj.slug) : 'system-design'}">
          ${pxIcon('plus')} New Course Tome
        </button>
      </div>

      <div class="dash-realm-tabs" role="tablist" aria-label="Filter courses by major topic realm">
        <button type="button" class="dash-realm-tab" role="tab" aria-selected="${dashUiState.selectedRealm === 'all'}" data-select-realm="all">
          All Realms <span class="tab-count">${allTopics.filter((topic) => !isShort(topic)).length}</span>
        </button>
        ${realms
          .map(
            (r) => `
            <button type="button" class="dash-realm-tab ${r.isActive ? 'has-courses' : 'is-planned'}" role="tab" aria-selected="${dashUiState.selectedRealm === r.slug}" data-select-realm="${escapeHtml(r.slug)}">
              ${escapeHtml(r.label)} <span class="tab-count">${r.topics.length}</span>
            </button>
          `
          )
          .join('')}
      </div>

      ${selectedRealmObj ? `<p class="realm-tagline">${escapeHtml(selectedRealmObj.tagline)}</p>` : ''}

      <div class="course-grid">
        ${activeCoursesInView
          .map((course, idx) => {
            const nextLesson = course.lessons.find((l) => !l.completed && l.hasContent) || course.lessons[0];
            return `
              <article class="course-card" style="--course-accent: ${TOME_ACCENTS[idx % TOME_ACCENTS.length]};">
                <div class="course-card-spine" aria-hidden="true"></div>
                <div class="course-card-body">
                  <div class="course-card-top">
                    <span class="course-realm-tag">${escapeHtml(course.categoryLabel)}</span>
                    <span class="badge">${pxGemForLevel(course.familiarity?.key)} ${escapeHtml(course.familiarity?.label || 'New')}</span>
                  </div>
                  <h3 class="course-card-title">${escapeHtml(course.title)}</h3>
                  <p class="course-card-desc">${replaceNativeEmojis(escapeHtml(course.scopeNote || 'Structured Concept Learner curriculum synced from disk.'))}</p>

                  <div class="course-meta-chips">
                    <span class="meta-chip">${pxIcon('scroll')} ${course.progress.completed}/${course.progress.total} Scrolls</span>
                    <span class="meta-chip">${pxIcon('quill')} ${course.notesCount || 0} Notes</span>
                    ${course.capstoneCount ? `<span class="meta-chip">${pxIcon('capstone')} ${course.capstoneCount} Capstone</span>` : ''}
                    ${course.referenceCount ? `<span class="meta-chip">${pxIcon('books')} ${course.referenceCount} Ref</span>` : ''}
                  </div>

                  <div class="dash-progress-track" aria-hidden="true">
                    <div class="dash-progress-fill" style="width: ${course.progress.percent}%;"></div>
                  </div>

                  <div class="course-card-actions">
                    ${
                      nextLesson
                        ? `<button type="button" class="btn btn-crimson" data-dash-open-lesson="${escapeHtml(course.category)}/${escapeHtml(course.slug)}/${nextLesson.number}">
                             ${pxIcon('play')} ${course.progress.completed > 0 ? `Resume Ch.${nextLesson.number}` : 'Start Course'}
                           </button>`
                        : ''
                    }
                    <button type="button" class="btn btn-parchment" data-dash-open-syllabus="${escapeHtml(course.category)}/${escapeHtml(course.slug)}">
                      Syllabus
                    </button>
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}

        ${blueprintsInView
          .filter(Boolean)
          .map(
            (bp) => `
            <article class="course-card course-card-blueprint">
              <div class="course-card-body">
                <div class="course-card-top">
                  <span class="course-realm-tag">${escapeHtml(bp.realmLabel)}</span>
                  <span class="blueprint-pill">CURATED BLUEPRINT</span>
                </div>
                <h3 class="course-card-title">${escapeHtml(bp.title)}</h3>
                <p class="course-card-desc">${escapeHtml(bp.scope)}</p>
                <div class="course-card-actions">
                  <button
                    type="button"
                    class="btn btn-brass"
                    data-blueprint-bind="${escapeHtml(bp.realmSlug)}"
                    data-blueprint-title="${escapeHtml(bp.title)}"
                    data-blueprint-scope="${escapeHtml(bp.scope)}"
                    data-blueprint-fam="${escapeHtml(bp.familiarity)}"
                  >
                    ${pxIcon('plus')} Bind Folder
                  </button>
                  <button
                    type="button"
                    class="btn btn-parchment"
                    data-blueprint-gen="${escapeHtml(bp.realmSlug)}"
                    data-blueprint-title="${escapeHtml(bp.title)}"
                    data-blueprint-scope="${escapeHtml(bp.scope)}"
                  >
                    ${pxIcon('spark')} Conjure Syllabus
                  </button>
                </div>
              </div>
            </article>
          `
          )
          .join('')}
      </div>
    </section>
  `;

  // Short courses have a section and a look of their own.
  const shortHtml = `
    <section class="dash-section" aria-labelledby="dash-short-heading">
      <div class="dash-section-head">
        <div>
          <h2 id="dash-short-heading" class="dash-section-title">${pxIcon('bolt')} Short Courses</h2>
          <p class="dash-section-sub">${escapeHtml(shortRealm.tagline)}</p>
        </div>
        <button type="button" class="btn btn-crimson" data-dash-new-tome="${SHORT_COURSES}">${pxIcon('plus')} New Short Course</button>
      </div>
      <div class="slate-shelf">
        ${shortRealm.topics.map((topic) => smallSlate(topic, 'button', `type="button" data-dash-open-syllabus="${escapeHtml(topic.category)}/${escapeHtml(topic.slug)}"`)).join('')}
        ${shortRealm.blueprints
          .filter(({ title }) => !shortRealm.topics.some((topic) => topic.title === title))
          .map(
            ({ title, scope, familiarity }) => `
              <button type="button" class="small-slate is-slate is-idea" data-blueprint-bind="${SHORT_COURSES}" data-blueprint-title="${escapeHtml(title)}" data-blueprint-scope="${escapeHtml(scope)}" data-blueprint-fam="${familiarity}">
                <span class="slate-facts">An idea for the next one</span>
                <span class="slate-name">${escapeHtml(title)}</span>
                <span>${escapeHtml(scope)}</span>
              </button>`
          )
          .join('')}
      </div>
    </section>`;

  // Build Interactive Quiz & Spaced Recall Arena
  const arenaHtml = renderArenaSection(workspace, cards);

  // Build Study Queue & Recent Recall Notes
  const ledgerHtml = `
    <section class="dash-section" aria-labelledby="dash-ledger-heading">
      <div class="dash-section-head">
        <div>
          <h2 id="dash-ledger-heading" class="dash-section-title">${pxIcon('scroll')} Upcoming Scrolls &amp; Recent Recall Notes</h2>
          <p class="dash-section-sub">Your next unsealed chapters alongside your inscribed Active Recall answers.</p>
        </div>
      </div>

      <div class="ledger-grid">
        <article class="dash-card">
          <h3 class="dash-card-title">Next Unsealed Scrolls Queue</h3>
          ${
            unsealedQueue.length
              ? `
              <ul class="queue-list">
                ${unsealedQueue
                  .slice(0, 5)
                  .map(
                    ({ topic, lesson }) => `
                    <li class="queue-item">
                      <div class="queue-item-info">
                        <div class="queue-item-meta">
                          ${pxGemForLevel(lesson.level?.key)}
                          <span>${escapeHtml(topic.title)} &middot; Ch.${lesson.number}</span>
                        </div>
                        <div class="queue-item-title">${escapeHtml(lesson.title)}</div>
                        ${lesson.covers ? `<div class="queue-item-covers">${escapeHtml(lesson.covers)}</div>` : ''}
                      </div>
                      <button type="button" class="btn btn-parchment" data-dash-open-lesson="${escapeHtml(topic.category)}/${escapeHtml(topic.slug)}/${lesson.number}">
                        ${pxIcon('scroll')} Unfurl
                      </button>
                    </li>
                  `
                  )
                  .join('')}
              </ul>
            `
              : `<p class="dash-empty-note">${pxStatusIcon(true)} Every scroll in your library is currently sealed! Time to conjure a new tome or test yourself in the Quiz Arena.</p>`
          }
        </article>

        <article class="dash-card">
          <h3 class="dash-card-title">Recent Active Recall Notes</h3>
          ${
            (workspace.recentNotes || []).length
              ? `
              <ul class="notes-feed">
                ${workspace.recentNotes
                  .slice(0, 5)
                  .map(
                    (note) => `
                    <li class="note-feed-item">
                      <div class="note-feed-head">
                        <button type="button" class="note-feed-link" data-dash-open-lesson="${escapeHtml(note.category)}/${escapeHtml(note.topic)}/${note.lessonNumber}">
                          ${pxIcon('quill')} ${escapeHtml(note.topicTitle)} &middot; Ch.${note.lessonNumber}
                        </button>
                        <span class="note-feed-time">${escapeHtml(formatRelativeDate(note.updatedAt))}</span>
                      </div>
                      <p class="note-feed-excerpt">${escapeHtml(note.answer.length > 165 ? note.answer.slice(0, 165) + '...' : note.answer)}</p>
                    </li>
                  `
                  )
                  .join('')}
              </ul>
            `
              : `
              <div class="dash-empty-box">
                <p class="dash-empty-note">No Active Recall notes inscribed yet. Answering the <strong>Sage's Active Recall Riddle</strong> at the end of a scroll builds durable memory and awards +25 XP.</p>
                ${
                  continueTarget?.lesson
                    ? `<button type="button" class="btn btn-brass" data-dash-open-lesson="${escapeHtml(continueTarget.topic.category)}/${escapeHtml(continueTarget.topic.slug)}/${continueTarget.lesson.number}">
                         ${pxIcon('quill')} Answer Scroll ${continueTarget.lesson.number} Riddle
                       </button>`
                    : ''
                }
              </div>
            `
          }
        </article>
      </div>
    </section>
  `;

  // Build Future Work & Mission Roadmap
  const filteredRoadmap = FUTURE_ROADMAP.filter((item) => dashUiState.roadmapFilter === 'all' || item.status === dashUiState.roadmapFilter);
  const pinnedCount = roadmapPins.size;

  const roadmapHtml = `
    <section class="dash-section dash-roadmap-section" aria-labelledby="dash-roadmap-heading">
      <div class="dash-section-head">
        <div>
          <h2 id="dash-roadmap-heading" class="dash-section-title">${pxIcon('compass')} Future Work &amp; Codex Mission Roadmap</h2>
          <p class="dash-section-sub">Mission: <em>Turn fleeting AI chats into a durable, interactive, locally-owned engineering library.</em> Pin initiatives below to prioritize what we craft next (${pinnedCount} pinned).</p>
        </div>
        <div class="roadmap-filters" role="group" aria-label="Filter roadmap by status">
          ${[
            { key: 'all', label: 'All' },
            { key: 'live', label: 'Live' },
            { key: 'next-up', label: 'Next Up' },
            { key: 'planned', label: 'Planned' },
            { key: 'exploratory', label: 'Exploratory' },
          ]
            .filter((f) => f.key === 'all' || FUTURE_ROADMAP.some((item) => item.status === f.key))
            .map(
              (f) =>
                `<button type="button" class="roadmap-filter-btn" aria-pressed="${dashUiState.roadmapFilter === f.key}" data-roadmap-filter="${f.key}">${f.label}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="roadmap-grid">
        ${filteredRoadmap
          .map((item) => {
            const isPinned = roadmapPins.has(item.id);
            return `
              <article class="roadmap-card ${isPinned ? 'is-pinned' : ''}">
                <div class="roadmap-card-top">
                  <span class="status-chip status-${item.status}">${escapeHtml(item.statusLabel)}</span>
                  <span class="roadmap-pillar">${escapeHtml(item.pillar)}</span>
                </div>
                <h3 class="roadmap-card-title">${pxIcon(item.icon)} ${escapeHtml(item.title)}</h3>
                <p class="roadmap-card-summary">${escapeHtml(item.summary)}</p>
                <p class="roadmap-card-impact"><strong>Why it matters:</strong> ${escapeHtml(item.impact)}</p>
                <div class="roadmap-card-foot">
                  <button type="button" class="btn ${isPinned ? 'btn-brass' : 'btn-parchment'} btn-pin-roadmap" data-pin-roadmap="${item.id}" aria-pressed="${isPinned}">
                    ${pxIcon('pin')} ${isPinned ? 'Pinned Priority' : 'Pin Priority'}
                  </button>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    </section>
  `;

  container.innerHTML = `
    <div class="dashboard-shell">
      ${heroHtml}
      ${allTopics.length ? renderDueSection(cards, reviewQueue) : ''}
      ${realmsHtml}
      ${shortHtml}
      ${analyticsHtml}
      ${arenaHtml}
      ${ledgerHtml}
      ${roadmapHtml}
    </div>
  `;

  foldDashboardSections(container);
  bindDashboardEvents({ container, workspace, cards, handlers });
}

function foldDashboardSections(container) {
  const folds = [
    ['[aria-labelledby="dash-analytics-heading"]', 'Study telemetry'],
    ['#dash-quiz-arena', 'Quiz and recall deck'],
    ['[aria-labelledby="dash-ledger-heading"]', 'Upcoming scrolls and notes'],
    ['.dash-roadmap-section', 'Mission roadmap'],
  ];
  for (const [selector, label] of folds) {
    const section = container.querySelector(selector);
    if (!section || section.parentElement?.classList.contains('dash-fold')) continue;
    const details = document.createElement('details');
    details.className = 'dash-fold';
    const summary = document.createElement('summary');
    summary.className = 'dash-fold-summary';
    summary.textContent = label;
    // Every re-render builds new folds, so carry over which ones were open.
    details.open = dashUiState.openFolds.has(label);
    details.addEventListener('toggle', () => {
      if (details.open) dashUiState.openFolds.add(label);
      else dashUiState.openFolds.delete(label);
    });
    section.replaceWith(details);
    details.append(summary, section);
  }
}

/** One recall card: the question, then on request the model answer, the learner's own note, and the ratings. */
function renderRecallCard(cards, deck) {
  const card = currentCard(cards, deck);
  const { topic, lesson } = card;
  const total = cards[deck].length;
  const isRevealed = dashUiState.revealedCard[deck] === lessonPath(card);
  const skip = total > 1 ? '<button type="button" class="btn btn-parchment" data-skip-card>Skip Card &rarr;</button>' : '';
  const openScroll = `
    <button type="button" class="btn btn-parchment" data-dash-open-lesson="${escapeHtml(lessonPath(card))}">
      ${pxIcon('scroll')} Open ${unitOf(topic)} ${lesson.number}
    </button>`;
  if (lesson.quiz) {
    return `
      <div class="flashcard-stage" data-recall-deck="${deck}">
        <div class="quiz-top-meta">
          <span class="quiz-topic-pill">${pxGemForLevel(lesson.level?.key)} ${escapeHtml(topic.title)} &middot; ${unitOf(topic)} ${lesson.number}</span>
          <span class="quiz-counter">Card ${(dashUiState.cardIndex[deck] % total) + 1} of ${total}</span>
        </div>
        <div data-review-quiz></div>
        <div class="flashcard-actions">${skip}${openScroll}</div>
      </div>`;
  }
  const prompt = lesson.activeRecallPrompt || `Explain the core mental model behind "${lesson.title}" and one real-world gotcha in your own words.`;

  return `
    <div class="flashcard-stage" data-recall-deck="${deck}">
      <div class="quiz-top-meta">
        <span class="quiz-topic-pill">${pxGemForLevel(lesson.level?.key)} ${escapeHtml(topic.title)} &middot; ${unitOf(topic)} ${lesson.number}</span>
        <span class="quiz-counter">Card ${(dashUiState.cardIndex[deck] % total) + 1} of ${total}</span>
      </div>

      <div class="flashcard-box">
        <div class="flashcard-kicker">${isRevealed ? 'CHECK YOUR ANSWER' : 'ACTIVE RECALL PROMPT'}</div>
        <h3 class="flashcard-heading">Ch.${lesson.number} — ${escapeHtml(lesson.title)}</h3>
        <div class="prose recall-prose">${renderMarkdown(prompt)}</div>
        ${
          isRevealed
            ? `
            <div class="flashcard-answer-block" tabindex="-1">
              <div class="flashcard-sublabel">Model Answer</div>
              ${renderModelAnswer(lesson)}
              <div class="flashcard-sublabel">Your Inscribed Note</div>
              <p class="flashcard-saved-note">${lesson.savedAnswer?.trim() ? escapeHtml(lesson.savedAnswer) : '<em>No note inscribed yet. Open the scroll to write your answer.</em>'}</p>
            </div>
            <p class="recall-question">How well did you remember it?</p>
            ${renderRatings(lesson)}
          `
            : ''
        }
        <div class="flashcard-actions">
          ${isRevealed ? '' : `<button type="button" class="btn btn-brass" data-reveal-card>${pxIcon('spark')} Reveal Answer</button>`}
          ${skip}${openScroll}
        </div>
      </div>
    </div>
  `;
}

function renderDueSection(cards, { due, nextDay, nextCount }) {
  let lead = "Nothing to review yet. Stamp a scroll's seal when you finish it, and it comes back here the next day.";
  if (due.length) {
    lead = 'Answer from memory. The better you remember a scroll, the longer until it returns.';
  } else if (nextDay) {
    lead = `All caught up. ${nextCount === 1 ? '1 scroll comes' : `${nextCount} scrolls come`} back ${describeDay(nextDay, dayKey())}.`;
  }
  return `
    <section class="dash-section" aria-labelledby="dash-due-heading">
      <div class="dash-section-head">
        <div>
          <h2 id="dash-due-heading" class="dash-section-title" tabindex="-1">${pxIcon('flame')} Due Today${due.length ? ` (${due.length})` : ''}</h2>
          <p class="dash-section-sub">${lead}</p>
        </div>
      </div>
      ${due.length ? `<div class="dash-card">${renderRecallCard(cards, 'due')}</div>` : ''}
    </section>
  `;
}

function renderArenaSection(workspace, cards) {
  const isQuiz = dashUiState.arenaTab === 'quiz';
  const bank = activeQuizBank();
  const questions = bank.questions;
  const totalQ = questions.length;
  const q = questions[dashUiState.quizIndex] || questions[0];
  const letters = ['A', 'B', 'C', 'D'];
  const reviewPath = `${q.category || bank.category}/${q.topicSlug || bank.topicSlug}/${q.lessonNumber}`;

  let quizBodyHtml = '';
  if (dashUiState.quizFinished) {
    const pct = Math.round((dashUiState.quizScore / totalQ) * 100);
    quizBodyHtml = `
      <div class="quiz-finish-panel">
        <div class="quiz-finish-badge">${pxIcon('capstone')}</div>
        <h3>${escapeHtml(bank.title)} Mastery Trial Complete!</h3>
        <p class="quiz-finish-score">You scored <strong>${dashUiState.quizScore} / ${totalQ}</strong> (${pct}%) and earned <strong>+${dashUiState.quizScore * 20} XP</strong> toward your Alchemist Rank.</p>
        <div class="quiz-finish-actions">
          <button type="button" class="btn btn-crimson" id="btn-quiz-restart">${pxIcon('bolt')} Run Another Trial</button>
          <button type="button" class="btn btn-parchment" data-arena-tab="flashcards">${pxIcon('scroll')} Switch to Recall Flashcards</button>
        </div>
      </div>
    `;
  } else {
    const answered = dashUiState.quizSelectedOption !== null;
    const isRight = answered && dashUiState.quizSelectedOption === q.correctIndex;
    const today = dayKey();
    const missedLesson = answered && !isRight ? findQuizLesson(workspace, bank, q) : null;
    const missedDay = missedLesson && reviewDay(missedLesson, today);
    quizBodyHtml = `
      <div class="quiz-stage">
        <div class="arena-mode-tabs" role="tablist" aria-label="Quiz course">
          ${Object.values(QUIZ_BANKS).map((entry) => `
            <button type="button" class="arena-tab-btn" role="tab" aria-selected="${entry.id === bank.id}" data-quiz-bank="${entry.id}">
              ${escapeHtml(entry.title)}
            </button>
          `).join('')}
        </div>
        <div class="quiz-top-meta">
          <span class="quiz-topic-pill">${pxIcon('bolt')} ${escapeHtml(bank.title)} &middot; ${unitOf(q)} ${q.lessonNumber}</span>
          <span class="quiz-counter">Question ${dashUiState.quizIndex + 1} of ${totalQ} &middot; Score ${dashUiState.quizScore}</span>
        </div>

        <div class="quiz-pips" aria-hidden="true">
          ${questions.map(
            (_, idx) => `<span class="quiz-pip ${idx < dashUiState.quizIndex ? 'is-past' : idx === dashUiState.quizIndex ? 'is-current' : ''}"></span>`
          ).join('')}
        </div>

        <h3 class="quiz-question-text">${escapeHtml(q.question)}</h3>

        <div class="quiz-options-grid">
          ${q.options
            .map((opt, idx) => {
              let stateClass = '';
              if (answered) {
                if (idx === q.correctIndex) stateClass = 'is-correct';
                else if (idx === dashUiState.quizSelectedOption) stateClass = 'is-wrong';
              }
              return `
                <button
                  type="button"
                  class="quiz-option-btn ${stateClass}"
                  data-quiz-option="${idx}"
                  ${answered ? 'disabled' : ''}
                >
                  <span class="quiz-opt-letter">${letters[idx]}</span>
                  <span class="quiz-opt-copy">${escapeHtml(opt)}</span>
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          answered
            ? `
            <div class="quiz-feedback ${isRight ? 'is-correct' : 'is-wrong'}" role="status">
              <div class="quiz-feedback-head">
                <strong>${isRight ? `${pxStatusIcon(true)} Correct! +20 XP` : `${pxIcon('warning')} Not quite — here is the mental model:`}</strong>
                <button type="button" class="quiz-review-link" data-dash-open-lesson="${escapeHtml(reviewPath)}">
                  Review ${unitOf(q)} ${q.lessonNumber} &rarr;
                </button>
              </div>
              <p>${escapeHtml(q.explanation)}</p>
              ${missedDay ? `<p class="quiz-review-note">${pxIcon('flame')} ${unitOf(q)} ${q.lessonNumber} comes back for review ${describeDay(missedDay, today)}.</p>` : ''}
              <div class="quiz-next-wrap">
                <button type="button" class="btn btn-crimson" id="btn-quiz-next">
                  ${dashUiState.quizIndex + 1 < totalQ ? 'Next Question &rarr;' : 'Finish Trial &amp; Claim Rank XP'}
                </button>
              </div>
            </div>
          `
            : ''
        }
      </div>
    `;
  }

  const flashcardBodyHtml = cards.all.length
    ? renderRecallCard(cards, 'all')
    : '<p class="dash-empty-note">Add a course with lessons to fill your recall deck.</p>';

  return `
    <section class="dash-section" id="dash-quiz-arena" aria-labelledby="dash-arena-heading">
      <div class="dash-section-head">
        <div>
          <h2 id="dash-arena-heading" class="dash-section-title">${pxIcon('bolt')} Interactive Quiz &amp; Spaced Recall Arena</h2>
          <p class="dash-section-sub">Test retention directly on the dashboard — every correct answer awards XP and updates your study cadence live.</p>
        </div>
        <div class="arena-mode-tabs" role="tablist" aria-label="Practice arena mode">
          <button type="button" class="arena-tab-btn" role="tab" aria-selected="${isQuiz}" data-arena-tab="quiz">
            ${pxIcon('bolt')} Knowledge Blitz (Quiz)
          </button>
          <button type="button" class="arena-tab-btn" role="tab" aria-selected="${!isQuiz}" data-arena-tab="flashcards">
            ${pxIcon('scroll')} All Recall Cards (${cards.all.length})
          </button>
        </div>
      </div>

      <div class="dash-card arena-card">
        ${isQuiz ? quizBodyHtml : flashcardBodyHtml}
      </div>
    </section>
  `;
}

/** Missing a quiz question about a studied lesson moves that lesson's next review up to tomorrow. */
function bringBackMissedLesson(workspace, bank, question, handlers) {
  const today = dayKey();
  const lesson = findQuizLesson(workspace, bank, question);
  const day = lesson && reviewDay(lesson, today);
  if (!day || day <= today) return; // Not studied yet, or already in today's reviews.

  const previous = lesson.review;
  lesson.review = reviewAfterQuizMiss(previous, today);
  handlers.saveReview(bank.category, bank.topicSlug, lesson.number, lesson.review).catch((err) => {
    lesson.review = previous;
    handlers.showToast(err.message || 'Could not save your review');
  });
}

/** Record one quiz answer: its XP, its sound, and the next review of its lesson. Returns whether it was right. */
export function scoreQuizAnswer({ workspace, bank, index, picked, handlers }) {
  const question = bank.questions[index];
  const isRight = picked === question.correctIndex;
  recordStudyActivity(isRight ? 'quiz-hit' : 'quiz-miss', { finishedRound: index + 1 === bank.questions.length });
  handlers.playSfx(isRight ? 'seal' : 'select');
  if (!isRight) bringBackMissedLesson(workspace, bank, question, handlers);
  return isRight;
}

function bindDashboardEvents({ container, workspace, cards, handlers }) {
  const rerender = () => renderDashboard({ container, workspace, handlers });

  // Open lesson / syllabus buttons
  for (const btn of container.querySelectorAll('[data-dash-open-lesson]')) {
    btn.addEventListener('click', () => {
      const [category, slug, numStr] = btn.dataset.dashOpenLesson.split('/');
      handlers.playSfx('select');
      handlers.openLesson(category, slug, Number(numStr));
    });
  }

  for (const btn of container.querySelectorAll('[data-dash-open-syllabus]')) {
    btn.addEventListener('click', () => {
      const [category, slug] = btn.dataset.dashOpenSyllabus.split('/');
      handlers.playSfx('select');
      handlers.openSyllabus(category, slug);
    });
  }

  // Hero empty / quick-quiz actions
  container.querySelector('#btn-hero-quick-quiz')?.addEventListener('click', () => {
    handlers.playSfx('select');
    dashUiState.arenaTab = 'quiz';
    rerender();
    const arena = document.getElementById('dash-quiz-arena');
    arena?.closest('details')?.setAttribute('open', '');
    arena?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  });

  container.querySelector('#btn-hero-new-tome')?.addEventListener('click', () => handlers.openNewTome('security'));
  container.querySelector('#btn-hero-paste-ai')?.addEventListener('click', () => handlers.openIngest());

  // New Course Tome / Blueprint shortcuts
  for (const btn of container.querySelectorAll('[data-dash-new-tome]')) {
    btn.addEventListener('click', () => {
      handlers.playSfx('select');
      handlers.openNewTome(btn.dataset.dashNewTome);
    });
  }

  for (const btn of container.querySelectorAll('[data-blueprint-bind]')) {
    btn.addEventListener('click', () => {
      handlers.playSfx('select');
      handlers.openNewTome(btn.dataset.blueprintBind, {
        title: btn.dataset.blueprintTitle,
        scopeNote: btn.dataset.blueprintScope,
        familiarity: btn.dataset.blueprintFam,
      });
    });
  }

  for (const btn of container.querySelectorAll('[data-blueprint-gen]')) {
    btn.addEventListener('click', () => {
      handlers.playSfx('select');
      handlers.openGenerate(btn.dataset.blueprintGen, {
        title: btn.dataset.blueprintTitle,
        scopeHint: btn.dataset.blueprintScope,
      });
    });
  }

  // Heatmap day click inspector
  for (const tile of container.querySelectorAll('[data-heat-day]')) {
    tile.addEventListener('click', () => {
      handlers.playSfx('select');
      dashUiState.selectedHeatDay = tile.dataset.heatDay;
      rerender();
    });
  }

  // Realm filter tabs
  for (const tab of container.querySelectorAll('[data-select-realm]')) {
    tab.addEventListener('click', () => {
      handlers.playSfx('select');
      dashUiState.selectedRealm = tab.dataset.selectRealm;
      rerender();
    });
  }

  // Arena mode switcher
  for (const tab of container.querySelectorAll('[data-arena-tab]')) {
    tab.addEventListener('click', () => {
      handlers.playSfx('select');
      dashUiState.arenaTab = tab.dataset.arenaTab;
      rerender();
    });
  }

  for (const tab of container.querySelectorAll('[data-quiz-bank]')) {
    tab.addEventListener('click', () => {
      handlers.playSfx('select');
      dashUiState.quizBank = tab.dataset.quizBank;
      dashUiState.quizIndex = 0;
      dashUiState.quizSelectedOption = null;
      dashUiState.quizScore = 0;
      dashUiState.quizFinished = false;
      rerender();
    });
  }

  // Quiz answer selection
  for (const optBtn of container.querySelectorAll('[data-quiz-option]')) {
    optBtn.addEventListener('click', () => {
      if (dashUiState.quizSelectedOption !== null) return;
      const picked = Number(optBtn.dataset.quizOption);
      const answer = { workspace, bank: activeQuizBank(), index: dashUiState.quizIndex, picked, handlers };
      dashUiState.quizSelectedOption = picked;
      if (scoreQuizAnswer(answer)) dashUiState.quizScore += 1;
      rerender();
      container.querySelector('#btn-quiz-next')?.focus({ preventScroll: true });
    });
  }

  container.querySelector('#btn-quiz-next')?.addEventListener('click', () => {
    handlers.playSfx('select');
    if (dashUiState.quizIndex + 1 < activeQuizBank().questions.length) {
      dashUiState.quizIndex += 1;
      dashUiState.quizSelectedOption = null;
    } else {
      dashUiState.quizFinished = true;
    }
    rerender();
    container.querySelector('[data-quiz-option], #btn-quiz-restart')?.focus({ preventScroll: true });
  });

  container.querySelector('#btn-quiz-restart')?.addEventListener('click', () => {
    handlers.playSfx('confirm');
    dashUiState.quizIndex = 0;
    dashUiState.quizSelectedOption = null;
    dashUiState.quizScore = 0;
    dashUiState.quizFinished = false;
    rerender();
  });

  // Recall cards, in today's reviews and in the full deck
  for (const stage of container.querySelectorAll('[data-recall-deck]')) {
    const deck = stage.dataset.recallDeck;
    const card = currentCard(cards, deck);
    const redrawAndFocus = (selector) => {
      rerender();
      const target = container.querySelector(`[data-recall-deck="${deck}"] ${selector}`);
      (target || container.querySelector('#dash-due-heading'))?.focus({ preventScroll: true });
    };

    const quiz = stage.querySelector('[data-review-quiz]');
    if (quiz) {
      const { topic, lesson } = card;
      mountReview(quiz, {
        path: lessonPath(card),
        lesson,
        playSfx: handlers.playSfx,
        rate: (rating, missed) => handlers.rateLesson(topic.category, topic.slug, lesson, rating, missed),
        leave: () => {
          if (deck === 'all') dashUiState.cardIndex.all += 1;
          redrawAndFocus(':is([data-reveal-card], .quiz h2)');
        },
      });
    }

    stage.querySelector('[data-reveal-card]')?.addEventListener('click', () => {
      handlers.playSfx('scroll');
      dashUiState.revealedCard[deck] = lessonPath(card);
      redrawAndFocus('.flashcard-answer-block');
    });

    stage.querySelector('[data-skip-card]')?.addEventListener('click', () => {
      handlers.playSfx('select');
      dashUiState.cardIndex[deck] += 1;
      dashUiState.revealedCard[deck] = null;
      redrawAndFocus(':is([data-reveal-card], .quiz h2)');
    });

    for (const btn of stage.querySelectorAll('[data-recall-rating]')) {
      btn.addEventListener('click', async () => {
        const { topic, lesson } = card;
        if (!(await handlers.rateLesson(topic.category, topic.slug, lesson, btn.dataset.recallRating))) return;
        dashUiState.revealedCard[deck] = null;
        // A rated card leaves today's reviews by itself. The full deck has to move on.
        if (deck === 'all') dashUiState.cardIndex.all += 1;
        redrawAndFocus('[data-reveal-card]');
      });
    }
  }

  // Roadmap filter & pin priority
  for (const btn of container.querySelectorAll('[data-roadmap-filter]')) {
    btn.addEventListener('click', () => {
      handlers.playSfx('select');
      dashUiState.roadmapFilter = btn.dataset.roadmapFilter;
      rerender();
    });
  }

  for (const pinBtn of container.querySelectorAll('[data-pin-roadmap]')) {
    pinBtn.addEventListener('click', () => {
      const id = pinBtn.dataset.pinRoadmap;
      const pins = toggleRoadmapPin(id);
      const isNowPinned = pins.has(id);
      handlers.playSfx(isNowPinned ? 'confirm' : 'select');
      handlers.showToast(isNowPinned ? 'Pinned to your roadmap priorities' : 'Removed from roadmap priorities');
      rerender();
    });
  }
}
