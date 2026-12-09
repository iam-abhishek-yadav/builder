---
title: Real-time Messaging at Slack
slug: real-time-messaging-at-slack
topic: case-study
summary: A Slack message is routed by a consistent hash to the channel server that owns that channel, then pushed to the gateway servers holding the live sockets. Typing never touches the database. A dead channel server is replaced in under 20 seconds.
tags: chat, realtime
sourceName: Slack
sourceUrl: https://slack.engineering/real-time-messaging/
featured: false
---
## At a glance

- **Problem:** Deliver millions of messages, reactions, and typing events to tens of millions of connected clients worldwide, fast enough to feel live.
- **Design choice:** Hash every channel onto a stateful channel server, keep sockets on gateway servers in each region, and fan out from the channel server to the gateways subscribed to that channel.
- **Result:** Messages cross the world in about 500 ms, one channel-server host serves about 16 million channels at peak, and a dead host is replaced in under 20 seconds.

Slack's live updates are four Java services. Channel servers hold recent history for the channels they own. Gateway servers hold the WebSocket to each client. Admin servers take a message from the web app and hand it to the right channel server. Presence servers remember who is online.

A channel here is any id that can have subscribers: a user, a team, a file, a huddle, or an actual channel. The id is hashed onto one channel server. At peak, one host serves on the order of 16 million of those channels. A team's channels are spread across the fleet, so losing one host touches a thin slice of each team rather than all of one company.

## Replacing a channel server

A small set of managers, called CHARMs (consistent hash ring managers), owns the ring. Channel servers register in Consul, and both the admin servers and the channel servers read the ring from there. An unhealthy host is replaced by a new one that is serving traffic in under 20 seconds. During that window, people in the channels that moved see slower delivery. They do not wait on a rebuild of the whole team.

## Connecting a client

The client asks the web app, a Hack/PHP codebase, for a token and for where to open the socket. It connects to the nearest edge. Envoy terminates TLS and forwards to a gateway server in that region. The gateway loads the user, including every channel they are in, sends the first payload, and then subscribes, asynchronously, to each channel server that owns one of those channels.

Gateways are the only tier deployed in multiple regions, so the socket is short. If a region is drained, clients in it move to the nearest healthy region.

Presence is hashed by user onto its own servers. The client does not ask for every teammate. It asks, through the gateway, for the people currently on screen, and it receives changes for that set. The green dot is that query.

## A message

The sender posts to the web app. The web app calls an admin server. The admin server hashes the channel id and forwards to the channel server that owns it. That server fans the message out to every gateway in every region that has subscribed to the channel. Each gateway writes it to the sockets of the clients in that channel.

```mermaid
flowchart LR
  Client --> Webapp --> AS[Admin server]
  AS --> CS[Channel server]
  CS --> GS[Gateway servers]
  GS --> Others[Other clients]
```

Typing is not a message. It is not stored. The client sends it on the socket it already has. The gateway hashes the channel and delivers it to the channel server, which fans it out the same way. Reminders, scheduled sends, and calendar events show up as a spike at the top of the hour, because that is when people set them.

## The bound

The fleet serves tens of millions of channels per channel-server host and tens of millions of connected clients. A message crosses regions in about 500 ms. The hash ring is what makes a dead host a 20-second delay for a fraction of channels, rather than a rebuild.

## What to take from it

- Consistent hashing makes a failure small: losing one host moves a thin slice of channels, not one whole customer.
- Separate who holds the connection (gateways) from who owns the data (channel servers). Each can scale and fail on its own.
- Not every event needs storage. Typing indicators travel the same path and are never written down.
- Only send what is on screen. Presence is queried for the people visible, not the whole company.
