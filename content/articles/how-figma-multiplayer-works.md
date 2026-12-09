---
title: How Figma's multiplayer technology works
slug: how-figma-multiplayer-works
topic: case-study
summary: Figma runs one server process per open file. Each property of each object is last-write-wins, ordered by the server. Parent and sibling order travel as one property. A cycle in the tree is rejected by the server.
tags: realtime, collaboration
sourceName: Figma
sourceUrl: https://www.figma.com/blog/how-figmas-multiplayer-technology-works/
featured: false
---
## At a glance

- **Problem:** Let many people edit the same design file live, including offline edits, without the complexity of the algorithms built for collaborative text editing.
- **Design choice:** One server process per file is the authority. Each object property is last-writer-wins in the server's order, parent and position change as one property, and the server rejects cycles.
- **Result:** A sync model simple enough that a new feature is usually just a new property. The article gives no performance numbers.

Figma's file sync is a server per document. Clients are web pages on a WebSocket. Opening a file downloads a copy. After that, only changes move. If you edit offline, the client later downloads a fresh copy and replays your offline changes on top. Reconnect is that same download. The hard part is the stream of changes between people who are already connected.

Comments, users, and teams are ordinary Postgres rows and a separate sync path. Multiplayer is only the document.

They tried the design in a toy page with three clients before putting it in the product. Operational transformation, the algorithm behind co-editing a long text, was set aside. It is a good fit for characters and offsets, and a poor fit for a tree of objects whose properties are mostly independent. A general conflict-free data structure, built for a network with no central server, was the reference. Figma has a central server, so the parts of those structures that exist to cope with no authority were dropped.

## The document is a map of properties

A file is a tree: one root, pages under it, objects under each page. Each object has an id and a set of properties. You can think of it as a map from object id to a map of property names to values. A new feature is usually a new property.

The server remembers the latest value any client has sent for each property of each object. Two people editing different properties do not collide. Two people editing the same property do, and the value that reached the server last is the one that remains. There is no timestamp in the value. The server's receive order is the order.

A property is replaced as a whole. If the text is `B` and one client sets `AB` while another sets `BC`, the result is one of those two, never `ABC`. That is acceptable in a drawing tool. It would not be acceptable in a text editor.

Clients apply their own change immediately, before the server answers. If they also applied every server message as it arrived, an older acknowledged value would flash over the keystroke that has not been acknowledged yet. The client drops an incoming change that touches a property it has sent and not yet heard back about. Its own change is the best guess of what the server will order last.

## Creating and deleting

Creating an object and deleting one are explicit. Writing a property to an unknown id does not create the object. A delete removes the object and every property from the server. The deleted data lives in the undo buffer of the client that deleted it. Undo is that client sending the properties back. The server does not keep tombstones, so a long-lived file does not grow with every object that was once on it.

Ids have to be unique without asking the server, because create has to work offline. Each client has an id, and new object ids include it.

## The tree

The parent of an object is a property of the child, not a list stored on the parent. Reparenting then does not change the object's id, so an in-flight color edit still applies. Two parents cannot both believe they contain the child.

Parent pointers can form a cycle: one client parents A under B while the other parents B under A. The server rejects a parent update that would cycle. The client cannot reject the server. It can be holding its own unacknowledged parent change and a conflicting one from the server at the same time. Until the server rejects the local change, Figma pulls those objects out of the visible tree. They come back when the rejection arrives. It is rare, and the object disappears briefly.

Order among siblings is a fraction between 0 and 1, not an integer index. The children of a parent are sorted by that fraction. Inserting between two siblings sets the new fraction to their average. The parent pointer and the fraction are one property. A fraction from the old parent is meaningless under a new one, so the two must change together.

## Undo

Undo in a shared file is not "put my old value back," because someone else may have edited the same object since. The rule they designed against: undo a long way, copy something, redo back to now, and the file must be unchanged. So an undo rewrites the redo stack at the moment of the undo, and a redo rewrites the undo stack. Redo does not replay a stale value over other people's later edits.

The server is the order. Properties are independent. The tree is a parent pointer plus a fraction, updated as one value. Deletes live on the client that made them.

## What to take from it

- If you have a central server, use it. Many of the hard parts of CRDTs exist because there is no central authority.
- Choose the unit of conflict on purpose. Per-property last-writer-wins is fine for a drawing tool and would be wrong for a text paragraph.
- Values that only make sense together (parent and position) must be stored and updated as one value.
- Prototype the sync model in a toy before touching the product. Figma's first version was a web page simulating three clients and a server.
