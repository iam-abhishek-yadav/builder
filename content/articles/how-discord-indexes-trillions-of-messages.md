---
title: How Discord Indexes Trillions of Messages
slug: how-discord-indexes-trillions-of-messages
topic: case-study
summary: Discord search fanned one bulk index across many Elasticsearch nodes, so one dead node failed the batch. Smaller clusters, a durable queue, and one destination per batch cut median query latency from about 500 ms to under 100 ms.
tags: chat, search
sourceName: Discord
sourceUrl: https://discord.com/blog/how-discord-indexes-trillions-of-messages
featured: false
---
## At a glance

- **Problem:** Discord's search clusters had grown past 200 nodes. A single dead node failed about 40% of indexing batches, a Redis queue dropped messages under backlog, and the biggest servers hit Lucene's 2-billion-document limit.
- **Design choice:** Many small Elasticsearch clusters per cell, run on Kubernetes, a queue that does not drop (Google Cloud Pub/Sub), batches that each go to one destination, DMs re-indexed by user, and multi-shard indexes only for the giant servers.
- **Result:** Double the indexing throughput. Median query latency went from about 500 ms to under 100 ms, and p99 from about 1 s to under 500 ms, across about 40 clusters that upgrade without downtime.

Discord search started as Elasticsearch. Messages were sharded by server, or by the direct-message channel, so a query for one place hit one place. Not everyone searches, so messages were indexed lazily: a Redis queue, workers pulling chunks, and Elasticsearch bulk indexing.

It held for billions of messages. At larger volume the same choices became the outages.

## What broke

The Redis queue dropped messages once it was backed up and its CPU was saturated. The usual reason for the backup was an Elasticsearch node dying.

Bulk indexing made that worse. A worker pulled a batch of about 50 messages that belonged to different indexes and therefore different nodes. One bulk request could touch 50 nodes. If any one write failed, the whole batch failed and every message in it was queued again. On a 100-node cluster, one dead node sits in about 40 percent of those batches. A single failure looked like a 40 percent indexing failure.

Adding nodes made the fan-out wider and the cluster state heavier. Master nodes ran out of memory. Indexing stalled, the queue grew, queries timed out. Clusters passed 200 nodes and terabytes, and there was no safe way to restart them. Draining a node first would have taken too long. They stayed on old operating systems and old Elasticsearch. Patching a logging-library bug meant taking search offline and restarting every node.

A Lucene index, which is what sits under an Elasticsearch index, stops accepting documents at about 2 billion. A few very large servers hit that. The short-term fix was to find servers that existed to spam and delete them. Legitimate communities were going to cross the same line.

## Smaller clusters, and a queue that keeps the message

Search moved onto Kubernetes, with the Elastic operator (ECK) defining the topology. Discord had not run stateful services on Kubernetes before. The operator was the reason to start. Operating-system upgrades and rolling restarts became something the operator could do without a maintenance window.

The cluster itself was split. One logical cell holds several small Elasticsearch clusters, instead of one cluster of 200-plus nodes. Cluster state does not get cheaper as nodes and indexes are added, so the master of a huge cluster was a standing incident. Each index is kept near the size they wanted: on the order of 200 million messages and 50 GB.

Inside a cluster the roles are separate. Three master-eligible nodes, one per zone, only coordinate. Ingest nodes are stateless and scale with the spike. Data nodes get the heap. A primary shard and its replica sit in different zones.

The queue moved from Redis to Google Cloud Pub/Sub, which does not drop a backed-up message. Discord later used Pub/Sub for other jobs, such as task scheduling, for the same reason. Indexing can fall behind. It does not lose the message.

Workers also stopped mixing destinations. A router, written in Rust, reads the queue, and the key is the cluster and index the message belongs to. The first time a key appears, the router starts a task for it (a tokio task with its own channel). Later messages for that key go to the same task, which bulk-indexes one destination. A dead node fails the batches for that node, not a random half of the fleet.

## Two ways of sharding, plus an escape for a huge server

A search across all of your direct messages cannot fan out to every DM channel you have ever had. Those messages are now indexed a second time, sharded by user id, in their own cell. Each DM is stored for both participants. Guild messages stay sharded by guild. The cross-DM search on mobile reads the user cell. Guild search reads the guild cell.

Most indexes have a single primary shard. A query talks to one node, which is faster until the index is too big to be one index. Servers heading for the 2 billion document cap are moved to a dedicated cell, onto an index with more primary shards, about twice as many as before. The extra coordination is worth it only at that size. Everyone else stays on one shard, and their queries are no longer sharing a node with the outlier.

The move of one of those servers:

1. New messages are written to the old index and the new one.
2. History is copied onto the new index. Queries still read the old one.
3. Queries switch. New writes to the old index stop.
4. The old copies are deleted.

## The result

Indexing throughput is about double the old system. Median query latency went from about 500 ms to under 100 ms, and the p99 from about 1 second to under 500 ms. The deployment is about 40 Elasticsearch clusters and thousands of indexes. Upgrades and restarts no longer take search down.

## What to take from it

- Batches that fan out to many nodes turn one failure into many. Group work by destination before you batch it.
- A queue that drops messages under load is a cache, not a queue. Pick one that keeps the backlog.
- Many small clusters beat one huge one once restarts and cluster state start to hurt.
- Shard by how people search. A cross-DM search needed a copy sharded by user, even though that stores each DM twice.
- Give the outliers their own path (here, multi-shard indexes) so everyone else keeps the simple, fast one.
