---
title: Inside the Magic Pocket
slug: inside-the-magic-pocket
topic: case-study
summary: Dropbox stores file bytes as immutable encrypted blocks of at most 4 MB, packed into 1 GB buckets. A block is named by its hash, indexed in sharded MySQL, and kept in at least two regions. One master per cell rebuilds a dead disk.
tags: storage
sourceName: Dropbox
sourceUrl: https://dropbox.tech/infrastructure/inside-the-magic-pocket
featured: false
---
## At a glance

- **Problem:** Store multiple exabytes of file blocks with effectively no chance of loss, on spinning disks, while the data grew from tens of petabytes to exabytes in about six months.
- **Design choice:** Immutable 4 MB blocks named by hash, packed into 1 GB buckets, stored in at least two US regions. Two MySQL indexes map hash to location, and one master per ~50 PB cell handles repair, off the read path.
- **Result:** A store built mostly by fewer than six people that keeps serving reads when its master is down and rebuilds a dead disk from hundreds of others in parallel.

Dropbox stores two different things: the bytes of a file, and the metadata about files and users. Magic Pocket is the byte store. A file is split into blocks, the blocks are replicated, and they live in more than one region. The system grew from tens of petabytes in prototype to multiple exabytes in about six months.

## What a block is

A block is an opaque, compressed, encrypted chunk of at most 4 MB. Once written, it does not change. Edits to a file are recorded in a separate log, File Journal, so the storage layer never has to mutate a block.

The name of a block is a SHA-256 of its contents. Four megabytes is too small a unit to move when a disk dies, so blocks uploaded around the same time are packed into a bucket of about 1 GB. They have nothing else in common. A volume is one or more buckets, placed on a set of disks, either fully replicated or erasure-coded. New uploads are replicated in full and cached. Older buckets are erasure-coded to spend less disk.

The drives are spinning disks. SSDs are kept for databases and caches. Most bytes are read in the hour after upload, then almost never, but a read of an old block still has to be fast.

Durability is the constraint that does not bend. Blocks are erasure-coded and stored in more than one region. The failure they size for is a region, not a disk.

## Two indexes, both MySQL

A frontend accepts the read or the write. It asks a block index which bucket holds that hash. The index is a sharded MySQL cluster behind an RPC service: hash to cell, bucket, and checksum, plus enough extra columns to delete and to replicate across zones. A dedicated key-value store was the original plan. MySQL was enough, and Dropbox already knew how to run it.

Inside a zone, a second, much smaller MySQL database maps a bucket to a volume and the volume to the disks that hold it. That table fits in memory. A volume is either open or closed. Open volumes accept new blocks and nothing else. Closed volumes are immutable and can be moved. A generation number on the volume stops a disk that comes back from the dead from looking like the current copy.

Zones are clusters in the western, central, and eastern United States. Every block is stored in at least two zones, and replicated again inside each zone. A bad config or a full router in one zone does not have a path into the others. Cross-zone copy is asynchronous and aims to land the block in the other zone within a second of the local write. The local copies are what cover that second.

## A cell, and a master that is not on the read path

Space is added by bringing up a cell, a logical cluster of about 50 PB raw, striped across racks. The disks themselves, the object storage nodes, store blocks and do not know the topology. One machine holds on the order of a petabyte. A rack holds on the order of 8 PB.

Each cell has one master. It is not in the request path. Reads continue if it is down. Writes continue until the cell runs out of open buckets, and other cells can take those writes. The master's job is to notice a dead disk and rebuild, to open new buckets, to garbage-collect, and to merge buckets that deletion has made too small. One master is a limit: around 100 PB the process itself becomes the bottleneck, which is a reason to keep cells smaller than that. The volume-move workers run on the same machines as the disks, so the heavy copy uses network that is already there.

They avoided quorum and a distributed hash table. A central master plus MySQL had fewer unknown failure modes, and most of Magic Pocket was built by fewer than six people. A quorum write would have cut retries and tail latency, at the cost of more complexity. The design is from 2016.

## Put, get, and repair

The frontend already knows which volumes are open and how full each cell is. On a put it checks the block index for a duplicate, picks a volume that spreads load and stays inside a network cluster, looks up the disks, and tells each disk to store the block and fsync it. Then it inserts the index row. A disk error retries on another volume. An index error sends the write to the other zone. The master later deletes the partial copies.

A get is the same lookups in reverse, then a read from one disk. On a replicated volume every disk has the whole block. On an erasure-coded volume the encoding is arranged so a normal read is still one disk. Reconstruction, reading the other fragments, happens only when that disk is down, and a volume worker helps.

Repair waits 15 minutes after a disk looks dead, long enough for a reboot, short enough that the remaining copies are not a long risk. Volumes are spread so one disk's data can be rebuilt from hundreds of other disks at once. The master closes those volumes first, so they will not take a write during the copy. It writes a plan that spreads the read and the write. Workers copy. The commit is an incremented generation on the new disks and an update to the MySQL map. If the master dies before that commit, the volume stays where it was and the next master repairs it again. A disk that returns with an old generation is ignored. A background reconcile process checks disk state against the map and rolls back repairs that failed. One real incident tested this: a database frontend froze for an hour, and during that hour the master restarted and issued a different set of repairs.

Open versus closed is what keeps live writes off the repair path. The protocols stay simple because a volume is never both.

## What to take from it

- Make the storage layer immutable and record changes somewhere else. Immutable data is far easier to replicate, cache, and repair.
- Boring tools can be the right index. A sharded MySQL cluster beat building a custom distributed hash table.
- Keep the coordinator off the data path, so it can fail without stopping reads.
- Use a single commit point (here, a generation number) for multi-step operations like repair, so a crash halfway leaves the old state intact.
