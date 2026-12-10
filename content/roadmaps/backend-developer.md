---
title: Backend Developer Roadmap
slug: backend-developer
summary: Everything a backend engineer needs, in the order it pays off: HTTP, one language done well, API design, Postgres, auth, caching, queues, testing, shipping and operating in production, scaling, and adding LLM features.
featured: true
---

## How the web works
Before frameworks, understand what actually happens between a browser and your server. Every backend bug you debug later will involve one of these layers.

- HTTP in depth :: Methods, status codes, headers, caching headers, cookies, keep-alive
  - Know when to return 400 versus 422, 401 versus 403, 404 versus 410, and 500 versus 503. Interviewers ask, and clients depend on it.
  - [MDN: An overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview)
  - [RFC 9110: HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html)
- DNS, TCP and TLS :: How a domain name becomes a secure connection
  - Be able to explain a request end to end: DNS lookup, TCP handshake, TLS handshake, HTTP request, response.
  - [High Performance Browser Networking (free book)](https://hpbn.co/)
- HTTP/2 and HTTP/3 :: Multiplexing, header compression, QUIC
- Linux and the command line :: Processes, files, permissions, environment variables, ssh, logs
  - You will run, debug and inspect servers from a terminal. Get comfortable with ps, top, grep, curl, journalctl and tail -f.
  - [The Linux command line (free book)](https://linuxcommand.org/tlcl.php)
- Git and pull requests :: Branches, rebasing, resolving conflicts, writing good commit messages
  - [Pro Git (free book)](https://git-scm.com/book/en/v2)

## Pick one language and its ecosystem
Go deep in one backend language before collecting others. Hiring managers prefer someone who knows one stack properly over someone who has touched five.

- Choose your main stack :: Based on the jobs you want, not on hype
  - In India, Java with Spring Boot is the most common choice at banks, fintech and service companies, and is widely used at product companies too. Node.js with TypeScript is common at startups. Go is popular for infrastructure and high-throughput services. Python leads in AI-heavy teams.
  - [Browse jobs to see what your target companies use](/jobs)
- Java and Spring Boot :: Dependency injection, Spring Web, Spring Data JPA, profiles
  - [Spring guides](https://spring.io/guides)
- (alt) Node.js with TypeScript :: The event loop, async/await, streams, Express or Fastify
  - Understand why one slow synchronous function blocks every request on a Node server.
  - [Interactive JavaScript event loop explainer](/learn/how-it-works/javascript-event-loop)
  - [Node.js learn guides](https://nodejs.org/en/learn)
- (alt) Go :: Goroutines, channels, the standard net/http package, error handling
  - [A Tour of Go](https://go.dev/tour/)
- (alt) Python :: FastAPI or Django, type hints, async, virtual environments
  - [FastAPI tutorial](https://fastapi.tiangolo.com/tutorial/)
- Concurrency in your language :: Threads, async I/O, thread pools, race conditions
  - Learn what happens when two requests update the same row at once. This shows up in interviews and in production incidents.
- Package management and project structure :: Dependencies, lockfiles, configuration, environments

## Design APIs people enjoy using
Your API is a contract other teams build on. Good API design is mostly consistency and thinking about failure.

- REST fundamentals :: Resources, verbs, status codes, consistent naming
  - [Microsoft REST API guidelines](https://github.com/microsoft/api-guidelines)
- Validation and error responses :: Reject bad input early with clear, consistent error bodies
  - Use one error shape everywhere (a code, a message and field details). RFC 9457 problem details is a good default.
  - [RFC 9457: Problem details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html)
- Pagination, filtering and sorting :: Offset versus cursor pagination
  - Cursor pagination stays fast and correct on large, changing tables; offset pagination does neither.
- Idempotency :: Make retries safe with idempotency keys
  - learn: stripe-idempotency
  - learn: airbnb-avoiding-double-payments
  - Essential for payments and anything a client may retry after a timeout.
  - [Stripe: designing robust APIs with idempotency](https://stripe.com/blog/idempotency)
- Versioning and backward compatibility :: Add fields, don't change or remove them
- Documentation with OpenAPI :: A machine-readable contract that generates docs and clients
  - [OpenAPI specification](https://spec.openapis.org/oas/latest.html)
- (optional) GraphQL :: Client-shaped queries, resolvers, the N+1 problem and DataLoader
  - [GraphQL: learn](https://graphql.org/learn/)
- (optional) gRPC :: Protobuf contracts and fast service-to-service calls
  - [gRPC introduction](https://grpc.io/docs/what-is-grpc/introduction/)
- (optional) Real-time APIs :: WebSockets and server-sent events
  - learn: real-time-messaging-at-slack

## Databases, properly
Most backend work is getting data in and out of a database correctly and quickly. PostgreSQL is the most used database among developers, so start there.

- SQL fluency :: Joins, group by, subqueries, window functions, CTEs
  - [PostgreSQL tutorial](https://www.postgresql.org/docs/current/tutorial.html)
- Data modelling :: Tables, keys, normalization, and when to denormalize
  - Model a real domain (orders, payments, users) on paper first: entities, relationships, constraints.
- Indexes :: B-tree indexes, composite indexes and column order, reading EXPLAIN
  - Most slow queries are missing or misused indexes. Learn to read a query plan before you reach for a cache.
  - [Use The Index, Luke (free book)](https://use-the-index-luke.com/)
- Transactions and isolation levels :: ACID, read committed versus repeatable read versus serializable
  - Know lost updates and how to prevent them: SELECT ... FOR UPDATE, optimistic locking with a version column, or a unique constraint.
  - [PostgreSQL: transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
- Migrations :: Version your schema and change it without downtime
  - Expand and contract: add the new column, backfill, switch reads, then drop the old one.
- ORMs and the N+1 problem :: Use an ORM or query builder, but know the SQL it generates
- Connection pooling :: Why opening a connection per request falls over, and how poolers help
- (optional) NoSQL databases :: Document, key-value and wide-column stores, and when they fit better
  - MongoDB for flexible documents, DynamoDB or Cassandra for huge, predictable access patterns. Pick them for a reason, not by default.
  - [MongoDB data modelling](https://www.mongodb.com/docs/manual/data-modeling/)
- (optional) Full-text search :: Postgres full-text search first, Elasticsearch or OpenSearch when you outgrow it
  - learn: github-code-search

## Authentication and security
Security mistakes are the most expensive ones a backend engineer can make. Learn the standard approaches and don't invent your own.

- Authentication versus authorization :: Who you are versus what you may do
- Sessions and tokens :: Cookie sessions, JWTs, and the trade-offs of each
  - JWTs are hard to revoke. For most web apps, a server-side session in an httpOnly, secure, SameSite cookie is simpler and safer.
  - [JWT introduction](https://jwt.io/introduction)
- Password storage :: Hash with Argon2id or bcrypt, never encrypt or store plain text
  - [OWASP password storage cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- OAuth 2.0 and OpenID Connect :: "Sign in with Google" and delegated access
  - [OAuth 2.0 overview](https://oauth.net/2/)
- Role and permission checks :: Enforce authorization on the server, for every request
- OWASP Top 10 :: Injection, broken access control, misconfiguration and the rest
  - Broken access control (user A reading user B's data by changing an ID) is the most common real-world flaw.
  - [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- Secrets management :: Keep keys out of code and logs, rotate them
- Rate limiting and abuse prevention :: Protect login, signup and expensive endpoints
  - learn: github-sharded-redis-rate-limiter
- (optional) Managed auth providers :: Clerk, Auth0, Cognito or Firebase Auth when you would rather not run auth yourself

## Caching and performance
Measure first, then optimise. Caching is powerful and also the source of many subtle bugs.

- Profile before optimising :: Find where time actually goes: database, network, CPU or locks
- Cache patterns :: Cache-aside, write-through, TTLs, and invalidation
  - learn: cache-made-consistent
  - Decide up front how stale data may be, and how a cache entry gets removed when the source changes.
- Redis :: Caching, counters, rate limiters, locks and simple queues
  - [Redis documentation](https://redis.io/docs/latest/)
- HTTP caching and CDNs :: Cache-Control, ETags, and serving static content from the edge
  - [MDN: HTTP caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)
- Cache stampedes and hot keys :: What happens when a popular entry expires under load
  - learn: uber-40-million-reads-per-second

## Background work and messaging
Anything slow, unreliable or not needed for the response should move out of the request path.

- Background jobs :: Send emails, generate reports and call slow APIs outside the request
  - Use a job queue (BullMQ, Sidekiq, Celery or a Postgres-backed queue) with retries and a dead-letter queue.
- Message queues and event streams :: RabbitMQ or SQS for work queues, Kafka for event streams
  - [Apache Kafka documentation](https://kafka.apache.org/documentation/)
- Delivery guarantees :: At-least-once delivery means consumers must be idempotent
- Retries with backoff and jitter :: Retry safely without overwhelming a struggling dependency
  - [AWS Builders' Library: timeouts, retries and backoff with jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
- Transactional outbox :: Save a change and publish its event reliably
  - [microservices.io: transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html)
- Scheduled jobs :: Cron, and making sure a job runs exactly once when you have many servers

## Testing
Tests let you change code without fear. Favour tests that exercise real behaviour over tests that mock everything.

- Unit tests :: Pure logic, fast and focused
- Integration tests with a real database :: Run Postgres in a container instead of mocking it
  - [Testcontainers](https://testcontainers.com/)
- API and contract tests :: Check the HTTP contract your clients depend on
- The test pyramid :: How many tests of each kind, and why
  - [Martin Fowler: the practical test pyramid](https://martinfowler.com/articles/practical-test-pyramid.html)
- (optional) Load testing :: Find the breaking point before your users do
  - [k6 documentation](https://grafana.com/docs/k6/latest/)

## Ship and operate in production
Writing the code is half the job. The other half is deploying it safely and knowing when it breaks.

- Containers :: Package your service with Docker
  - [Docker: get started](https://docs.docker.com/get-started/)
- CI/CD :: Run tests and deploy automatically on every merge
  - [GitHub Actions documentation](https://docs.github.com/en/actions)
- Twelve-factor apps :: Configuration in the environment, stateless processes, logs as streams
  - [The Twelve-Factor App](https://12factor.net/)
- One cloud, the basics :: Compute, managed databases, object storage, networking and IAM on AWS, GCP or Azure
  - [AWS: getting started](https://aws.amazon.com/getting-started/)
- Observability :: Structured logs, metrics and distributed traces
  - Mid-level and senior roles increasingly expect you to instrument your own services. Learn the three signals and OpenTelemetry, the vendor-neutral standard for collecting them.
  - [OpenTelemetry documentation](https://opentelemetry.io/docs/)
- Health checks, timeouts and graceful shutdown :: The small things that prevent outages
- Incidents and postmortems :: Respond calmly, fix the cause, write a blameless review
  - [Google SRE book (free)](https://sre.google/sre-book/table-of-contents/)
- (optional) Kubernetes :: Deployments, services, config and autoscaling
  - [Kubernetes basics tutorial](https://kubernetes.io/docs/tutorials/kubernetes-basics/)
- (optional) Infrastructure as code :: Terraform or OpenTofu
  - [Terraform tutorials](https://developer.hashicorp.com/terraform/tutorials)

## Scale beyond one server
Learn these once your fundamentals are solid. They are the core of senior backend interviews and of the system design roadmap.

- Horizontal scaling and load balancing :: Stateless services behind a load balancer
  - learn: how-discord-scaled-elixir-to-5-million-users
- Database replication :: Read replicas, replication lag, failover
- Partitioning and sharding :: Splitting data when one database is not enough
  - learn: sharding-postgres-at-notion
- Consistency trade-offs :: CAP, eventual consistency, and what your users actually notice
- Monolith versus microservices :: Start with a modular monolith, split when team or scale demands it
- Go deeper :: The full design curriculum
  - [System Design roadmap](/roadmaps/system-design)

## Add AI features to your backend
Many backend roles now include LLM-powered features. You don't need to be an ML engineer, but you should be able to call models responsibly.

- Calling LLM APIs :: Requests, streaming responses, timeouts and retries
  - Treat the model like any other slow, occasionally failing dependency: timeouts, retries, fallbacks and cost limits.
  - [Claude API documentation](https://docs.claude.com/)
- Structured output and tool calling :: Get JSON your code can trust
- Embeddings and vector search in Postgres :: Semantic search without a new database
  - [pgvector](https://github.com/pgvector/pgvector)
- Cost, latency and caching for LLM calls :: Token budgets, prompt caching, and response caching
- Go deeper :: The full AI engineering path
  - [AI Engineer roadmap](/roadmaps/ai-engineer)

## Build, launch and get hired
Projects prove what you can do far better than certificates. Build two or three real ones, deploy them, and write about the decisions.

- Build a production-style project :: A real domain, a real database, deployed with CI, logs and tests
  - Ideas: a URL shortener with click analytics and rate limiting, a job queue dashboard, a payments-style ledger with idempotent APIs, a multi-tenant SaaS backend.
  - Write a README that explains your trade-offs (why this database, how you handle retries). Interviewers read it.
- Launch it publicly :: Put it in front of real users and collect feedback
  - [Launch your project on Launchpad](/launchpad)
- Prepare for DSA rounds :: Still the first filter at most companies
  - [Data Structures & Algorithms roadmap](/roadmaps/data-structures-and-algorithms)
- Prepare for machine coding and low-level design :: Clean, extensible code in 90 minutes
  - Common prompts in Indian product-company loops: parking lot, splitwise, rate limiter, elevator, in-memory key-value store, snake and ladder. You are graded on working code, class design and extensibility.
  - [Refactoring Guru: design patterns](https://refactoring.guru/design-patterns)
- Prepare for system design :: Expected from SDE-2 and above
  - [System Design roadmap](/roadmaps/system-design)
- Apply :: Find backend roles that match your stack
  - [Browse backend jobs](/jobs)
