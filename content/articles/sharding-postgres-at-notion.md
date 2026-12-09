---
title: Herding elephants: sharding Postgres at Notion
slug: sharding-postgres-at-notion
topic: case-study
summary: Notion sharded its block tree by workspace id: 480 logical schemas across 32 Postgres databases. An audit log copied writes, a three-day backfill filled history, and the cutover took the site down for about five minutes.
tags: databases, sharding
sourceName: Notion
sourceUrl: https://www.notion.com/blog/sharding-postgres-at-notion
featured: false
---
## At a glance

- **Problem:** One Postgres database held every Notion block. Vacuum was stalling, and transaction-id wraparound would eventually make Postgres refuse writes.
- **Design choice:** Application-level sharding by workspace id: 480 logical shards (Postgres schemas) on 32 databases, migrated with an audit log, a three-day backfill, sampled verification, and dark reads.
- **Result:** The cutover cost about five minutes of scheduled downtime, and the database was no longer one vacuum away from an outage.

Notion's data is a tree of blocks. One Postgres database held that tree for about five years and four orders of magnitude of growth. By mid-2020, on-call was waking up to CPU spikes, and a migration that only touched the catalog was no longer a safe thing to run. Vacuum stopped finishing, so dead tuples were not reclaimed. The worse prospect was transaction-id wraparound: Postgres will refuse writes rather than reuse an id and overwrite a live row. That is an outage of the product, not a slow query.

A bigger instance was not a plan. Vacuum and query time were already degrading before the machine was full. Packaged sharding (Citus, Vitess) would have hidden the routing. Notion wanted to choose which rows share a machine. Moving to a different database, or to Postgres on machines they would have to replicate and back up themselves, was rejected. DynamoDB was judged too risky for this workload. Self-managed machines with fast local disks were rejected for the cost of running backups and replication themselves.

## What is sharded, and by which key

The block table is the one that had to split. A block points at a workspace, a discussion, a comment, and so on. If the block moves to another machine and the comment stays behind, a delete of the block can commit while the comment update does not. Transactions stop at the machine boundary. So every table you can reach from a block by a foreign key is sharded with it.

The partition key is the workspace id, a UUID assigned when the workspace is created. A block belongs to one workspace. People almost always read inside one workspace, so a request is one shard, not a join across the fleet. A single large company produces more load than many personal workspaces. The key does not fix that skew. It does keep one workspace's tree on one shard, which is the property the queries need.

## 480 schemas, 32 databases

They needed at least 60,000 IOPS for the traffic they already had, and a cap of about 500 GB on a table and 10 TB on a physical database so replication stayed tractable.

The layout is 32 physical databases, 15 schemas on each, 480 logical shards. Each schema holds one copy of each sharded table: `schema001.block`, not one partitioned table with 15 children. A native partition would have been a second router. The application maps workspace id to a database and a schema in one step.

480 is not a power of two. It is divisible by 32, 40, 48, and many other host counts, so the fleet can grow by a few machines and still spread shards evenly. A power-of-two shard count would have meant doubling the hosts to keep the split even.

## How the bytes moved

Writes to both sides at once, from the application, were rejected. One of the two writes failing is a split that is hard to see. Logical replication could not keep up with the block table during the initial snapshot, and it is a poor place to reshape a row.

They wrote an audit log of changes to the tables being moved. A catch-up process reads that log and applies it to the shards, filling in the workspace id on the way, because the old database did not have that column populated and backfilling it in place would have added load they could not afford. A reverse log was ready in case they had to copy from the shards back onto the monolith. It was not needed.

The backfill of existing rows ran on a large instance, on the order of 96 CPUs, for about three days. It skips a row whose version on the shard is already newer, so the catch-up and the backfill can run in either order and still meet.

A checker walked ranges of the UUID space, sampling rather than scanning every row, and compared monolith to shard. Another person wrote that checker. Dark reads fetched from both and discarded the shard's answer, logging any difference. They added latency. They also meant the cutover was not the first time the shard had served a real query.

## The five minutes

Double-write catch-up was the reason for downtime. Once the site was off, the script had to finish applying the last writes before reads could move. A faster script might have made the pause short enough to swap at the load balancer with no announcement. It was not that fast. The site was down for about five minutes. The goal had been a catch-up of under 30 seconds. They estimate another week of work on the script might have reached it. Reads then went to the shards.

Two things they would do differently. Shard before vacuum is already failing, so the copy has more than one tool available. And fold the partition key into the primary key while the table is being rewritten anyway, instead of threading a separate workspace id through every call.

The product got faster. The database was no longer one machine's vacuum away from refusing writes.

## What to take from it

- Shard everything that must change in one transaction together. Transactions stop at the machine boundary.
- Pick a logical shard count with many divisors (480, not 512), so you can add a few machines at a time.
- Verify before you cut over: sampled comparisons plus dark reads mean the new system has served real queries before it matters.
- Shard before you are in trouble. The longer you wait, the fewer migration tools the overloaded database can afford.
