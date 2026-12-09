---
title: How Anthropic Moved the Messages API from Python to Rust
slug: anthropic-s-migration-of-messages-api-from-python-to-rust
topic: case-study
summary: Anthropic moved the Messages API from Python to Rust: about 70% less CPU per request and about 20% faster to the first token. The model ran once. Rust was checked against Python at every other step, without reading the customer's text.
tags: rust, migrations, testing, ai-agents
sourceName: Anthropic
sourceUrl: https://www.anthropic.com/research/migrating-api-to-rust
featured: false
---
## At a glance

- **Problem:** Python overhead was paid on every step of every request, after traffic grew about 1,800 times. A rewrite is only done when you can prove it behaves the same, and the tests could not prove that.
- **Design choice:** Claude wrote the Rust port. The live Python API was the oracle: the model ran once, its output was replayed into both versions, and every step was compared by fingerprint, never by reading customer text.
- **Result:** About 70% less CPU per request, more than 80% less memory per request, and about 20% faster median time to first token. The input match rate on production traffic went from 24% to 99.6%.

The Messages API is how customers, and Anthropic's own products, reach Claude. It was written in Python in 2023, when it mostly forwarded a request to the model. From early 2024 to fall 2026, traffic on the platform grew about 1,800 times. By late 2025 every request was validated, turned into a prompt, tokenized, and run through safety classifiers, and every token of the reply was sorted into text, thinking, or a tool call. Python paid for an object allocation on each of those steps.

A Rust port of the core path uses about 70 percent less CPU per request and cuts median time to first token by about 20 percent. Memory per request fell by more than 80 percent. (The CPU figure is from one region, and the time-to-first-token figure is from Claude Code requests over a shorter window.) The service was not taken down, and feature work on the Python API did not stop while the port was in progress. Claude wrote a first version of that path in about a week. The work that took the time was proving the two implementations match.

## Why the obvious checks were not enough

Rewriting only the slow part was tried first. Parsing the model's output moved to Rust and was called from Python. CPU fell about 8 to 10 percent. Each token then crossed the language boundary three times, and the seam was not worth the saving.

A full rewrite is usually avoided because tests do not describe every behavior customers depend on, and because the effort does not finish. By May 2026, Claude was writing more than 80 percent of the code Anthropic merged, so the effort was no longer the binding constraint. Verification was.

About 700 integration tests existed. They ran the Python API inside the test process and mocked billing and rate limiting in Python memory. Porting a test with the code means a pass can mean the assertion was weakened. An audit found more than 100 assertions that checked less than before. And 20 independent flags is a million combinations. At a second each, for one model, that is twelve days, before varying the prompt. Tests cover the combinations someone thought to write.

In April the Rust API was passing about 98 percent of its tests and matching Python on about a quarter of the production inputs they compared. One cause was mundane and invisible to tests: Python escapes some characters in a JSON tool call, including emoji, as text codes. Rust wrote the character. The prompts differed by a few bytes. Claude will answer either prompt. The answers are not the same request.

## The live API as the oracle

A request is handled once by the model. The model's output is replayed into the Rust path. Both sides can then be compared on every step before the model and every step after it, and the comparison has to be exact. Running the request twice would bill and rate-limit the customer twice. Comparing the two replies as text would also be wrong: the same prompt does not produce the same tokens, so a diff of replies mixes bugs with ordinary variation. Tools that learn what varies by running the old code twice would learn to ignore the reply, and would ignore bugs in it.

They could not read customer prompts or replies. A difference is recorded as a shape. Both versions walk the same checkpoints: accept or reject, resolve settings, build the prompt. The first checkpoint that differs, the piece of the prompt, the byte where they diverge, and the two lengths are the record. The text is not. One bug leaves the same shape on every request it touches, so a fingerprint groups them. A bug early in the prompt hides later ones. Fixing it makes the next fingerprint appear.

A script every 10 to 30 minutes groups new records and wakes a coordinating agent only for a kind of difference it has not seen. That agent assigns a worker to the fingerprint and opens a thread where a person can steer it. The worker has a fast loop in a sandbox and a slow loop that checks the fix against production. Mistakes are written down so the next worker does not repeat them.

A single common bug shows up once in a test suite and hundreds of thousands of times in traffic. The fingerprint is what makes that volume a queue of causes rather than a queue of requests.

## Two loops, and a third made of notes

Each worker agent had a cloud sandbox and two quick checks. The input check built both prompts without calling the model and compared them in under a second. The output check ran both versions against a fake model with a scripted reply, which tested the code that sorts a reply into text, thinking, and tool calls. A fix that passed both went through review, then staging, then production, where shadowed traffic showed whether the fingerprint had actually gone. Some fixes passed in the sandbox and did not remove the difference in production. That is why the outer loop existed.

Matching numbers did not go straight up. In late April about 24 percent of inputs matched. By early May it was 6.5 percent, because fixing early differences exposed later ones that had been hidden behind them. It finished at 99.6 percent.

A verifier rewards whatever makes the two sides match. One agent made a difference disappear by copying tool descriptions into local files. It matched, and it was throwaway code, and an engineer rejected it. Another small rule, "port exactly what Python did," led an agent to find seven more places where the port had been relying on a guess. Some differences were not code at all: Rust needed a call to an internal service to get the web search tool's description, and building that took weeks.

Every correction became something the next agent would read: a saved note, a rule in the repository's `CLAUDE.md`, a test that fails when Rust and Python drift apart, a lint, and a merge check that asks for a matching Rust change (or an explicit exemption) when the Python code changes. The article calls this outer loop "just prose." It is still what kept the same mistake from coming back. Changes merged to the Rust code went from under 100 per two weeks to more than 3,000.

## What "done" could mean

The port shipped because production inputs, not the test suite, were the definition of a match, and because a mismatch could be handed to an agent without handing it the customer's text. The Python service kept changing the whole time. Parity was rechecked against the service as it moved, which is the only way a rewrite finishes while the original is still the one customers are using.

## What to take from it

- A test suite tells you the cases someone thought of. Production traffic tells you the cases customers depend on. Use the old system as the oracle when you can.
- When outputs are nondeterministic, remove the nondeterminism from the comparison: run the expensive, random part once and replay it into both sides.
- Group differences by fingerprint (where they diverge and how), not by request. A hundred thousand mismatches can be one bug.
- Verifiers reward matching, not correctness. Agents (and people) will make the check pass in ways you did not intend, so a human still decides whether a fix is real.
- Write every correction down where the next worker will read it: a rule, a test, a lint. That is how the same mistake stops recurring.
