---
title: PubSub at Scale: PhonePe's Bullhorn
slug: phonepe-bullhorn
topic: case-study
summary: PhonePe's chat, inbox, and device instructions are topics on HBase. Clients sync by scanning an audit log after a pointer. A message meant for everyone is copied into every region, so one popular row is not a hotspot.
tags: messaging, notifications
sourceName: PhonePe
sourceUrl: https://tech.phonepe.com/pubsub-at-scale-phonepes-bullhorn/
featured: false
---
## At a glance

- **Problem:** Chat, inbox alerts, device instructions, support chat, and a home feed all need messages delivered to millions of phones, and push notifications were unreliable and vanished when dismissed.
- **Design choice:** One pull-based pub/sub system on HBase. Clients sync by sending the last pointer they saw. A message for everyone is stored once, then copied into every HBase region so no single region is hot.
- **Result:** Many products share one delivery system, and a broadcast costs one copy per region instead of one per user.

PhonePe's chat, the inbox of offers and payment alerts, the instructions a server sends a phone, support chat, and the home-screen feed of their shopping app are the same shape. Something publishes a message on a topic. A user who subscribed to the topic picks it up later. Bullhorn is that pub/sub system. It is pull-based, and the store is HBase.

## Topics, messages, and a pointer

A topic has subscribers and a log of messages. Chat is a topic per conversation. An inbox is a mix of topics aimed at one user, a group, or everyone. App instructions are messages the device executes: the server has something to say that is not a notification banner. Push notifications were the previous version of the inbox, and too many of them never arrived, and the ones that arrived were gone when the user dismissed them. A topic the app syncs is still there.

The client does not receive a push of each message. It syncs. It sends the pointer it last saw. Bullhorn range-scans an audit table for audits after that pointer, loads the messages those audits name, and returns them. An audit is a small record that points at a message or a topic change. The scan is cheap because HBase keys are sorted. The poll backs off when nothing is new and resets when something is.

Sockets were rejected for the common path. Millions of idle connections are a large bill, and most of these messages are not interactive. A few flows have since grown a socket. The store and the audit log did not change.

## HBase, and the one topic everyone shares

HBase was chosen because the company already ran it, because range scans match "everything after this pointer," and because the write rate of chat and the read rate of every app open both have to be high.

A message meant for one conversation lives in one region, and that is fine. A message meant for every user, a campaign or a system notice, is one row that every client will read at the same moment. That region becomes the hotspot.

The fix uses the fact that there is one message, not one per user. The row is copied into every region of the table. A reader is sent at random to one copy. The multiplication is the number of regions, not the number of users. The design only pays off because the common topic collapsed millions of deliveries into a single body.

Per-user and per-group messages stay as one copy. The audit log is what a client walks. The body is loaded after the audit says which ids changed.

## What else sits on it

Support chat is the same API as user chat. The shopping app's home feed is several topics, chosen for that user and that place, read as one sync. New producers show up as new topics. They do not get a new delivery system.

The constraint is the opposite of Slack's. Slack keeps a socket open because the product is the socket. PhonePe's app is opened, synced, and closed. The log has to answer "what happened since this pointer" from a sorted store, and the one message everyone reads has to exist in more than one place or it will melt a single region.

## What to take from it

- Not everything needs a socket. If the app is opened, synced, and closed, polling a sorted log with backoff is cheaper than millions of idle connections.
- Sync with a cursor ("everything after this pointer") against a store with sorted keys. It makes reconnects and missed messages trivial.
- A broadcast should be one message read by many, not many messages. Then fix the hot read by replicating that one message.
- Model new features as new topics on the same platform instead of new delivery systems.
