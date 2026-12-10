---
title: System Design Roadmap
slug: system-design
summary: Learn to design scalable, reliable systems: the building blocks, data and distributed-systems fundamentals, reliability patterns, estimation, low-level design, classic case studies, AI system design, and a framework for HLD and LLD interviews.
featured: true
---

## Prerequisites
System design is built on a few fundamentals. If any of these feel shaky, fix them first; every design discussion assumes them.

- Networking basics :: IP, TCP versus UDP, DNS, HTTP, TLS, latency versus bandwidth
  - [High Performance Browser Networking (free book)](https://hpbn.co/)
- Operating system basics :: Processes, threads, memory, disk versus RAM, file systems
  - Know roughly how much slower a disk seek or a cross-region call is than reading from memory. Those ratios drive most design decisions.
- Database basics :: SQL, indexes, transactions
  - [Backend Developer roadmap: databases stage](/roadmaps/backend-developer)
- Build one real backend :: Design is much easier once you have deployed and debugged a service yourself

## The building blocks
Every large system is assembled from the same dozen components. Learn what each one does, how it fails and what it costs.

- Clients, servers and APIs :: Stateless services that can be copied freely
- DNS and load balancers :: Spreading traffic, layer 4 versus layer 7, health checks
- Reverse proxies and API gateways :: TLS termination, routing, authentication, rate limiting at the edge
- CDNs :: Serve static and cacheable content close to users
- Caches :: In-process caches and distributed caches like Redis
  - The questions to answer: what to cache, how stale it may be, and how entries are invalidated.
  - learn: cache-made-consistent
  - learn: dropbox-chrono-metadata-cache
- Relational databases :: Strong consistency, transactions, joins
- NoSQL databases :: Key-value, document, wide-column and graph stores, and the access patterns they fit
- Object storage :: Files, images and video in S3-style blob stores
  - learn: inside-the-magic-pocket
- Queues and event streams :: Decoupling producers from consumers
- Search indexes :: Inverted indexes for text search, Elasticsearch or OpenSearch
  - learn: github-code-search
  - learn: how-discord-indexes-trillions-of-messages
- (optional) Time-series and analytics stores :: Metrics, logs and OLAP databases

## Data at scale
Most hard design problems are data problems. This stage is the heart of the subject.

- Indexing :: B-trees and LSM trees, and why write-heavy stores choose LSM
  - [Use The Index, Luke (free book)](https://use-the-index-luke.com/)
- Replication :: Leader-follower, multi-leader, leaderless, and replication lag
  - Read-your-writes: after a user updates their profile, make sure they don't read a stale replica.
- Partitioning and sharding :: By key range or by hash, and choosing a shard key
  - A bad shard key creates hot partitions. Think about the access pattern before the data size.
  - learn: sharding-postgres-at-notion
  - learn: how-discord-stores-trillions-of-messages
- Consistent hashing :: Adding or removing nodes without reshuffling everything
- Transactions and isolation :: ACID, isolation anomalies, and distributed transactions
- SQL versus NoSQL :: Choose by access patterns, consistency needs and team familiarity
- Designing Data-Intensive Applications :: The single most useful book on this subject
  - [Designing Data-Intensive Applications](https://dataintensive.net/)

## Distributed systems fundamentals
Once data lives on more than one machine, networks fail, clocks drift and messages arrive twice. These ideas explain how real systems cope.

- CAP and PACELC :: The trade-off between consistency and availability during partitions, and latency otherwise
- Consistency models :: Strong, causal, read-your-writes and eventual consistency
- Consensus and leader election :: How a cluster agrees despite failures
  - [Raft: an understandable consensus algorithm (visualisation)](https://raft.github.io/)
- Quorums :: Why reading and writing to a majority gives consistency
  - [Amazon's Dynamo paper](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf)
- Idempotency and delivery guarantees :: At-most-once, at-least-once, and why exactly-once is mostly an illusion
  - learn: stripe-idempotency
- Time and ordering :: Clock skew, logical clocks, and why timestamps can lie
- (optional) Read the classic papers :: Google File System, MapReduce, Bigtable, Spanner
  - [Papers We Love](https://paperswelove.org/)

## Communication patterns
How services talk to each other determines coupling, latency and failure behaviour.

- Synchronous APIs :: REST, gRPC and GraphQL, and when each fits
- Real-time delivery :: Polling, long polling, server-sent events and WebSockets
  - learn: real-time-messaging-at-slack
  - learn: how-figma-multiplayer-works
- Asynchronous messaging :: Work queues versus publish-subscribe
- Event-driven architecture :: Events as the source of truth, and the complexity that comes with it
- Sagas and the outbox pattern :: Business transactions that span services
  - [microservices.io: saga pattern](https://microservices.io/patterns/data/saga.html)
- (optional) CQRS and event sourcing :: Separate read and write models, store every change as an event

## Reliability and resilience
Senior interviews now grade operational thinking explicitly: what breaks first, how you notice, and how you recover.

- Timeouts, retries and backoff with jitter :: Retrying without causing a retry storm
  - [AWS Builders' Library: timeouts, retries and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
- Circuit breakers and bulkheads :: Stop one failing dependency from taking everything down
- Rate limiting and load shedding :: Token bucket, leaky bucket, sliding window
  - learn: github-sharded-redis-rate-limiter
- Backpressure and graceful degradation :: Serve a reduced experience instead of failing completely
- Redundancy and failover :: Multiple availability zones and regions, active-active versus active-passive
- SLIs, SLOs and error budgets :: Define "reliable enough" in numbers
  - [Google SRE book: service level objectives](https://sre.google/sre-book/service-level-objectives/)
- Observability :: Logs, metrics and traces that tell you where a request went wrong
  - [OpenTelemetry documentation](https://opentelemetry.io/docs/)
- Safe deployments :: Canary releases, feature flags and fast rollback
  - [AWS Builders' Library](https://aws.amazon.com/builders-library/)

## Back-of-the-envelope estimation
Rough numbers decide whether you need one database or fifty. Interviewers expect quick, reasonable estimates, not precision.

- Latency numbers :: Memory, SSD, network within a region, cross-continent round trips
  - [Latency numbers every programmer should know](https://gist.github.com/jboner/2841832)
- Traffic estimation :: Daily active users to requests per second, and peak versus average
  - 1 million requests a day is only about 12 per second on average. Peaks are often 5 to 10 times higher.
- Storage and bandwidth :: Bytes per record times records per day times retention
- Cost estimation :: What the design costs per month and per request, and the biggest cost driver
  - Senior loops increasingly ask "what does this cost at 1 million users?". "Add more servers" is no longer an acceptable answer.

## Low-level design
LLD, often run as a machine coding round, tests whether you can turn requirements into clean, extensible code. In India it is standard from SDE-2 upward and often an elimination round.

- Object-oriented design :: Encapsulation, composition over inheritance, interfaces
- SOLID principles :: The five principles behind maintainable classes
- Design patterns :: Strategy, factory, observer, decorator, singleton, state, and when not to use them
  - [Refactoring Guru: design patterns](https://refactoring.guru/design-patterns)
- Modelling with classes :: Entities, relationships and simple class diagrams
- Concurrency in LLD :: Thread safety, locks, and designing for concurrent access
  - A thread-safe rate limiter or an in-memory key-value store with TTLs are common follow-ups.
- Practise classic LLD problems :: Write working code within 90 minutes
  - Parking lot, Splitwise, elevator system, library management, snake and ladder, BookMyShow seat booking, rate limiter, LRU cache, logger, vending machine.
  - Graded on working code, readable class design, extensibility when requirements change, and tests or a demo.

## Classic high-level design problems
Work through these until you can drive the discussion yourself. Each one teaches a different set of trade-offs.

- URL shortener :: ID generation, redirects at scale, analytics
  - learn: design-a-url-shortener
- Rate limiter :: Algorithms, distributed counters, where to enforce it
  - learn: github-sharded-redis-rate-limiter
- News feed :: Fan-out on write versus fan-out on read, ranking, celebrities
- Chat application :: WebSockets, presence, message ordering, delivery receipts, group chats
  - learn: real-time-messaging-at-slack
  - learn: how-discord-scaled-elixir-to-5-million-users
- Notification system :: Multiple channels, priorities, retries, user preferences
  - learn: phonepe-bullhorn
- Ride-hailing :: Location updates, geospatial indexing, matching drivers to riders
  - Popular at Indian companies such as Ola, Uber and Rapido. Geohashes or quadtrees for "nearby drivers".
  - learn: uber-h3-spatial-index
- Payments and wallets :: Ledgers, idempotency, reconciliation, exactly-once money movement
  - Very common at Indian fintech companies (PhonePe, Razorpay, Paytm, Cred). Think about double-entry ledgers and what happens when the bank times out.
  - learn: airbnb-avoiding-double-payments
  - learn: stripe-idempotency
- Search autocomplete :: Tries, top-k suggestions, precomputation
  - [Trie, step by step](/learn/dsa/trees/implement-trie-prefix-tree)
- Video streaming :: Upload pipeline, transcoding, adaptive bitrate, CDN delivery
- E-commerce flash sale :: Inventory under extreme concurrency, queues, preventing overselling
- Distributed cache or key-value store :: Partitioning, replication, eviction
  - learn: uber-40-million-reads-per-second
- (optional) Web crawler and file storage service :: Politeness and deduplication; chunking and sync
- Learn from public material :: An open collection of designs and building blocks
  - [The System Design Primer](https://github.com/donnemartin/system-design-primer)

## Designing AI systems
LLM components are now common in design interviews at AI-first companies and for senior roles elsewhere. You need systems-level reasoning, not ML research depth.

- LLM calls as a dependency :: Slow, expensive, non-deterministic, sometimes down
  - Design for timeouts, streaming, retries, fallbacks to a smaller model, and per-request cost.
- Retrieval-augmented generation :: Ingestion, chunking, embeddings, vector search, reranking, citations
  - A typical prompt: "Design a question-answering system over a company's internal documents."
- Agents and tool use :: Tool permissions, loops, human approval, sandboxing
- Caching and cost control :: Prompt caching, response caching, routing easy requests to cheaper models
- Evaluation and monitoring :: Offline eval sets, online quality signals, regressions after a model change
  - learn: how-uber-evals-1-million-agent-skill-invocations-a-month
- Safety :: Prompt injection, data leakage, guardrails, audit logs
  - [OWASP Top 10 for LLM applications](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- Go deeper :: The full AI engineering path
  - [AI Engineer roadmap](/roadmaps/ai-engineer)

## Ace the design interview
A clear structure keeps a 45 to 60 minute interview on track and shows seniority more than any single component choice.

- Follow a framework :: Requirements, estimates, API, data model, high-level design, deep dives, trade-offs
  - Spend the first 5 to 10 minutes on functional and non-functional requirements. Skipping this is the most common reason strong engineers fail.
- Lead the deep dives :: Pick the hardest part (the hot shard, the fan-out, the payment race) and go deep
- Talk in trade-offs :: Every choice has a cost; say what you give up and why it is acceptable
- Say what breaks first :: Bottlenecks, single points of failure, and how you would detect and fix them
- Know what each level expects :: LLD from SDE-2, HLD from SDE-2 or SDE-3, design-heavy loops for senior and staff
  - For experienced hires, the design and hiring-manager rounds usually decide the offer; DSA is the filter you must not fail.
  - [Data Structures & Algorithms roadmap](/roadmaps/data-structures-and-algorithms)
- Practise out loud :: Mock interviews with a peer, drawing on a whiteboard tool
  - [Excalidraw](https://excalidraw.com/)
- Read how real companies built things :: Engineering blogs and case studies
  - [Netflix tech blog](https://netflixtechblog.com/)
  - [Uber engineering blog](https://www.uber.com/blog/engineering/)
- Apply :: Find roles at your level
  - [Browse jobs](/jobs)
