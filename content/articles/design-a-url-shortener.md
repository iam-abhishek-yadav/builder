---
title: Design a URL shortener
slug: design-a-url-shortener
topic: system-design
summary: A short link is a code stored next to a long URL. This is the design: how the code is minted, how a click finds the page, and how the read path stays fast.
tags: redirects, caching, databases, id-generation
featured: true
---
A URL shortener stores a long address under a short code. `https://short.ly/a8Kd2q` is only a lookup. Whoever opens it is sent to the page that was saved with that code.

Two paths share one table. They barely share a workload.

```mermaid
flowchart TD
  person[A person] --> create[Creates a short link]
  person --> open[Opens a short link]
  create --> saved["Code and long URL are stored"]
  open --> page[Browser lands on the long URL]
```

A link is written once and read hundreds or thousands of times. The create path can be careful. The open path has to be short.

Step through both paths below, or skip it and read on. Every box and rule in it is explained in the sections that follow.

```interactive
url-shortener
```

## Where the pieces sit

The browser talks only to the app. Redis answers the opens that have been seen before, and it hands out the next id. Postgres is the record of every link. Empty Redis can be rebuilt from Postgres. Empty Postgres means the links are gone.

```mermaid
flowchart LR
  browser[Browser] --> app[App]
  app --> redis[(Redis)]
  app --> pg[(Postgres)]
```

## How much traffic

Use one day and divide by 86,400. That is the estimate.

```mermaid
flowchart TD
  day[One day] --> writes["100,000 new links"]
  day --> reads["20 million opens"]
  writes --> w["About 1 write a second"]
  reads --> r["About 230 reads a second"]
```

A busy stretch is often about ten times the average: roughly 12 writes a second and 2,300 reads a second. One Postgres, a cache in front of the reads, and more than one app server is the right size. Add servers so a deploy does not take the site down. Shard only when the table no longer fits on one machine.

A row is about 500 bytes: the code, the long URL, and a few timestamps. A billion rows, many years of this write rate, is about 500 GB. A modern disk holds that.

## The two calls

Create:

```http
POST /v1/links
{ "url": "https://example.com/a/very/long/path?x=1", "alias": "my-talk" }

201 Created
{ "short_url": "https://short.ly/my-talk" }
```

This creates a row, so it is a `POST`. Keep the URL only when it is `http` or `https`. If `alias` is already taken, answer 409. Replacing a code would change a link someone has already shared.

Open:

```http
GET /a8Kd2q

302 Found
Location: https://example.com/a/very/long/path?x=1
```

There is no JSON body. The browser reads `Location` and goes there.

Use 302. A 301 is cached by the browser, so the next click skips us.

```mermaid
flowchart TD
  first[First open reaches us] --> again[The same link is opened again]
  again --> status{Status we sent}
  status -->|302| ask[Browser asks us again]
  status -->|301| skip[Browser goes straight to the long URL]
```

We want the second click to come back. That is how expiry, a changed target, and a click log stay possible. An unknown code is 404. An expired code is 410 Gone.

## The row

| Column | Role |
| --- | --- |
| `code` | Primary key. The only lookup on the open path. |
| `long_url` | Where the browser should go. |
| `created_at` | When the row was written. |
| `expires_at` | Empty means the link does not expire. |
| `creator_id` | Empty until accounts exist. |

A primary key is unique, and finding it is an index lookup rather than a scan of the table. The same long URL can have many codes. Two people want two names, two expiry times, and two click counts. One new row per short link.

## Creating a link

Each box finishes before the next one starts.

```mermaid
flowchart TD
  a[Long URL arrives] --> b[Keep it only if it is http or https]
  b --> c[Take the next number]
  c --> d[Turn the number into a short code]
  d --> e[Save code and URL in Postgres]
  e --> f[Copy the pair into Redis]
  f --> g[Return the short link]
```

The Postgres insert is the uniqueness check that counts. If that code is already there, take another number and try again. Stop after a few tries and return 503.

The Redis write happens before the response. The person who just received the link will open it immediately, and that open should not wait on a database replica.

## The short code

A counter is an integer that only goes up. If the step is atomic, two requests cannot get the same integer. Encode it so it fits in a URL.

```mermaid
flowchart LR
  n["Next number, say 125000"] --> enc[Write it in base62]
  enc --> out["Short code: ww8"]
```

Base62 is `0-9`, `a-z`, and `A-Z`. Base64 also uses `+` and `/`, and `/` already separates path segments.

Five characters hold about 916 million codes. Six hold about 57 billion. Seven hold about 3.5 trillion. A billion links fit in six characters. Length is not the scarce thing. A repeated code is.

Redis `INCR` issues the next number in one command. A dozen writes a second is a small load for it.

### Several servers

