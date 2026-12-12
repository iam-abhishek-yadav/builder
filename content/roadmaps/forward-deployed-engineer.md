---
title: Forward Deployed Engineer
slug: forward-deployed-engineer
summary: From solid engineering fundamentals to shipping AI and data systems inside customer environments: the skills a forward deployed engineer needs, in the order that pays off.
featured: true
---

## Understand the role
A forward deployed engineer (FDE) is a software engineer who works directly with one customer at a time, inside their systems, until the product works in production. The title started at Palantir and is now used by AI labs such as OpenAI and Anthropic and by data platforms such as Databricks.

- What an FDE actually does :: Scope a messy customer problem, build in their environment, ship to production, feed what you learn back to product
  - [OpenAI: Forward Deployed Engineer posting](https://openai.com/careers/forward-deployed-engineer-(fde)-sf-san-francisco/)
  - [Anthropic careers (Applied AI)](https://www.anthropic.com/careers/jobs)
  - [The Pragmatic Engineer: Forward deployed engineers](https://newsletter.pragmaticengineer.com/p/forward-deployed-engineers)
  - Read three or four current postings side by side. The recurring themes are production code, integration with customer systems, stakeholder work up to executives, and turning one-off fixes into reusable patterns.
- FDE vs software, solutions and support engineers :: Who you build for and how far you take it
  - A product engineer builds for every customer from the inside. A solutions engineer proves fit before the sale. An FDE owns delivery after it, writing production code for one customer.
  - The roles blur at small companies. Ask what share of the job is writing code that ships.
- Two flavours of FDE :: Data-platform deployments versus AI-lab deployments
  - Palantir- and Databricks-style roles centre on data integration, pipelines and executive engagement.
  - AI-lab roles add LLM application work: agents, tool integrations, evaluation and reporting model behaviour back to research.
  - [Palantir careers](https://www.palantir.com/careers/)
- (optional) Expect travel and on-site time :: Postings commonly list 25 to 50 percent travel
  - Decide early whether that fits your life; it is the most common reason people leave the role.

## Production engineering foundations
Every source agrees on this: FDEs are hired as engineers first. Most postings ask for production code, and Python is by far the most requested language.

- Python, properly :: Packaging, typing, testing, async and the standard library, not just scripts
  - [Python tutorial](https://docs.python.org/3/tutorial/)
- A second language :: TypeScript for web and tooling, or Java for enterprise backends
  - [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- (alt) Go :: Common in infrastructure-heavy customers
- Git and code review :: Small reviewable changes in repositories you do not own
  - [Pro Git](https://git-scm.com/book/en/v2)
- SQL and data modeling :: Joins, window functions, indexes and reading query plans
  - [PostgreSQL tutorial](https://www.postgresql.org/docs/current/tutorial.html)
- HTTP and APIs :: Status codes, headers, timeouts, caching and pagination
  - [MDN: HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP)
- Debugging unfamiliar systems :: Logs, the shell, network tools and reading someone else's code fast
  - Much of the job is making sense of a customer's codebase and infrastructure in days, not months.
- Practical coding under time pressure :: The kind of problems FDE interviews use
  - Rate limiters, parsing messy CSV or JSON, retry with backoff, a streaming consumer, refactoring a long function so it can be tested.
- (optional) Designing data-intensive systems :: The standard deep reference for storage, replication and streams
  - [Designing Data-Intensive Applications](https://dataintensive.net/)

## Integrating with customer systems
Connecting your product to the systems a customer already runs is where most deployments start, and where most of them stall.

- REST APIs and webhooks :: Consume and expose APIs that survive retries, duplicates and partial failure
  - [Stripe: idempotent requests](https://docs.stripe.com/api/idempotent_requests)
- Enterprise auth and SSO :: OAuth 2.0, OpenID Connect and SAML against a customer's identity provider
  - [OAuth 2.0](https://oauth.net/2/)
  - [OAuth 2.0 simplified](https://www.oauth.com/)
- Data ingestion pipelines :: Pull, clean and load customer data, with backfills and schema drift
  - Validate data at the boundary and keep a record of what was loaded and when.
- Queues and background work :: Keep slow or flaky integrations out of user-facing requests
- Working within customer constraints :: Limited access, change approvals, VPNs and security reviews
  - Plan the integration around what you can actually get access to, and ask for access early.
- (optional) GraphQL :: Increasingly common in modern SaaS APIs

## Cloud, deployment and security
Your code has to run in infrastructure you do not control, often with stricter rules than your own company's.

- Containers :: One artifact that runs the same in every customer environment
  - [Docker: get started](https://docs.docker.com/get-started/)
- One cloud in depth :: Compute, networking, IAM and managed data services on AWS, GCP or Azure
  - Depth in one cloud transfers; shallow knowledge of three does not.
- Infrastructure as code :: Reproducible environments per customer
  - [Terraform tutorials](https://developer.hashicorp.com/terraform/tutorials)
- CI/CD :: Automated tests and deploys, including into customer-managed environments
  - [GitHub Actions docs](https://docs.github.com/en/actions)
- Private and restricted networking :: VPCs, private endpoints, proxies, on-prem and air-gapped setups
- Observability :: Logs, metrics and traces so you can debug without direct access
  - [OpenTelemetry](https://opentelemetry.io/docs/)
- Security and compliance basics :: Least privilege, secrets management, data residency and audit trails
  - [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- (optional) Kubernetes :: Common at larger customers
  - [Kubernetes basics](https://kubernetes.io/docs/tutorials/kubernetes-basics/)
- (optional) Twelve-factor apps :: A compact checklist for apps that deploy cleanly anywhere
  - [The Twelve-Factor App](https://12factor.net/)

## Applied AI and LLM systems
AI-lab FDE roles now expect hands-on experience building, deploying and evaluating LLM systems. This is the fastest-growing part of the job.

- LLM APIs :: Messages, streaming, tool calling, structured output, rate limits and errors
- Prompt and context engineering :: Instructions, examples and grounding that hold up on real customer inputs
- Retrieval-augmented generation :: Chunking, embeddings, vector search, reranking and citing sources
  - Postgres with pgvector is often enough to start; add a dedicated vector store when you have a reason.
- Evaluations :: How you prove a change made things better, not just different
  - [OpenAI: evals guide](https://platform.openai.com/docs/guides/evals)
  - learn: how-uber-evals-1-million-agent-skill-invocations-a-month
  - Build the first test set from the customer's own examples before tuning anything.
- Agents and workflows :: Start with the simplest pattern that works; add autonomy only when needed
  - [Anthropic: Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
  - [Anthropic: How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)
- Tool integrations with MCP :: Expose customer systems to models through MCP servers
  - [Model Context Protocol](https://modelcontextprotocol.io/docs/getting-started/intro)
- Guardrails and LLM security :: Prompt injection, data leakage and permission boundaries
  - [OWASP Top 10 for LLM applications](https://genai.owasp.org/llm-top-10/)
- Cost and latency :: Caching, model choice, batching and budgets the customer can live with
- (optional) One agent framework in depth :: Pick one and learn its failure modes rather than skimming several
- (optional) Fine-tuning :: Rarely the first answer; know when it beats better prompts and retrieval

## Discovery and decomposition
The skill that most separates FDEs from other engineers, and the interview round candidates most often fail.

- Always be scoping :: Find the real problem, the users, the constraints and what success means
- Decomposing ambiguous problems :: Clarify the goal and metrics, map inputs, break the work down, sequence by risk
  - State assumptions out loud and name the failure modes. Jumping straight to a solution is the most common mistake.
- Walking skeleton first :: A thin end-to-end version on real data before any part is polished
- Prototype on the customer's data :: Show something working in their world within days
- Trade scope, speed and quality deliberately :: Make the trade-off explicit and agree it with the customer

## Working with customers and stakeholders
Postings consistently ask for engagement from hands-on engineers up to executives.

- Explaining trade-offs to non-engineers :: Translate technical risk into business terms
- Technical writing :: Design docs, decision records, runbooks and short status updates
- Delivering bad news :: Slipped dates, blocked access, model limitations: early, clearly and with a plan
- Pushing back :: Say no to requests that weaken security or governance, and offer an alternative
- Running on-site workshops :: Discovery sessions, demos and training for the customer's team

## Ship, operate and hand off
The goal is a system the customer trusts and can run without you.

- Staged rollouts :: Pilot users, feature flags and a rollback plan instead of one big launch
- Reliability in production :: Timeouts, retries, graceful degradation and on-call basics
  - [Google SRE book](https://sre.google/sre-book/table-of-contents/)
- Performance and migrations :: Measure first, fix the bottleneck that matters, migrate in safe steps
  - learn: anthropic-s-migration-of-messages-api-from-python-to-rust
- Documentation and handoff :: Leave the customer's team able to operate and extend what you built
- Turn one-offs into reusable patterns :: Tools, templates and playbooks so the next deployment is faster
- Feed learnings back to product :: Repeated workarounds and model failures are product requirements

## Getting hired as an FDE
FDE interview loops differ from standard software interviews. Prepare for them specifically.

- Build a deployment-style portfolio :: Ship one real project end to end, with evals, tracing and a write-up
  - For example a support assistant with a test set and quality gates, or an integration that syncs a real API into a database.
- Know the interview loop :: Practical coding, system design, a decomposition case, a client simulation and behavioural rounds
  - Some AI labs add a take-home build.
- Practise the decomposition case :: Timed, out loud, with someone playing the customer
- Prepare customer stories :: Six to eight short stories with clear ownership and measurable outcomes
- Research each company :: Read its engineering blog and recent launches; know which FDE flavour it hires for
