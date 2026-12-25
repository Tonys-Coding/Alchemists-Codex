# AI Feature Decision Guide

Use this reference when choosing how an AI feature should get its facts, actions, and operating limits.

| Need | Prefer | Avoid |
|---|---|---|
| **Steer tone, format, or refusal rules** | A clear system prompt with a concrete output shape | Hoping a vague “be accurate” line will hold |
| **Answer from private or changing documents** | RAG with permission-aware retrieval, citations, and a missing-evidence refusal | Pasting the whole archive, or fine-tuning weekly policy edits into weights |
| **Find passages by meaning** | Embeddings from one model for both queries and documents | Mixing embedding models, or treating similarity as proof |
| **Read a live record or calculate** | A tool call executed by the application after authorization | Letting the model invent the record, or trusting tool arguments as authority |
| **Several dependent steps** | An agent loop with memory, an allowlist, and a step budget | An unbounded loop with broad tool access |
| **Screenshots, scans, or speech** | A vision encoder, OCR, or transcript, then the language model | Asking a text-only prompt to “see” a file that was never encoded |
| **Stable style or format at scale** | Fine-tuning after a measured prompt-and-RAG baseline | Fine-tuning as the first fix for missing facts |
| **Know if the feature works** | A fixed eval set for correctness, grounding, refusal, and format | Shipping from one fluent demo |
| **Untrusted documents or tool results** | Mark them as data, keep secrets out of the prompt, and check outputs | Relying on the system prompt alone |
| **Repeated FAQs and hard questions** | Cache with invalidation, route easy work to a smaller model, keep a timeout fallback | Sending every request to the largest model with no budget |

## Release questions

1. What evidence must be in the prompt before a factual answer is allowed?
2. Which actions can the model request, and who authorizes them?
3. What happens when retrieval is empty, a tool fails, or the model times out?
4. Which eval cases must pass before the next prompt or model change ships?
