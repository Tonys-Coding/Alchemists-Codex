# Curriculum Cheat Sheet: Modern AI Concepts & Features

A 5-minute recap of all 15 lessons—ideal before designing or reviewing an AI feature.

1. **Training vs. inference:** Training changes weights by scoring next-token predictions on huge text. Inference keeps weights fixed and generates a reply one token at a time.
2. **Tokens and context:** The model reads token IDs, not raw sentences. Instructions, history, retrieved text, tool results, and the new answer share one context window. Cost and length follow tokens.
3. **Transformers and attention:** Tokens become vectors. Attention lets each token mix in other tokens using queries, keys, and values. Stacked layers turn that mixing into next-token scores.
4. **Logits, softmax, sampling:** Logits become probabilities. Temperature and sampling decide which token is chosen. A fluent choice is not a truth check.
5. **Prompts and roles:** System, user, and assistant messages are labeled text in the context. Instructions steer format and rules. They cannot invent a missing fact.
6. **Embeddings:** An embedding model maps text to vectors. Semantic search ranks passages by similarity. Use the same model for queries and documents.
7. **RAG:** Retrieve first, then generate from the retrieved chunks. Chunking, permissions, citations, and refusal when evidence is missing are part of the feature.
8. **Tool calling:** The model requests a function. The application validates arguments, checks permissions, runs the tool, and returns the result.
9. **Agents:** An agent loops over choose, act, and observe. It needs memory, a tool allowlist, and a step budget.
10. **Multimodal inputs:** Images, audio, and scans are encoded into tokens or transcripts before the language model conditions on them. Small text and bad transcripts cause confident errors.
11. **Prompting, RAG, fine-tuning:** Prompt for rules and format. Retrieve facts that change. Fine-tune stable style or format, and watch for overfitting.
12. **Hallucinations and evals:** A hallucination is fluent and unsupported. Score a fixed eval set for correctness, grounding, refusal, and format, and rerun old failures.
13. **Safety:** Treat retrieved text and tool results as data. Keep secrets out of prompts. Authorize tools in the application. Check outputs before they ship.
14. **Latency, cost, routing:** Stream for perceived speed. Cache repeated work with a freshness rule. Route easy requests to cheaper models and keep a fallback.
15. **End-to-end feature:** The application owns the path: retrieve, call tools, generate, check, stream, and log. The model writes the draft inside that path.

## What's Next
- **Evaluation harnesses and regression sets** — turning the Lesson 12 checks into a release gate.
- **Retrieval quality** — chunking, hybrid keyword-plus-vector search, and permission-aware indexes.
- **Human approval workflows** — keeping irreversible agent actions behind a person.
