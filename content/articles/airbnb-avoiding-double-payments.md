---
title: Avoiding double payments in a distributed payments system
slug: airbnb-avoiding-double-payments
topic: case-study
summary: A payment can be charged and then lost on the way back. Airbnb commits an idempotency row before calling the processor, calls the processor with the same key, and stores the response. A retry resumes that row instead of starting a second charge.
tags: payments
sourceName: Airbnb
sourceUrl: https://medium.com/airbnb-engineering/avoiding-double-payments-in-a-distributed-payments-system-2981f6b070bb
featured: false
---
## At a glance

- **Problem:** A charge can succeed at the processor while the caller times out or crashes, and a retry that cannot recognise the same payment charges the guest twice.
- **Design choice:** Commit an idempotency row before calling the processor, send the processor the same key, and make every retry resume that row instead of starting a new charge.
- **Result:** A retry after any failure ends in the one stored outcome. The database cannot roll back an external charge, so the row committed first is what makes a retry safe.

A payment is a call to someone else's API in the middle of your own transaction. The caller can time out after the charge has succeeded. The process can die after the charge and before it records that the charge happened. The client, or a queue, will try again. If the second try cannot tell that it is the same payment, the guest is charged twice.

Airbnb's payments path is several services deep. Any hop can be the one that loses the response. The design that holds is an idempotency record in their database, plus the same key sent to the processor, plus a rule that a retry continues the attempt instead of starting another one.

## What "check, then charge" gets wrong

Look up the key. If it is missing, charge, then insert the key. Two attempts can both see the key missing. A unique index on the key closes that race only if the insert happens before the charge. And a crash after the processor returns, before the insert commits, leaves a charge that the next attempt cannot see. The unique index never gets a chance to fire.

Holding a database transaction open across the processor call is worse. The lock lasts as long as the network. The processor's charge is not undone when the transaction rolls back.

## The record, then the charge, then the record again

The client sends a key for this attempt. The server inserts a row for that key in a short transaction and commits it before calling anyone. The row stores a fingerprint of the request. The same key with a different amount or a different payment method is a client bug, and it is rejected rather than run. The row also stores how far the attempt got.

The processor is called outside any database transaction, with the same key, so the processor's own idempotency is the backstop if this service retries the external call. When the processor answers, a second short transaction writes the outcome and the response body onto the row.

A retry reads the row and switches on how far it got:

- No row: this is the first attempt. Insert, then charge.
- Row exists, charge not yet recorded: call the processor again with the same key. The processor returns the original charge.
- Row exists, response stored: return that response. Do not call the processor.

An attempt whose process died is just a row stuck between those states. The next try of the same key resumes it. Nothing in that path creates a second charge, because the key was committed before the processor was called.

## What the client has to do

The key is chosen by the client before the first try, and reused for every retry of that try. A new key means a new payment, which is what you want for a second booking and what you do not want for a timeout. The response the client eventually receives is the stored one, so a retry after success is byte-for-byte the same answer, not a second success with a new id.

The database can make the key unique. It cannot make the processor call transactional. The row that is committed first is what turns a retry into a resume.

## What to take from it

- Order matters more than the check. Commit the record of intent before the side effect, then record the outcome after it.
- Never hold a database transaction open across a network call to someone else. It holds locks for as long as the network takes, and it does not undo their side effect.
- Store a fingerprint of the request with the key. The same key with a different body is a client bug, and it should be rejected, not run.
- Think of a retry as resuming a small state machine (no row, started, finished), not as re-running a function. Every payment, email, or webhook sender can use the same pattern.
