---
title: Designing robust and predictable APIs with idempotency
slug: stripe-idempotency
topic: case-study
summary: A charge can succeed and still look failed to the caller. The client sends an Idempotency-Key, and a retry with the same key returns the stored result instead of charging again. Backoff and jitter keep those retries from arriving together.
tags: payments
sourceName: Stripe
sourceUrl: https://stripe.com/blog/idempotency
featured: false
---
## At a glance

- **Problem:** A network failure can leave the client unsure whether a charge happened. Retrying blindly can charge twice, and not retrying can lose the payment.
- **Design choice:** The client sends an Idempotency-Key on every mutating request. The server stores the result per key and returns it on a retry. Clients retry with exponential backoff and jitter.
- **Result:** Retries become safe (one charge per key) and gentle (spread out, so they do not pile onto a struggling API).

Between two machines, three failures look the same to the caller. The connection never opens. The connection dies while the server is still working. The server finishes and the connection dies before the response arrives. The first of those is safe to repeat. The other two are not, because the work may already have happened. A charge is the case where guessing wrong bills someone twice.

An endpoint is idempotent when calling it any number of times has the side effect once. `PUT` and `DELETE` are defined that way. `PUT` means "the resource is now exactly this body." Creating a DNS record by naming the record is the same idea: a second call sees that the name exists and returns success without creating another. A charge is not that. The second call is a second charge unless the server can tell it is the same attempt.

## The key

The client generates an id for the attempt and sends it on the request, in the `Idempotency-Key` header. Stripe does this on `POST`, which is every mutating call. The server stores the key with the outcome.

```http
POST /v1/charges
Idempotency-Key: AGJ6FJMkGQIpHUTX

amount=2000&currency=usd
```

- If the first request never reached the server, the retry is the first time the key is seen, and the charge runs.
- If the server died in the middle, it either rolled the work back and the retry may start clean, or it finds the partial work and finishes it. Which of those is possible depends on the database. An external charge that already succeeded is not rolled back by a database transaction.
- If the charge succeeded and the response was lost, the server returns the stored response. It does not charge again.

The client retries until it gets that response. That is what turns an ambiguous failure into a loop that ends in one outcome.

## Retry without stampeding

A failed call is often a blip, and sometimes it is an outage. Retrying immediately, from every client, is how a short outage becomes a longer one. Wait, and double the wait each time. After `n` failures, wait in proportion to `2^n`. Add a random jitter so clients that failed together do not wake together. Stripe's Ruby library does this around the idempotency key: the retry is safe because of the key, and it is spaced because of the backoff.

The server half is the stored result. The client half is "same key, longer waits, not all at once." Neither half is enough. A careful client that retries a non-idempotent charge still double-bills. An idempotent charge that every client retries in the same second still knocks the API over.

## What to take from it

- Every API that causes side effects should accept an idempotency key. The client, not the server, decides what counts as "the same attempt."
- Classify failures by whether the work may have happened, not by the error message. Only "never connected" is safe to retry without a key.
- Retries need both halves: idempotency makes them safe, and backoff with jitter makes them polite.
- In an interview, this is the answer to "what if the payment request times out?"
