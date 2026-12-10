---
title: AI Engineer Roadmap
slug: ai-engineer
summary: Build production LLM applications: engineering foundations, how models work, model APIs and tool calling, prompt and context engineering, RAG, agents and MCP, evals, safety, cost and latency, open models, and a portfolio that gets you hired.
featured: true
---

## What an AI engineer does
An AI engineer builds products on top of foundation models: wiring them into software, giving them the right context and tools, and proving they work. It is a software engineering role first, and it is different from training models.

- AI engineer versus ML engineer versus data scientist :: Building with models versus training them versus analysing data
  - AI engineers mostly call hosted or open models through APIs, and spend their time on context, tools, evaluation and production reliability. ML engineers train and serve models. Data scientists answer questions with data.
- What job postings ask for :: LLM application work, Python, evals, agents and RAG
  - One widely cited analysis of about 390 AI engineering postings from 2026 found evaluation skills in over half of them, ahead of PyTorch. That is why evals have a full stage below.
  - [Browse AI engineering jobs](/jobs)
- (optional) The forward deployed variant :: Building AI systems inside customer environments
  - [Forward Deployed Engineer roadmap](/roadmaps/forward-deployed-engineer)

## Software engineering foundations
Most AI engineering failures are ordinary engineering failures: no tests, no logging, no retries. Get these right first.

