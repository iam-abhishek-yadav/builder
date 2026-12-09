---
title: How Discord Scaled Elixir to 5,000,000 Concurrent Users
slug: how-discord-scaled-elixir-to-5-million-users
topic: case-study
summary: A large Discord server is one process that fans a message out to every session. At 30,000 people online, that send became the bottleneck. They split the fan-out, shared the hash ring without copying it, and capped in-flight calls.
tags: chat, realtime
sourceName: Discord
sourceUrl: https://discord.com/blog/how-discord-scaled-elixir-to-5-000-000-concurrent-users
featured: false
---
## At a glance

- **Problem:** A Discord server is one Erlang process that sends every event to every connected session. At about 30,000 people online, publishing one event took up to 2.1 seconds.
- **Design choice:** Send once per node instead of once per session (Manifold), keep the hash ring on Erlang's shared read-only heap (FastGlobal), and refuse to queue calls past a limit (a semaphore on an ETS counter).
- **Result:** Publishing to big servers stopped falling behind, a session-node restart's ring lookups went from about 30 seconds to 750 ms, and a later presence-service crash did not take sessions down with it.

Discord's real-time path is pub/sub on the Erlang VM. A person connects over a WebSocket and gets a session process. That process talks to the guild processes, one per Discord server, which live on other nodes. When something happens in a guild, the guild process sends it to every session that is in it. Coming online is the same shape: the guild tells every other session that this person is here.

That was fine for groups of about 25. It broke for servers the size of a large subreddit, on the order of 30,000 people online at once. The guild process is one Erlang process, so it is one thread of work. Its queue grew faster than it could drain, and operators had to turn features off by hand during peak hours.

## Fan-out was the hot path

Sending a message to another Erlang process is not free. A single `send` measured 30 to 70 microseconds, because the VM can deschedule the sender. Publishing one event to a large guild then took 900 ms to 2.1 seconds. Sharding the guild process would have been a large rewrite, and the guild was already accumulating other work.

Spawning a process per publish would spread the CPU, and spawning is cheap. It would also break ordering. Clients depend on events arriving in the order they were produced. Separate processes can be scheduled apart.

The fix groups the destination process ids by the node they live on, and sends once per node to a partitioner on that node. The partitioner hashes the ids, splits them across the cores, and worker processes do the final send. The original publisher calls `send` once per remote node, not once per session. Order on a given route is the order of those sends. The same change cut the bytes on the wire between nodes, because one message to a node replaces thousands.

## The hash ring could not be a process

Sessions find a guild by consistent hashing. The ring used to live behind one process, reached through a C port. A burst of reconnects saturated that process and the node fell over.

An average user is in about five guilds. A session node can hold about 500,000 sessions. If that node restarts, every session looks up every guild. A request/reply to another process is about 12 microseconds, so the lookups alone are about 30 seconds, before the VM schedules anything else.

Moving the ring into ETS, Erlang's in-memory table, dropped a read to about 7 microseconds, and the restart math was still about 17.5 seconds. ETS copies the value out. The ring is large, so the copy was the cost.

Erlang will place the return value of a function that always returns the same constant on a read-only shared heap. Processes can read it without a copy. Discord builds that function at runtime: compile a module whose one function returns the ring. A lookup fell to about 0.3 microseconds, and the same restart math fell to about 750 ms. Building the module can take up to a second. The ring rarely changes, so that cost is acceptable. The Elixir port of this idea avoids creating an atom per version.

## A fast path removed the backpressure that had been protecting the next process

Once the ring was fast, the processes that look up a guild pid became the pile-up. About five million session processes could stampede about ten of them, one per guild node. A timed-out call stays in the callee's queue. The session retries after a backoff, the queue grows, the session blocks, its own mailbox grows, and the VM runs out of memory. That had been hidden when the ring itself was slow.

A circuit breaker was the wrong tool. A burst of timeouts would then stop every attempt, including the ones that would have worked.

An atomic counter in ETS can act as a semaphore. `update_counter` increments only if the result would stay under a limit, and it returns the new value, so the caller does not need another read. If too many calls are already in flight, the session does not enqueue another one. Write-concurrency mode on the table keeps the counter from becoming its own bottleneck.

The week after this shipped, presence servers crashed for an unrelated reason. Sessions did not follow them down. Presence rebuilt in minutes.

Discord open-sourced the three pieces: Manifold (the per-node send), FastGlobal (the compiled-constant trick), and Semaphore (the ETS counter). The ring itself became `ex_hash_ring`, a pure Elixir rewrite of the C library they had started with.

## What to take from it

- Fan-out from one process is a hidden loop over every subscriber. Count the sends.
- Shared read-only data does not belong behind a process if the value is large and rarely written.
- Fixing one bottleneck can remove the backpressure that was protecting the next service. Let the caller refuse to enqueue.
- A circuit breaker stops everything after a burst of failures. A limit on in-flight calls keeps the calls that would have worked.
