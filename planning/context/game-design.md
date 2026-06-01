# Production Town Game Design

## Product Decision

Production Town is a graph-first strategy game where the player designs a resilient software system under incident pressure.

The board is a playable software architecture: components are nodes, ports are connection points, directed edges are dependencies, and requests traverse the system the player built. Production Town remains the emotional wrapper around the Service Core, user trust, data integrity, and operational confidence.

Detailed gameplay authoring lives in `planning/context/gameplay/`:

- `graph-contract.md` for nodes, ports, edges, compatibility, route validity, warnings, and traversal.
- `graph-editor.md` for camera, pan/zoom, placement, connection authoring, route preview, and warning UX.
- `mechanics-contract.md` for deterministic entity behavior, state machines, tick order, and gameplay constants.
- `components.md` for buildable software nodes.
- `threats.md` for request traits and enemy pressure.
- `levels.md` for scenario roadmap and unlock order.
- `waves.md` for graph-native pressure scripts and recap laws.

## Player Promise

Build a working production system, watch request pressure move through it, and improve the architecture until the Service Core survives.

The learning rhythm is:

1. See a visible system problem.
2. Add, connect, or reorder a software component.
3. Preview warnings and routes before the wave starts.
4. Watch requests improve, fail, backlog, corrupt, leak, or quarantine.
5. Reveal the software law after the player has felt the mechanic.
6. Reuse the same law later under new pressure.

The game should feel like a strategy game, not a static backend diagram. Software meaning comes from graph shape, motion, warnings, component effects, and recaps.

## Player Fantasy And Story Role

- The player is the on-call system architect, not a passive diagram author.
- The player protects Service Core Health, user trust, data integrity, and operational confidence.
- The player wins by designing a system that routes, processes, buffers, validates, observes, persists, and isolates work under incident pressure.
- The player loses when bad architecture leaks unresolved work, overloads critical components, corrupts state, or hides risk until it is too late.
- Enemies are incident and request patterns, not random monsters.
- Levels are production scenarios, not abstract puzzles.
- Recaps teach software laws only after the player has felt the consequence in the wave.

## Core Graph Strategy Contract

| Noun                 | Gameplay contract                                                                  |
| -------------------- | ---------------------------------------------------------------------------------- |
| Entry Points         | Incident Portals emit requests, attackers, and incidents into the graph.           |
| Component Nodes      | Player-built software components placed on grid cells.                             |
| Ports                | Visible input/output dots that define what can connect.                            |
| Directed Connections | Player-authored edges from compatible output ports to compatible input ports.      |
| Requests             | Moving entities that traverse directed edges and are transformed at nodes.         |
| Threat Traits        | Properties such as burst, malformed, hot-key, duplicate, hidden, poison, or heavy. |
| Protected Objectives | Service Core, data vault, or later critical system assets.                         |
| Warnings             | Hard-block, invalid, risky, and info states derived from graph validation.         |
| Waves                | Authored pressure scripts that test a graph shape and component dependency.        |
| Recaps               | Post-wave metrics plus one software law tied to visible outcome.                   |

Hard rule:

- If a software concept cannot define a component, threat trait, graph dependency, warning, failure mode, or recap law, delay it.

## First Graph Slice

### Level 1: First Request Path

Purpose:

- Prove the game reads as a playable software-system graph.
- Teach valid route, basic processing, and visible failure.
- Establish camera navigation, grid placement, ports, directed edges, route preview, and warning feedback as foundation mechanics.

Minimum graph:

- `incident-portal-1`
- `api-gateway-1`
- `request-processor-1`
- `service-core`

Minimum valid route:

- `Incident Portal -> API Gateway -> Request Processor -> Service Core`

Starting lessons:

| Problem                         | Player action                                   | Software law                                     |
| ------------------------------- | ----------------------------------------------- | ------------------------------------------------ |
| No valid route                  | Connect entry to core through API and processor | Systems need an explicit request path.           |
| Traffic reaches core unresolved | Add or connect Request Processor                | Throughput must sit on the path demand uses.     |
| Burst pressure appears          | Add Request Queue with consumer                 | Buffers smooth bursts only when consumers drain. |

## Component Spine

Prioritize concepts that map cleanly to visible graph verbs.

| Software concept         | Component            | Game verb  | Graph relationship                                 | Priority |
| ------------------------ | -------------------- | ---------- | -------------------------------------------------- | -------- |
| Ingress / API boundary   | API Gateway          | Accept     | First component after Incident Portal              | Early    |
| Processor / consumer     | Request Processor    | Process    | Downstream of ingress, queue, cache, or validation | Early    |
| Queue / message broker   | Request Queue        | Buffer     | Requires reachable processor consumer              | Early    |
| Load balancing           | Load Balancer Gate   | Route      | Fanout through healthy downstream branches         | Early    |
| Validation               | Validation Gate      | Reject     | Boundary before expensive downstream work          | Soon     |
| Cache / Redis            | Cache Kiosk          | Shortcut   | Hit/miss ports plus downstream miss path           | Soon     |
| Observability            | Observability Beacon | Reveal     | Support edge exposes hidden risk                   | Soon     |
| Database / durable state | Durable Vault        | Persist    | Protected write path after validation              | Mid      |
| Failure isolation        | Dead Letter Trap     | Quarantine | Receives reject/poison work                        | Mid      |

Default rule:

- Use framework names like NestJS, Fastify, RabbitMQ, Redis, PostgreSQL, and AWS in recaps, upgrades, unlock text, or inspect surfaces only after their gameplay role exists.

## Retained Prototype Context

TD001-TD007 are useful prototype evidence. They proved:

- React + Phaser shell.
- Deterministic TypeScript simulator.
- Runtime schemas.
- Command-driven play.
- HUD and Phaser rendering connection.
- Custom generated atlas direction.
- A first playable road/pad tower-defense slice.

That material is no longer the active product doctrine. Future work should not extend fixed roads, build pads, range previews, or inferred coverage connections as the design center.

## Acceptance Criteria For The Pivot

A build is on the corrected path only if:

- The playfield is a scrollable and zoomable graph board.
- The player places components on a grid.
- Components expose visible input/output ports.
- The player creates directed compatible connections between ports.
- The game validates a route from Incident Portal to Service Core before a wave starts.
- Requests visibly traverse the player-authored graph.
- Components transform, buffer, route, reject, reveal, store, or resolve requests at nodes.
- Invalid architecture is blocked, warned, or explained before the wave starts.
- The first graph level teaches `Incident Portal -> API Gateway -> Request Processor -> Service Core`.
- The player can explain why a component and connection helped without reading separate planning docs.

## Explicitly Deferred

- Multiplayer.
- Accounts.
- Real backend.
- Tiled map authoring.
- Procedural maps.
- Full replay browser.
- Large browser test suite.
- Docker/AWS/CI/CD as early combat.
- Retry loops and cyclic request-flow graphs.
- Freeform unconstrained spaghetti graphs.
- Complete runtime rename before SG contracts exist.