- Python for production :: Typing, packaging, async, testing with pytest
  - [Python tutorial](https://docs.python.org/3/tutorial/)
- (alt) TypeScript :: Many AI products are built in TypeScript end to end
  - [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- A web framework :: Expose your AI features as APIs
  - [FastAPI tutorial](https://fastapi.tiangolo.com/tutorial/)
- SQL and Postgres :: Store conversations, documents, feedback and eval results
  - [PostgreSQL tutorial](https://www.postgresql.org/docs/current/tutorial.html)
- Git, Docker and CI :: Ship reproducibly
  - [Docker: get started](https://docs.docker.com/get-started/)
- Backend basics :: Auth, background jobs, caching, observability
  - [Backend Developer roadmap](/roadmaps/backend-developer)

## How LLMs work, enough to reason about them
You don't need to train models, but you need a working mental model to debug them, pick the right one and predict cost and failure modes.

- Tokens and context windows :: Why pricing, limits and latency are all counted in tokens
- Next-token prediction and sampling :: Temperature, top-p, and why outputs vary between runs
- Transformers and attention, intuitively :: What the model can and cannot "see"
  - [3Blue1Brown: neural networks and transformers (videos)](https://www.3blue1brown.com/topics/neural-networks)
- Embeddings :: Text as vectors, and similarity as distance
- Pre-training, fine-tuning and RLHF :: How a base model becomes an assistant
- Reasoning models :: Models that think before answering, and when the extra latency and cost are worth it
- Choosing a model :: Quality versus latency versus cost, hosted versus open-weight
  - learn: anthropic-s-migration-of-messages-api-from-python-to-rust
- (optional) Build a small language model from scratch :: Demystifies everything above
  - [Andrej Karpathy: Neural Networks, Zero to Hero](https://karpathy.ai/zero-to-hero.html)

## Working with model APIs
The model API is your main building block. Learn every feature it offers, because each one saves you from writing fragile code.

- Messages and system prompts :: Roles, multi-turn conversations, and what the model receives
  - [Claude API documentation](https://docs.claude.com/)
  - [OpenAI API documentation](https://platform.openai.com/docs/overview)
- Streaming :: Show output as it is generated, and handle partial responses
- Structured output :: Get JSON that matches a schema, and validate it anyway
  - [Pydantic](https://docs.pydantic.dev/latest/)
- Tool calling :: Let the model request actions your code performs
- Multimodal input :: Images, PDFs and audio
- Prompt caching and batching :: Cut cost and latency for repeated context and offline jobs
- Rate limits, retries and errors :: Backoff, timeouts and fallback models
- Track cost and usage :: Tokens per request, per user and per feature, from day one

## Prompt and context engineering
What you put in the context window decides the quality of the output. Treat prompts and context like code: versioned, reviewed and tested.

- Clear instructions :: Say exactly what you want, why, and in what format
  - [Anthropic: prompt engineering overview](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview)
- Examples (few-shot) :: Show the model what good output looks like
- Structure the context :: Separate instructions, documents and examples clearly (XML tags work well)
- Let the model think :: Ask for reasoning before the answer on hard tasks
- Context engineering :: Choose what goes in: retrieved documents, memory, tool results, conversation history
  - Long contexts cost money and can dilute attention. Summarise, filter and order what matters most.
- Prompt versioning :: Keep prompts in source control and test changes against your evals

## Retrieval-augmented generation (RAG)
RAG remains the most widely deployed LLM pattern: answer from your own data instead of the model's memory.

- The RAG pipeline :: Ingest, chunk, embed, store, retrieve, generate with citations
- Chunking strategies :: By size, by structure (headings, sections), with overlap, with added context
- Embedding models :: Choosing one, dimensions, multilingual needs (important for Indian languages)
- Vector search :: Approximate nearest neighbours, and storing vectors in Postgres
  - Start with pgvector in the Postgres you already run before adding a dedicated vector database.
  - [pgvector](https://github.com/pgvector/pgvector)
- Hybrid search :: Combine keyword (BM25) and vector search; catch exact names and codes
- Reranking :: A second, more precise pass over the top results
- Measure retrieval quality :: Recall@k and precision on a labelled set of questions
  - When answers are wrong, check whether retrieval found the right passage before touching the prompt.
- (optional) Advanced retrieval :: Query rewriting, multi-hop retrieval, metadata filters, knowledge graphs

## Agents and tools
An agent is a model that decides which tools to call, in a loop, until a task is done. Powerful, but also the easiest place to build something unreliable.

- Workflows before agents :: Use fixed steps when the path is known; reach for agents only when it isn't
  - [Anthropic: building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- Designing tools :: Clear names, tight schemas, helpful error messages, small permissions
- The agent loop :: Plan, call tools, observe, repeat, and when to stop
- Model Context Protocol (MCP) :: The standard way to connect models to tools and data
  - Build a small MCP server for a system you know (your database, a ticketing tool, a codebase).
  - [Model Context Protocol](https://modelcontextprotocol.io/)
- Memory and state :: What the agent remembers within a task and across sessions
- Human in the loop :: Approval steps for risky actions like payments, emails and deletes
- Sandboxing :: Run agent actions with least privilege and isolated environments
- (optional) Multi-agent systems :: Orchestrator and worker agents, and the overhead they add
- (optional) Agent frameworks :: Know one, but understand the loop well enough to write it yourself

## Evals
Evaluation is what separates a demo from a product, and the skill hiring managers probe most. If you can't measure it, you can't improve it.

- Why evals :: Prompts, models and data change; evals tell you whether things got better or worse
  - [Hamel Husain: your AI product needs evals](https://hamel.dev/blog/posts/evals/)
- Build an eval dataset :: Real examples, edge cases and past failures, with expected behaviour
  - Start with 30 to 50 hand-written cases from real usage. Grow the set every time you find a new failure.
- Error analysis :: Read outputs, group failures, fix the biggest category first
- Code-based graders :: Exact match, schema checks, regex, unit tests on generated code
- LLM-as-judge :: Grade open-ended outputs with a model, and check the judge against human labels
- Evals in CI :: Run them on every prompt or model change, like regression tests
  - learn: how-uber-evals-1-million-agent-skill-invocations-a-month
- Online evaluation :: User feedback, sampled reviews, monitoring quality in production
- Learn from a real system :: How a large company evaluates agent behaviour at scale
  - learn: how-uber-evals-1-million-agent-skill-invocations-a-month

## Production, safety and cost
Shipping an LLM feature means owning its latency, cost, failures and risks like any other production system.

- Tracing and observability :: Log every model call with inputs, outputs, tokens, latency and cost
  - [OpenTelemetry: semantic conventions for generative AI](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- Latency :: Streaming, smaller models for simple steps, parallel calls, caching
- Cost control :: Budgets per user, routing to cheaper models, prompt caching
- Guardrails :: Input and output checks, refusing out-of-scope requests, validating tool arguments
- Prompt injection and data leakage :: Treat retrieved content and tool output as untrusted
  - [OWASP Top 10 for LLM applications](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- Privacy and compliance :: PII handling, data retention, and India's Digital Personal Data Protection Act
- Fallbacks and graceful failure :: What the user sees when the model is slow, wrong or down

## Open models and fine-tuning
Hosted APIs cover most needs. Open-weight models matter when cost, latency, privacy or customisation demand them.

- Run models locally :: Try open-weight models on your laptop
  - [Ollama](https://ollama.com/)
- Serving open models :: Batching, GPU memory, throughput versus latency
  - [vLLM documentation](https://docs.vllm.ai/)
- Quantisation :: Smaller, faster models at some cost in quality
- When to fine-tune :: Only after prompting and retrieval fall short, and with evals to prove it helped
- (optional) Parameter-efficient fine-tuning :: LoRA and QLoRA
  - [Hugging Face LLM course](https://huggingface.co/learn/llm-course)
- (optional) Indian-language models :: Models and datasets built for Indian languages

## Build a portfolio and get hired
AI engineering hiring rewards shipped, measured projects. Show the eval results, not just the demo.

- Project: RAG over real documents, with evals :: Answer questions over a documentation set, with citations and a retrieval-quality report
  - Include the eval dataset, the metrics before and after each improvement, and the cost per query.
- Project: an agent with an MCP server :: An assistant that safely takes actions in a real tool
  - Show the permission model, the human approval step and the failure cases you handled.
- Project: an AI feature in a full-stack app :: Streaming UI, structured output, cost tracking, feedback buttons
- Launch publicly :: Real users produce the best eval data
  - [Launch your project on Launchpad](/launchpad)
- Interview preparation :: DSA, AI system design, take-home projects, and deep dives on your own projects
  - Expect "design a RAG system over internal documents", "how would you evaluate this feature?" and "the model got worse after an update; what do you do?".
  - [System Design roadmap: designing AI systems](/roadmaps/system-design)
  - [Data Structures & Algorithms roadmap](/roadmaps/data-structures-and-algorithms)
- Apply :: Find AI engineering roles
  - [Browse AI jobs](/jobs)
