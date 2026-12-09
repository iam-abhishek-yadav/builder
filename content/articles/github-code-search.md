---
title: The technology behind GitHub's new code search
slug: github-code-search
topic: case-study
summary: GitHub's code search is a Rust engine that shards by Git blob id, so identical files are indexed once. A query intersects trigram lists lazily, and a repository stays on one commit until that commit is fully indexed.
tags: search
sourceName: GitHub
sourceUrl: https://blog.github.com/engineering/architecture-optimization/the-technology-behind-githubs-new-code-search/
featured: false
---
## At a glance

- **Problem:** Search 115 TB of constantly changing code with substring and regex queries, permission-checked, in well under a second. Elasticsearch had taken months to index 8 million repositories.
- **Design choice:** A custom Rust engine (Blackbird) with an n-gram inverted index, sharded by Git blob hash so duplicate files are indexed once, and fed by Kafka so each repository is seen at a single commit.
- **Result:** 115 TB of code became a 25 TB index, including a compressed copy of the content. Ingest runs at about 120,000 documents a second, and each shard answers at about 100 ms p99.

GitHub code search is a search engine written in Rust for this corpus, called Blackbird. General text search had already been tried. Elasticsearch, pointed at the code GitHub hosted when that was about 8 million repositories, took months to index. The host is now over 200 million repositories, and the code changes constantly. The beta index covered about 45 million repositories, 115 TB of code, and 15.5 billion documents. Off-the-shelf code search does not run at that size, and the query GitHub wants is a substring or a regular expression scoped to a language, an org, or a repo, with permissions applied.

## Why not just grep

The brute-force option was measured first. `ripgrep` searched a 13 GB file in about 2.8 seconds on 8 cores, roughly 0.6 GB a second per core. At that rate, 115 TB spread over 32 machines with 64 cores each takes about 96 seconds per query. The whole cluster would be busy with one query at a time: about 0.01 queries a second. Fast per byte is not the same as able to serve many people at once.

## An index of character triples

A query is fast only if the answers were listed in advance. An inverted index maps a key to a sorted list of document ids, a posting list. For source code the key is an n-gram, a run of n characters. With n = 3, the word `limits` is the grams `lim`, `imi`, `mit`, `its`. Finding `limits` is the intersection of those four lists.

The lists are larger than memory. Each list is an iterator that yields document ids in order. Intersection and union pull only as far as the page of results they need. Document ids are assigned so that a higher-ranked document has a lower id and comes out of the iterator first. Compaction rewrites the lists into that order.

There are grams for the content, for symbols, and for paths, plus smaller indexes for language, owner, and repository.

Plain trigrams are not quite enough. A common gram such as `for` appears in almost every file, so its list is huge and narrows nothing. Bigrams are worse, and quadgrams take too much space. Blackbird uses "sparse grams" instead: every bigram gets a weight, and a gram is any run of characters whose inner weights are lower than the weights at its edges. The grams are variable length and rarer, so their lists are shorter. The query is broken up with the same rule, keeping only the grams it needs to cover the pattern.

An index of grams still has false positives: a file can contain every gram of `limits` without the grams being next to each other. Every candidate is checked against the real content before it is scored, and that wasted work is the price of a small index.

## Shard by the blob, not by the repository

Git already names a file's bytes with a hash. Identical contents are one blob no matter how many repositories contain them. Blackbird shards on that id. A popular file does not create a hot shard, and the text is stored once. What is large is the metadata: every path, branch, and repository where the blob appears. That metadata is a tree, and a repository is crawled as a diff against a parent in the tree, so a fork does not recrawl blobs it shares.

The order of the first crawl is chosen to make those diffs small. Repositories are arranged by similarity, and ingest follows a traversal that diffs each repo against a near neighbor. Crawlers fetch the unique blobs, extract symbols, and publish documents to Kafka. Each shard consumes one partition, at its own pace. Pushes arrive as events. A repository-scoped query does not see a commit until that commit has been fully indexed, and two queries in flight can be looking at two different commits, each of them whole.

## A query touches every shard

Between the site and the shards, a service parses the query, rewrites language names to ids, and adds the permission clause: public repositories, plus the private ones this user can see. Quotas and some of that access data sit in Redis.

The rewritten query is sent to every shard. A regex becomes a set of gram lookups. `arguments?` in Ruby, inside the Rails organization, is the owner, the language id, the grams of the pattern, and the permission clause, intersected. Each shard returns its best hits. The coordinator merges them.

The scatter to every shard is the cost of sharding by content hash. A query for one repository is still everywhere, because that repository's blobs are spread out. The win is that the bytes of a blob are indexed once, and a single busy repository cannot pin one machine.

## What you can ask

Substring and regex are gram intersections. Language, owner, and path are their own postings. Ranking is the order the iterators already produce, so a page of results does not require reading a posting list to the end. Deletes and the next push show up when the shard compacts. During the first load, compaction waited until the end. After that it runs often enough to fold in deletions.

## The numbers

- **Ingest:** about 120,000 documents a second, so the 15.5 billion documents take about 36 hours. A full re-index takes about 18 hours, because delta indexing cuts the documents to crawl by more than half.
- **Size:** 115 TB of code is about 28 TB of unique content after deduplication. The index, including the n-grams and a compressed copy of that content, is about 25 TB.
- **Query:** about 100 ms at the 99th percentile on each shard. A 64-core host tops out around 640 queries a second.
- **Ingest order:** an exact similarity tree over millions of repositories and trillions of possible edges was too expensive. An approximation gives about 90 percent of the compression benefit.

Permissions are checked twice, once as a clause rewritten into the query and again when results are merged. Syntax highlighting and pagination happen on GitHub.com, outside these numbers.

## What to take from it

- Do the napkin math for the brute-force option first. "Just grep it" was fast per query and still impossible, because one query would occupy the whole cluster.
- Pick a shard key that makes duplication disappear. Content hashes are a natural key wherever the same bytes appear many times.
- Indexes can give false positives as long as you check the candidates. Here the grams narrow the search and the real content confirms the match.
- Put ranking into the data layout (lower id = better document) so a query can stop reading early.
