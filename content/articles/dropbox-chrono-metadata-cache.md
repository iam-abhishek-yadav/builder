---
title: Meet Chrono, Dropbox's consistent metadata cache
slug: dropbox-chrono-metadata-cache
topic: case-study
summary: Chrono stores the latest write-attempt time for a key, not the value. A cached metadata row is served only when it was read after that attempt. A writer that crashes cannot leave a stale value looking current.
tags: caching
sourceName: Dropbox
sourceUrl: https://dropbox.tech/infrastructure/meet-chrono-our-scalable-consistent-metadata-caching-solution
featured: false
---
## At a glance

- **Problem:** Read traffic on Dropbox metadata was growing past what the storage fleet could serve. A cache was the obvious fix, but every client relied on read-after-write, and the usual cache patterns break it.
- **Design choice:** Chrono stores the latest write-attempt timestamp for a key, not the value. A cached value is served only if it was read after that attempt; otherwise the client reads storage.
- **Result:** Consistent cached reads, plus most misses served by followers instead of leaders. The protocol was checked in TLA+, including startup, which found a bug a steady-state model missed.

Dropbox's metadata store, Panda, is a multi-version key-value database. Read traffic on it was growing toward the point where the storage machines could not keep up. A cache was the obvious answer. The catch was that every client team relied on read-after-write: after a successful write, a read with no other write in between returns that write. Weakening that would have meant auditing every client's code. Every successful write has a commit timestamp, and that timestamp for a given key only goes up. Readers can ask for a snapshot at a timestamp. Followers can serve a snapshot. Leaders are what you hit if you need the latest value and you do not trust a cache.

A cache in front of that is easy to get wrong. Write the database, then write the cache, and a crash between the two leaves the old value looking current. Invalidate first, and a reader can miss, read the old value, and fill the cache after a second reader has already filled the new one. The old value wins.

Chrono does not store the value. It stores, for each key, an upper bound on the timestamp of the latest write anyone has attempted. Memcache stores the value and the timestamp at which that value was read. A cached value is usable only when its read timestamp is at least the attempt timestamp Chrono reports.

## The two calls

Before writing key `K`, the client calls `Attempt(K, attempt_ts)`. The timestamp is a little ahead of the local clock, on the order of five seconds, so the later commit still fits under it. The same number is passed to Panda as the maximum commit timestamp the write is allowed to receive. If Panda would have to commit later than that, the write fails. Clocks can be skewed and the safety argument still holds. Liveness is what needs clocks that are roughly aligned.

`LatestAttemptTimestamp(K)` returns an upper bound that never goes backwards for that key, including across a restart. Chrono keeps a high-water mark in Panda and refuses an attempt beyond it. On startup it reads that mark and will not answer with anything lower. The mark moves forward on a timer.

Chrono does not store a timestamp per key. It hashes the key into a slot and stores one timestamp for the slot. Two keys can share a slot, which makes Chrono say "someone tried to write something in this bucket" more often than is strictly true. That only causes extra cache misses. It bounds memory.

## A read

The client asks Chrono and Memcache at the same time. Memcache returns a value and the timestamp of the read that produced it, or a miss.

If the cached read timestamp is greater than or equal to Chrono's latest attempt, the value is safe to return. If Chrono is ahead of the cache, or the cache missed, the client reads Panda and fills Memcache with the new value and its read timestamp.

A miss can still be a follower read. Ask Panda for a snapshot at a timestamp at least as high as Chrono's answer. That snapshot includes every write that committed before the read, and it does not have to hit the leader. Most keys are not being written right now, so most of those reads land on followers.

## A worked example

A client calls `Attempt(K, 10)`. Panda commits the write at timestamp 9, which is allowed because it is under 10. A later reader calls `GetLatest`, which returns the new value with a read timestamp of 11, and stores `<11, value>` in Memcache. The next reader gets 11 from Memcache and 10 from Chrono. 11 is at least 10, so the cached value is safe to serve.

If a second write now calls `Attempt(K, 15)`, Chrono's answer becomes 15. The cached read timestamp of 11 is behind it, so readers go to storage until someone caches a read from after 15. The read timestamp is not wall-clock time, but it stays close to it, so re-reading an unchanged key gives the same record with a fresher timestamp.

## Why a stale fill cannot stick

A write that commits at `T` was preceded by a successful `Attempt` at some `T_attempt >= T`. After that attempt, `LatestAttemptTimestamp` is at least `T_attempt`. A cached value whose read timestamp is greater than or equal to that number was read after the attempt, so it includes the write. If a newer write existed, its attempt would have pushed Chrono past the cached timestamp, and the cache would have been rejected.

The argument was checked in TLA+, then checked again once startup was part of the model. An earlier protocol looked fine in steady state and was wrong across restart. The model that omitted startup did not catch it. A person did. The model of startup then failed the invariant immediately. Production also runs workloads that compare a cached read with a linearizable read.

## The cost

Read-after-write is what clients will use if you offer it, including where a slightly old value would have been fine. Chrono pays for that guarantee on every key. The expensive bugs after it shipped were ordinary sharded-cache bugs: hot slots, and how to batch Memcache requests so a single logical read is not a fan-out.

## What to take from it

- "Write the database, then the cache" and "invalidate, then write" both have a race. If you need read-after-write, you need something that orders the cache against the write.
- Sometimes the cheapest thing to cache is not the value but a fact about it, here "the newest write anyone has tried."
- Model the startup and restart paths, not only steady state. Many protocols are correct while running and wrong across a restart.
- Strong guarantees get used whether they are needed or not. If you are designing an API, offer the weakest guarantee your clients can live with.
