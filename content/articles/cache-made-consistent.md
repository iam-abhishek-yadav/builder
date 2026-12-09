---
title: Cache made consistent
slug: cache-made-consistent
topic: case-study
summary: A cache fill and an invalidation can pass each other, leaving a stale value after the database has moved on. Meta measures that with a client that only alarms if the mismatch survives, and traces a key only while a write is in flight.
tags: caching
sourceName: Meta
sourceUrl: https://engineering.fb.com/2022/06/08/core-infra/cache-made-consistent/
featured: false
---
## At a glance

- **Problem:** A cache fill and an invalidation can race, leaving a stale value after the database has moved on. At TAO's size (over a quadrillion queries a day), you cannot log every fill to find out.
- **Design choice:** Measure what a client can observe with Polaris, which only alarms if a mismatch survives 1, 5, or 10 minutes. Trace a key only while a write is in flight.
- **Result:** TAO went from six nines to ten nines of writes consistent within five minutes. A bug that used to take weeks to find was found in under 30 minutes.

A cache is not the source of truth. Invalidation is some other component telling the cache that a row changed. Time-to-live expiry is a different problem and not this one. The failure mode is a value that stays wrong after the invalidation has been processed.

Meta runs this at the size of TAO and Memcache. On one measurement, the share of TAO writes that were consistent within five minutes moved from 99.9999 percent to 99.99999999 percent. Fewer than one write in ten billion was still inconsistent after those five minutes.

## The race

A cache asks the database for `x` and is about to store 42. Before that reply lands, a write sets `x` to 43 and the invalidation arrives first. The cache sets 43. Then the fill arrives and sets 42. The database has 43. The cache has 42 until something else touches the key.

A version on the value stops an older fill from beating a newer one, until the newer entry is evicted. The cache then has no memory of version 2, and the late fill of version 1 is stored as if it were new. Dynamic caches mutate on the read path (the fill) and on the write path (the invalidation). That combination is the bug farm. Logging every fill is not available as a debugging tool: TAO serves more than a quadrillion queries a day. At a 99 percent hit rate that is still more than 10 trillion fills. A log of all of them would be a larger write workload than the cache was built to avoid.

The same inconsistency is user-visible. A messaging system stored, in TAO, which region holds a person's mailbox. After a move from region 2 to region 1, one replica still said region 2. Two senders then wrote the same inbox into two regions, and neither region had the full thread.

## Measuring it without false alarms

Polaris is a separate service that pretends to be a client. It does not know the cache's internals. It subscribes to invalidations. When it sees "`x` = 4 at version 4," it reads every replica. A replica that still says version 3 is a sample. Polaris requeues it and only counts it if it is still wrong at one minute, five minutes, or ten minutes. Most races clear. A permanent stale value does not.

A missing key is ambiguous. It might be the bug, or a later delete that Polaris has not heard about yet. Reading the database to decide is expensive, so Polaris does that only once a sample has already survived a timescale. A flag on the query tells Polaris whether that cache host has already applied the invalidation, which separates "the invalidation has not arrived" from "the invalidation was applied and the value is still wrong."

The number quoted above is the five-minute timescale. Polaris can be scaled on its own if the bar moves from ten nines to more. The metric is written as "N nines of cache writes are consistent within M minutes," so more nines can come from more Polaris throughput or from a longer window, and the claim says which.

The alternatives were all worse at this size. Reading the database on every check to be sure would turn a monitoring tool into load on the database it protects. Version numbers alone fail once the newer entry is evicted. Relying on time-to-live expiry would only bound how long a wrong value lives, not tell you that it happened.

## Trace only the window that can go wrong

After a write, there is a short interval in which the invalidation and an in-flight fill can both update the key. Then the key is quiet. Fills of a quiet key are uninteresting. A tracing library logs mutations inside that window, including evictions. The absence of an invalidation in the log is itself a finding: the event never arrived. An index of recently changed keys decides whether the next operation is worth a log line. The log includes the code path.

## A bug that lived in the error handler

One system versions each value. The cache showed metadata 0 at version 4. The database showed metadata 1 at version 4. Same version, different body, and it stuck.

A rare transaction updates a metadata table and a version table together. The cache filled the old metadata, the transaction committed, and a second fill picked up the new version number while still holding the old metadata. That interleaving is not yet the bug. The invalidation is supposed to repair it.

The invalidation hit a transient error. The handler dropped the cache item only if its version was older than the invalidation's version. The item already had the latest version, so the drop did nothing, and the stale metadata stayed. Database replication and a cross-region hop were also in the real sequence. It takes every one of those steps, in that order.

Polaris paged on the anomaly. The trace had the timeline. On-call found the handler in under 30 minutes. Without the trace, the same class of bug had taken weeks.

Meta's stated next steps are measuring consistency at read time and a higher-level consistency API, which they compare to C++'s `std::memory_order`, but for distributed systems. The method is the part worth copying. Measure what a client can observe, at more than one delay, and record the key only while a write is in flight. The rest of the cache's traffic is a static map.

## What to take from it

- Define consistency as a number you can measure: "N nines of writes are consistent within M minutes." A target without a measurement is a hope.
- Check at more than one delay. Most mismatches are races that fix themselves, and alarming on them teaches people to ignore the alarm.
- Trace only the window where things can go wrong (just after a write), not the whole firehose.
- Read the error handlers. The bug here was not in the happy path; it was in what happened when an invalidation failed.
