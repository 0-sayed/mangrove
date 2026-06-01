# Graph Task Contracts

This file holds active acceptance contracts for graph-first tasks listed in `planning/roadmap/tasks.md`.

`planning/context/td-task-contracts.md` is historical/transitional after TD007. New implementation tasks must use this file unless the roadmap explicitly says otherwise.

Gameplay behavior belongs in `planning/context/gameplay/mechanics-contract.md`. Graph schema and validity rules belong in `planning/context/gameplay/graph-contract.md`. Graph editor and camera rules belong in `planning/context/gameplay/graph-editor.md`.

## SG001 - Define System Graph Contracts

Goal:

- Establish player-built software architecture as the active gameplay truth.

Must cover:

- `GraphNode`, `GraphEdge`, `Port`, `Objective`, `Request`, `ThreatTrait`, `GraphWarning`, `GraphPreview`, and `GraphEditorState`.
- Content/runtime ownership for graph definitions.
- Component placement on grid cells.
- Directed compatible port connections.
- Incident Portal and Service Core route requirements.
- Component dependency matrix.
- Cycle and fanout policy.
- Hard-block, invalid, risky, and info warning severities.
- Deterministic traversal rules.
- Route preview requirements.
- Test requirements for schema, route validity, compatibility, cycles, fanout, warnings, and traversal fixtures.

Implementation source after SG001:

- Runtime schema exports and validators live in `src/content/schemas.ts`.
- Contract-only examples and expected validation/traversal cases live in `src/content/system-graph-contract-fixture.ts`.
- SG002 must implement validation/traversal behavior against those contracts instead of adding new rule vocabulary.

Do not implement simulator, Phaser, HUD, or runtime graph content here.

## SG002 - Implement Deterministic Graph Simulator Foundation

Goal:

- Add the simulator and content foundation for graph placement, connection, validation, traversal, and snapshots.

Must cover:

- Runtime schemas for graph nodes, ports, edges, objectives, components, requests, waves, and warnings.
- `ComponentDef` validation for available component ids, costs, ports, dependencies, and stats.
- Commands for place component, remove component, connect ports, disconnect edge, select, hover, and start wave.
- Wave-start gating for missing route, invalid edge, blocked dependency, cycle, and unsupported fanout.
- Request spawning at Incident Portal and traversal over directed edges.
- Basic component effects for API Gateway, Request Processor, and Service Core.
- Deterministic replay/hash tests.

Do not make React or Phaser own gameplay truth.

## SG003 - Build Graph Board Interaction Foundation

Goal:

- Add player interaction for graph placement, ports, directed connection authoring, and camera navigation.

Must cover:

- Scrollable and zoomable board.
- Accurate pointer-to-world mapping while panned and zoomed.
- Grid placement preview.
- Port hover, port selection, edge drag preview, valid snap, invalid rejection.
- Selection, inspect, connect, build, pan, cancel, and route-preview interactions.
- HUD warning list and blocked start reasons.

Do not add new graph gameplay rules in rendering or HUD code.

## SG004 - Render Graph Readability In Phaser

Goal:

- Make the graph battlefield readable and alive.

Must show:

- Component nodes, port dots, directed edges, arrowheads, route preview, invalid-link feedback, warnings, and request movement.
- Entry points and protected objectives.
- Selected upstream/downstream dependency highlights.
- Distinct visuals for request-flow edges and support/telemetry edges.
- Browser smoke for visible graph board, HUD, graph readability, and no blocking console errors.

Do not change graph rules in Phaser.

## SG005 - Author First Graph Level, HUD, Balance, And Smoke

Goal:

- Ship the first graph-native playable slice on the real foundation.

Must include:

- First level with `Incident Portal -> API Gateway -> Request Processor -> Service Core`.
- At least one meaningful component decision.
- At least one visible failure state.
- Wave preview, component inspector, warning list, blocked start reasons, and post-wave recap law.
- Focused balance notes proving the player can explain valid route, processor throughput, and graph dependency warnings from visible behavior.
- Typecheck, focused tests, replay/hash, and browser smoke with visible request movement.
