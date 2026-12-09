---
title: H3: Uber's Hexagonal Hierarchical Spatial Index
slug: uber-h3-spatial-index
topic: case-study
summary: H3 indexes the Earth as hexagons, plus twelve pentagons placed in the ocean. Sixteen resolutions, each about a seventh the area of the last. A cell is a 64-bit id, its parent is a truncation of that id, and its neighbors are a ring around it.
tags: geospatial
sourceName: Uber
sourceUrl: https://www.uber.com/us/en/blog/h3/
featured: false
---
## At a glance

- **Problem:** Uber needs to group millions of location events into areas (for surge pricing and analysis), and postal codes or hand-drawn zones are irregular and change for unrelated reasons.
- **Design choice:** A global grid of hexagons on an icosahedron, 16 resolutions each a seventh the area of the last, with every cell a 64-bit id whose parent is a bit truncation.
- **Result:** Areas that are comparable across cities, "nearby" and "roll up" as cheap integer operations, and the 12 unavoidable pentagons placed in the ocean.

H3 is a grid of hexagons on the Earth, plus twelve pentagons, each cell a 64-bit integer. Uber uses it for the marketplace: which area a rider is in, which areas are neighbors, how a city rolls up into a coarser city. The library is C, with bindings for other languages. Indexing a point is `geoToH3(lat, lng, resolution)`. (In H3 version 4 and later, the same call is `latLngToCell`.) The inverse gives the cell's center or its outline.

## Why a hexagon

A square grid has two kinds of neighbor: the four that share a side, and the four that only share a corner. Distance to those two groups is different, so "within one cell" is not a disk. A hexagon has six neighbors, all the same distance. Rings around a cell approximate circles, which is what a pickup radius actually is. A square grid on a Mercator map was rejected for a second reason too: Mercator stretches area badly away from the equator, so cells at different latitudes would cover very different areas. Triangles were worse than squares, with three different neighbor distances.

Hexagons do not tile a sphere by themselves. H3 starts from an icosahedron, twenty triangular faces, and lays ten cells on each face: 122 base cells. Twelve of them, one at each vertex, are pentagons. The vertices are oriented the way Buckminster Fuller oriented them, in the ocean, so a pentagon rarely lands in a city where someone is matching a ride.

## Sixteen resolutions

Resolution 0 is the base cells. Resolution 15 is the finest. Each step divides a cell into seven, so the area is about one seventh of the parent. Seven hexagons do not fit perfectly inside one hexagon. Child cells are only approximately inside the parent. If you index a point at a chosen resolution, the boundary you get is exact. The approximation appears when you truncate an id to a coarser resolution.

Truncation is the operation the hierarchy exists for. The child id contains the parent id. Dropping the finer bits is the parent, with no lookup. A set of fine cells can be compacted: California at resolution 6 was 10,633 hexagons, and the same shape in mixed resolutions up to 6 was 901 hexagons. Both representations are lists of 64-bit integers. Expanding a coarse cell back into its children is the inverse.

`kRing` returns every cell within grid distance `k` of an origin. Distance 0 is the cell. Distance 1 is the cell and its neighbors. That is the "nearby" query without a geometry library in the hot path.

A directed edge between two neighboring cells is also a 64-bit id. It can be built from the two cells, or listed from one cell, and turned back into an origin and a destination. Movement between areas is an edge, not a second index.

## What the id is buying

A latitude and longitude do not aggregate. A hexagon id does. Counts group by the integer. Neighbors are a function call. A coarser view is a bit mask. The pentagons are the lie in the tiling, and they were placed where the marketplace is not.

## What to take from it

- Turn geometry into integers. Once a location is a cell id, grouping, joining, and neighbor queries are ordinary database operations.
- Hexagons are the grid to pick when distance matters: every neighbor is the same distance away.
- Every tiling of a sphere has a flaw somewhere. Put it where it hurts least.
- Know where an approximation enters. Here, indexing a point is exact; truncating to a parent is approximate.