Every create server must share one counter. Separate counters would issue the same codes.

```mermaid
flowchart LR
  redis[(One Redis counter)] --> a["Server A holds 1 to 1000"]
  redis --> b["Server B holds 1001 to 2000"]
  a --> rows[New rows]
  b --> rows
```

`INCRBY 1000` gives a server a block. It spends that block from memory, then asks for another. A crash throws away unused numbers in the block. Gaps are harmless. Overlap is not, and this split does not overlap.

Consecutive codes can be guessed. Someone who sees `a8Kd2q` can try the neighbours. Mix the number with a secret before encoding it, a multiply by an odd constant inside the six-character range, so the public code does not reveal the next one. Leave the unique constraint on `code` in place in case a number is ever repeated.

Each region can own a range of its own, and keep minting links while another region is unreachable. The code space is large enough that the split is cheap.

If Redis dies before the latest number is copied, the loss is a block nobody has used. Saved links are in Postgres. On recovery, set the counter higher than any stored code.

### Hashing the URL instead

Hash the long URL and keep the first characters as the code. The same URL always produces the same code. Two different URLs can produce it too.

```mermaid
flowchart TD
  one[First URL] --> same[Same six characters]
  two[Second URL] --> same
  same --> reject[Postgres rejects the second insert]
  reject --> retry[Hash again with a salt]
```

At a billion links in a space of 57 billion, some collision is expected. The retry works. Every create then depends on the database to notice the clash. The counter prevents the clash before the insert. Use the hash only when the product is "this URL always shortens to the same code."

### A name the user chose

`my-talk` is still a code, and it uses the same unique rule. A taken name is a 409.

Generated codes and chosen names share a column, so a future generated code could spell a name someone already claimed. Split them with a rule that needs no lookup.

```mermaid
flowchart TD
  who{Who chose the code?}
  who -->|The service| gen["Exactly 6 characters: a8Kd2q"]
  who -->|The user| alias["Must contain a hyphen: my-talk"]
```

## Opening a link

Most opens take the left branch and never touch Postgres.

```mermaid
flowchart TD
  click["Open /a8Kd2q"] --> redis{In Redis?}
  redis -->|Yes| expired{Past expiry?}
  redis -->|No| pg[(Lookup by code)]
  pg -->|Found| fill[Copy into Redis] --> expired
  pg -->|Missing| missing[404]
  expired -->|No| go["302 to the long URL"]
  expired -->|Yes| gone[410 Gone]
```

Redis is first because it is memory. Postgres is the miss path, and only by primary key. The copy into Redis means the next open skips the database.

The Redis lifetime is whichever comes first: one hour, or the link's own expiry. Deleting a link, or changing its target, deletes that Redis key in the same action.

A few thousand reads a second is comfortable for both. The cache is there for latency, and for the minute a link is on television. One viral code is one hot key. Redis serves that key from one slot for a long time. Past that, put that one mapping on a CDN and let the edge return the 302.

The edge keeps its copy until the copy expires, including after the link is turned off. Keep that lifetime near a minute for any link you may need to kill. Most links never go to the edge.

Opens that miss the cache may read a replica. The create path already filled Redis, so the first click is covered.

## One database

500 GB and about one write a second is one Postgres primary and a replica. Creates go to the primary. Cache misses may read the replica.

```mermaid
flowchart TD
  redisDown[(Redis counter down)] --> gap[Unused numbers are lost]
  gap --> saved[Saved links still open]
  pgDown[(Postgres primary down)] --> pause[New links wait]
  pause --> cached[Links already in Redis still open]
```

Creates can pause for the seconds or minute of a failover. Opens should not.

A replica copies a bad delete along with everything else. Keep snapshots, and keep enough log to restore to a recent minute.

Shard by `code` when one machine is the wrong size, and not before. Every open is a lookup of that key, so it lands on one shard.

## Clicks

The report of who clicked is a product beside the redirect. It does not belong on the request that has to finish in about 100 milliseconds.

```mermaid
flowchart LR
  arrival[An open arrives] --> note[Append code and time to a queue]
  arrival --> answer[Return the 302 immediately]
  note --> later[A worker totals the clicks]
```

The count can be a few minutes late. Adding one to a click column on the request makes the redirect slow, and a viral link becomes a single locked row.

## The design in one pass

Creates take a number, encode it, and store a row. Opens read Redis, and Postgres only when Redis has not seen that code. The redirect is a 302 so the next click still reaches us.

```mermaid
flowchart LR
  client[Client] --> app[App]
  app --> counter[(Redis counter)]
  app --> cache[(Redis cache)]
  app --> db[(Postgres)]
```

The counter can be lost and only unused numbers go with it. The primary can fail over and cached opens keep working. A hot link is a hot cache key, and the CDN is how that key leaves the origin.
