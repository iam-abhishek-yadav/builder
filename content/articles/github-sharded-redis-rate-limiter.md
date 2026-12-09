---
title: How GitHub scaled its API with a sharded Redis rate limiter
slug: github-sharded-redis-rate-limiter
topic: case-study
summary: GitHub's API limiter moved from Memcached, which could evict a live window, to Redis sharded by the application. The reset time is stored by the app, because a replica can still be serving a window the primary has already expired.
tags: rate-limiting
sourceName: GitHub
sourceUrl: https://github.blog/engineering/infrastructure/how-we-scaled-github-api-sharded-replicated-rate-limiter-redis/
featured: false
---
## At a glance

- **Problem:** The API limiter lived in shared Memcached, which could evict a live window and was about to split per datacenter, giving every client a fresh allowance in each one.
- **Design choice:** Move to Redis sharded by the application, with a primary for writes and replicas for reads, update the counter and reset time in one Lua script, and store the reset time explicitly instead of trusting TTLs.
- **Result:** Reliable limits and fewer support tickets, after two subtle bugs: a reset header that wobbled by a second, and a rejection that said 5,000 requests remained.

GitHub's API rate limiter used to be two Memcached keys. One is the counter. One is the time the window resets. On each request the counter is incremented, and if it was missing it starts at 1 and a reset time is written. If the reset time is already in the past, the counter starts over. If the counter is over the limit and the reset is still in the future, the request is rejected.

Two things made that untenable. Memcached was about to become one cluster per datacenter, which is fine for a cache and wrong for a limit: the same token would get a full window in each datacenter it happened to hit. And the cluster was shared with ordinary caches, so a full slab could evict a live window. Clients saw a fresh allowance. Sometimes only one of the two keys was evicted, and the counter survived next to a reset time in the future that no longer belonged to it.

MySQL was considered and skipped. A limit update is a write to a primary. The primaries were already busy. Replicas serve reads, which does not help a counter.

## Redis, sharded by the application

Each limit key is mapped by the application to a Redis cluster. Inside a cluster there is one primary, because Redis is single-threaded and the writes must be ordered, and several replicas for reads. The counter and its reset time are updated in a Lua script so the two keys move together. A feature flag sent a rising share of clients to the new backend and could be turned down without a deploy. After the Memcached path was deleted, the bug reports arrived.

## The reset time wobbled

The first Lua script returned Redis's TTL, and the application added that to its own clock to produce the `X-RateLimit-Reset` header. Time passes between the TTL read and the clock read. If that gap crosses a second boundary, the header is one second later than the header on the previous request. Sub-millisecond TTLs shrink the wobble and do not remove it. Computing the time entirely inside Redis would have worked, and would have made tests wait on the real clock.

The reset timestamp is now written by the application and stored beside the counter. Reading it back cannot drift. Redis still expires the keys, one second after the reset time, so clock skew between the app and Redis cannot delete a window that is still open. The cleanup is Redis's. The meaning of the window is the stored timestamp.

## A replica served a window the primary had already closed

The other report was a rejection whose headers said 5,000 requests remained. The check ran on a replica. The replica still had the previous window, so the application prepared a 429. The increment then ran on the primary, which expired the old window on access and started a new one. Redis replicas do not expire a key until the primary tells them to, and the primary does not expire a key until something touches it, apart from a slow random sample. The headers were filled from the primary's fresh window. The status code had been decided from the replica's stale one.

The application treats a stored reset time in the past as an empty window, even if Redis still has the key. And a request that is already over the limit does not make a second call. The headers on a rejection come from the same read that decided to reject.

The script that remains takes the key, how much to add, the next reset time, and the current time. If the stored reset is missing or already past, it sets the counter to zero and writes the new reset, with expiry one second later. Then it increments and returns the count and the reset time. A separate script reads both keys for the check. The application is what decides that a past reset means "this client has not used the new window."

## A gap that is still open

The counter is incremented after the request finishes, because a `304 Not Modified` response is not charged and the limiter only knows the status at the end. A client with one request left can start several at once, and all of them run before any is counted. The fix the author suggests is to charge at the start and refund when the response turns out to be a 304. Keeping the reset time in Redis next to every counter also roughly doubled the storage, which they accepted.

## What to take from it

- Do not derive a value from two clocks read at two moments. Store the timestamp once and read it back.
- A replica can lag in ways that matter: Redis replicas keep keys the primary has already expired. Decide an outcome and report it from the same read.
- Roll out a new backend behind a percentage flag that can be turned down without a deploy.
- Charging at the end of a request leaves a gap for concurrent requests. Charging at the start and refunding is tighter.
