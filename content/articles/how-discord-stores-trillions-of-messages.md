---
title: How Discord Stores Trillions of Messages
slug: how-discord-stores-trillions-of-messages
topic: case-study
summary: Discord partitions messages by channel and a time bucket. Hot partitions and garbage-collection pauses led to a Rust service in front of the database and a move from 177 Cassandra nodes to 72 ScyllaDB nodes.
tags: chat, databases, storage
sourceName: Discord
sourceUrl: https://discord.com/blog/how-discord-stores-trillions-of-messages
featured: false
---
## At a glance

- **Problem:** 177 Cassandra nodes holding trillions of messages, with hot partitions, compaction backlogs, and garbage-collection pauses that kept on-call busy and latency unpredictable.
- **Design choice:** Put Rust data services in front of the database that coalesce identical reads and route each channel to one instance, then migrate to ScyllaDB with a custom migrator fast enough to switch everything at once.
- **Result:** 72 ScyllaDB nodes instead of 177. History reads went from 40–125 ms p99 to 15 ms, and inserts to a steady 5 ms p99.

Discord keeps every message in a wide-column store, partitioned by the channel it was sent in and by a time bucket. In 2017 that cluster was 12 Cassandra nodes and billions of messages. By early 2022 it was 177 nodes and trillions of messages, and the on-call rotation was spent keeping it up rather than making it faster.

## The row

Every id Discord uses is a Snowflake, so ids sort in time order. A message is stored with its channel, a bucket, and the message id. The partition key is the channel together with the bucket. The message id is the clustering column, newest first. One partition is every message for one channel in one time window, copied to three replicas.

A bucket is a fixed time window. Without it, a channel's whole history would be one partition. A small server and a server with hundreds of thousands of people would still share that design, and the busy one would be enormous.

```mermaid
flowchart LR
  API[API] --> DS[Data service]
  DS --> DB[(ScyllaDB)]
  API -. bin of channel id .-> DS
```

## Why a read is the expensive call

A write is appended to a commit log and to an in-memory table, then flushed to disk later. A read has to look in that memory table and in however many on-disk files still hold pieces of the partition. Concurrent reads, which are what happen when people open a server, pile onto one partition. Discord calls that a hot partition.

Quorum makes it worse. A read or a write waits for a majority of the replicas. When one node falls behind on the hot partition, every query that needs that node slows down, including queries for other channels that happen to live there.

Compaction, the job that merges those on-disk files so reads stay cheap, fell behind. The workaround was to pull a node out of rotation, let it compact without traffic, bring it back so it could catch up on the hints other nodes had saved for it, and repeat. Garbage collection on the JVM did the same kind of damage: a pause showed up as a latency spike, and a long enough pause meant rebooting the node and watching it rejoin.

## A database without a garbage collector

Discord already ran several other Cassandra clusters and had been moving them to ScyllaDB, a Cassandra-compatible database written in C++. ScyllaDB has no garbage collector. It pins a shard of the data to a core, so one hot partition is less able to stall unrelated work on the same machine. Repairs are faster.

By 2020 every cluster except messages had moved. Messages was last because it was the big one: trillions of rows, nearly 200 nodes. They also wanted more production time on ScyllaDB before trusting it with that data.

One gap showed up in testing. Reading history in the opposite of the table's sort order was too slow. Discord scans that way when it walks messages in ascending order. The ScyllaDB team made reverse scans fast enough, and that was the last database reason to wait.

A faster database does not delete a hot key. They also put a service in front of the database. The services deliberately contain no product logic. Each one is roughly one gRPC endpoint per database query.

## One query per channel, not one query per reader

The API used to talk to the database itself. The new data services sit between them, written in Rust. The useful behavior is coalescing.

If many clients ask for the same row at the same time, the service queries the database once. The first request starts a worker. Later requests subscribe to that worker and all receive the same row. An announcement that notifies everyone in a large server used to become a burst of identical reads. It becomes one read.

Coalescing only works if those requests land on the same instance. The router hashes on channel id, so every read and write for a channel goes to one data-service process. That bought time. Hot partitions on Cassandra got rarer. They did not go away.

## Copying trillions of rows without a cutover clock

The requirement was no downtime, and the copy had to finish while Cassandra was still being firefought.

New data was dual-written to Cassandra and to a fresh ScyllaDB cluster. The cluster uses local SSDs for speed, mirrored with RAID onto a persistent disk so a machine can lose the local drive and keep the bytes. The first migration tool, ScyllaDB's Spark migrator, estimated three months. That was too long to keep the dual-write complexity.

They extended the Rust data-service library instead. It reads token ranges, checkpoints them in SQLite, and writes them into ScyllaDB. The new estimate was nine days. At that speed the time-based cutover was unnecessary: copy everything, then flip once.

The job peaked around 3.2 million messages a second. It stalled at 99.9999 percent because the last token ranges were full of tombstones Cassandra had never compacted. Compacting that range let the copy finish in seconds.

A fraction of production reads were sent to both databases and compared. The new cluster held the traffic. Cassandra's latency was getting worse. In May 2022 they made ScyllaDB the primary.

## After the flip

The cluster went from 177 Cassandra nodes to 72 ScyllaDB nodes. Disk per node went from about 4 TB to 9 TB. Fetching history moved from a p99 of 40–125 ms to about 15 ms. Inserts moved from a p99 that swung between 5 and 70 ms to a steady 5 ms.

A World Cup final showed up as spikes in the send graph, one spike per goal. The database absorbed them. The product can now do things that were unsafe when a single channel could tip the cluster over.

## What to take from it

- Partition keys need a time bucket when one entity (a channel) can grow forever.
- Coalesce identical concurrent reads. A burst of the same request should become one database query.
- Route all traffic for a hot key to one place so coalescing actually works.
- If the migration tool is fast enough, skip the complicated phased cutover. Dual-write, copy everything, compare a sample of reads, then flip once.
