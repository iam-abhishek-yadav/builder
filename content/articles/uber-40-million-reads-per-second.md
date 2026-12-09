---
title: How Uber Serves Over 40 Million Reads Per Second
slug: uber-40-million-reads-per-second
topic: case-study
summary: Uber's Docstore answers point reads from Redis before MySQL. The cache sits in the query engine, off the shard map, so a hot key is not a hot partition. Binlog events refresh rows within seconds, and an older timestamp cannot overwrite a newer one.
tags: caching, databases
sourceName: Uber
sourceUrl: https://www.uber.com/us/en/blog/how-uber-serves-over-40-million-reads-per-second-using-an-integrated-cache/
featured: false
---
## At a glance

- **Problem:** Docstore serves tens of millions of requests a second, and more than half are point reads. Scaling the database for them was expensive and did not fix hot keys, and every team ran its own Redis with its own invalidation.
- **Design choice:** A cache built into the query engine (CacheFront): cache-aside reads from Redis, invalidation from the MySQL binlog via Flux, a version check so stale writes lose, and Redis sharded separately from the database.
- **Result:** Over 40 million reads a second. P75 latency down 75% and P99.9 down over 67%, about 99.99% consistency, and one use case served by 3,000 Redis cores instead of about 60,000 database cores.

Docstore is Uber's database. It shards MySQL, and the query engine in front of those shards is where reads and writes enter. More than half of the queries are point reads by primary key, with no filter. The cache Uber added, CacheFront, is for that read. It is how the fleet serves on the order of 40 million reads a second without giving every hot key its own database partition.

Teams had been building their own caches. Those caches followed Docstore's shard map, so a hot row was a hot shard and a hot Redis. CacheFront is not on that map. The cache scales on its own, and a hot key is a Redis key, not a database partition. The Docstore client does not change. Caching is opt-in per database, per table, and per request. A cart read that must see the write just committed can skip the cache. A restaurant menu, written rarely and read constantly, should not.

## Read path

The query engine looks in Redis first and streams whatever it finds. The missing rows come from MySQL. Those rows are written back to Redis asynchronously, then streamed to the caller. Entries expire in five minutes by default. A shorter TTL would raise consistency only by missing more often. Most callers want a change to show up sooner than that, which is an invalidation problem, not a TTL problem.

## Invalidation from the binlog

A point write can delete or replace the Redis key on the way through the query engine. A conditional update cannot. "Every restaurant in this region" is not a set of keys the query engine knows until MySQL has applied the write. So invalidation for those rows comes from Flux, the change-data-capture stream that already tails each cluster's binlog. A consumer applies the committed row to Redis, or deletes the key. Uncommitted transactions never appear in the binlog, so they never land in the cache. Consistency moves from "within the TTL" to "within seconds."

The read path and Flux can both write the same key. A slow fill can overwrite a newer invalidation. Redis stores the row with the MySQL timestamp that marks its version. A Lua script, run with `EVAL` so it is one atomic call, writes the new bytes only if their timestamp is newer than what is already there. It takes the same arguments as a multi-set, plus that comparison.

Point writes that need read-your-writes have a separate call: after the write commits, the client asks the query engine to drop those keys. Conditional updates do not have that call. They wait for Flux.

## The key in Redis

A Docstore primary key can be several columns. A partition key is a prefix of it and chooses the MySQL shard. The Redis key is the whole primary key, encoded with enough of the database and table name that two tables can share a Redis cluster and not collide. The value is the encoded row, timestamp included.

## Rows that do not exist, and a region that starts cold

A read for a row that does not exist would miss the cache every time and go to MySQL. CacheFront stores that absence as well, with a flag, and answers it from Redis.

Uber runs in two regions, and a failover sends all traffic to the other one. If that region's cache is empty, the database takes the full load at the worst moment. Plain Redis cross-region replication was rejected, because a second replication path could disagree with the database's own. Instead the stream of Redis writes is tailed and only the keys are sent across. The remote region reads those keys through its own query engine, which fills its cache from its own database, and discards the result. Sending keys and not values keeps each region's cache consistent with its local database and uses less bandwidth.

## Failure

The cache is allowed to be wrong for a short time, and it is allowed to be down. The query engine can read MySQL when Redis does not answer. A sliding-window circuit breaker per Redis node skips a share of requests in proportion to recent errors. Timeouts adapt: they are set near the cache's P99.99 latency, capped by the caller's own deadline. Too low sends requests to the database, and too high hurts the slowest requests. Redis is sharded by partition key, a different scheme from the database's, so losing one Redis cluster spreads the extra load across many database shards instead of one. That is why caching stayed out of the shard map: losing a cache node must not be losing a partition of the database. A comparison path reads both sides and reports how often they disagree, which is the only way the seconds-level claim stays honest. That comparison is how Uber reports the cache as 99.99 percent consistent.

## The numbers

- Across all Docstore instances, more than 40 million reads a second.
- P75 latency fell by 75 percent and P99.9 by more than 67 percent.
- The largest first user serves over 6 million requests a second at a 99 percent hit rate, and kept working through a failover that moved all of its traffic to the other region.
- For that use case, serving from storage would take about 60,000 CPU cores. The cache serves it with about 3,000 Redis cores.

The design is cache-aside for the common point read, binlog invalidation for everything a filter might have touched, and a version check so the two writers cannot put an old row back.

## What to take from it

- Put the cache where every client already goes (the query engine), so invalidation lives in one place instead of every team's code.
- Invalidate from the database's change log. It sees every committed write, including ones you cannot map to keys in advance.
- Two writers to a cache need a version check, or a slow fill can put an old row back.
- Shard the cache differently from the database, so one cache failure does not hammer one database shard.
- Measure consistency continuously (shadow comparisons). Otherwise "eventually consistent" is just a hope.
