# Mechanics Contract

This file is the active gameplay behavior source of truth for Production Town.

Use it before changing simulator rules, Phaser effects, HUD explanations, level content, or future component design.

## Purpose

The game teaches software engineering when the player can see system shape, request flow, component effects, and failure modes on the board.

Every mechanic must answer four questions:

| Question                                | Required answer                                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| What system pressure exists?            | A visible request trait, route gap, backlog, leak, corruption, overload, or uncertainty.        |
| What component changes the outcome?     | A buildable graph node with a clear game verb.                                                  |
| What relationship makes it useful?      | Directed compatibility, dependency order, route position, downstream capacity, or support edge. |
| What software law does the player feel? | A post-wave or inspectable statement tied to the outcome.                                       |

If a concept cannot answer all four, it stays out of the active slice.

## Source Ownership

| File                    | Owns                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `graph-contract.md`     | Nodes, ports, edges, compatibility, dependencies, route validity, warnings, and traversal.   |
| `graph-editor.md`       | Camera, placement, connection authoring, route preview, selection, and warning interactions. |
| `mechanics-contract.md` | Graph loop, state machines, tick order, request lifecycle, and constants that affect play.   |
| `components.md`         | Component catalog, ports, dependencies, effects, failure modes, and visual language.         |
| `threats.md`            | Threat trait catalog, pressure shapes, expected counters, and warning metrics.               |
| `levels.md`             | Level order, scenario goals, unlocks, and learning arc.                                      |
| `waves.md`              | Wave grammar, previews, expected graph shapes, rewards, and recap laws.                      |
| `src/sim/game.ts`       | Deterministic implementation of accepted contracts.                                          |
| `src/game/`             | Visual rendering of simulator snapshots and event payloads.                                  |
| `src/app/`              | HUD, build controls, tooltips, warnings, run controls, and recap UI.                         |

When behavior changes, update this file before or in the same change as runtime content and tests.

## Vocabulary

Use one name per thing.

| Thing                | Primary player-facing name | Runtime/code direction                      | Avoid                                                |
| -------------------- | -------------------------- | ------------------------------------------- | ---------------------------------------------------- |
| Entry point          | Incident Portal            | `incident-portal-*`                         | Generic spawn if player-facing.                      |
| Protected objective  | Service Core               | `service-core`, `townHealth` until migrated | Base, town, or API core unless intentionally themed. |
| Basic request        | Request Runner             | `request-runner`                            | Zombie or generic enemy in UI.                       |
| Burst request        | Burst Swarm                | `burst-swarm`                               | Queue item as enemy identity.                        |
| Expensive request    | Heavy Payload              | `heavy-payload`                             | Boss unless it has boss rules.                       |
| Ingress component    | API Gateway                | `api-gateway`                               | Cosmetic frontend with no graph role.                |
| Processing component | Request Processor          | `request-processor`                         | Direct-attack tower language.                        |
| Buffer component     | Request Queue              | `request-queue`                             | Trap or damage language.                             |
| Routing component    | Load Balancer Gate         | `load-balancer-gate`                        | Splitter turret.                                     |
| Objective health     | Service Core Health        | `meters.townHealth` until migrated          | Abstract morale or uptime labels.                    |
| Currency meter       | Build Budget               | `meters.buildBudget`                        | Money or score unless in tooltip.                    |
| Load meter           | Pressure                   | `meters.pressure`                           | Raw queue depth unless showing queue state.          |

Code may keep stable internal ids where churn is not worth the risk, but new graph docs and player-facing copy should use graph vocabulary.

## Core Loop Contract

1. Read graph warnings and next wave preview.
2. Place, connect, inspect, or modify software components.
3. Start only when hard-block graph issues are resolved.
4. Requests spawn from Incident Portals.
5. Requests traverse directed graph edges.
6. Components transform requests at nodes.
7. Requests resolve, leak, corrupt, backlog, or quarantine according to graph state.
8. Recap shows metrics and one software law.

The board is the software system. Components are mandatory graph participants only when the route, dependency, or threat trait makes them matter.

## Simulation Tick Order

The simulator should keep a stable tick order so visuals and tests stay explainable.

| Order | Step                      | Rule                                                                                      |
| ----: | ------------------------- | ----------------------------------------------------------------------------------------- |
|     1 | Clear transient signals   | Per-tick component feedback starts empty.                                                 |
|     2 | Apply commands            | Build, remove, connect, disconnect, selection, hover, and wave start are deterministic.   |
|     3 | Validate graph            | Derive hard blocks, invalid states, risky warnings, route previews, and dependency state. |
|     4 | Spawn due requests        | Authored wave spawns create requests at Incident Portal output ports.                     |
|     5 | Move requests along edges | Active requests advance by deterministic edge progress.                                   |
|     6 | Apply node effects        | Components validate, process, buffer, route, cache, reveal, persist, or quarantine.       |
|     7 | Resolve terminal outcomes | Requests resolve, leak, corrupt, backlog, count as boundary rejects, or enter quarantine. |
|     8 | Derive snapshot           | Previews, warnings, meters, events, hash, and render snapshot are derived from state.     |

If runtime order changes, this table and simulator tests must change together.

## Request Lifecycle

| State       | Meaning                                                                  | Movement                                    | Exit                                                |
| ----------- | ------------------------------------------------------------------------ | ------------------------------------------- | --------------------------------------------------- |
| Active      | Request is traversing an edge or entering a node.                        | Moves each tick unless held by a component. | Resolved, leaked, queued, rejected, or continued.   |
| Queued      | Request is stored by a Request Queue and waits for a reachable consumer. | Does not move along edges.                  | Released to Request Processor or overflows.         |
| Processing  | Request is being worked by a Request Processor.                          | Node-local progress only.                   | Resolved or returned to active flow.                |
| Rejected    | Request was classified as invalid, malformed, poison, or unsafe.         | Follows reject route if connected.          | Boundary rejected, quarantined, leaked, or blocked. |
| Quarantined | Request is isolated in Dead Letter Trap.                                 | Does not continue request-flow traversal.   | Resolved as safe containment.                       |
| Resolved    | Request completed safely.                                                | Removed from active play.                   | Awards Build Budget or recap metric.                |
| Leaked      | Request reached an objective in a harmful state.                         | Removed from active play.                   | Reduces Service Core Health or objective integrity. |

Queued and rejected requests are still requests. Components transform them; they do not vanish without an event. In Level 3 Boundary Check, malformed requests rejected by Validation Gate may terminate locally as a visible boundary reject metric before Dead Letter Trap unlocks. After Dead Letter Trap unlocks, rejected work should follow a `reject.out` route to quarantine instead of using the local boundary reject outcome.

## Component Contracts

### API Gateway

| Field            | Contract                                                   |
| ---------------- | ---------------------------------------------------------- |
| Game verb        | Accept.                                                    |
| Software concept | Ingress/API boundary.                                      |
| Standalone value | No. It creates playable ingress only with downstream work. |
| Dependency       | Incident Portal upstream and reachable downstream route.   |
| Helps            | Validation Gate, Load Balancer Gate, Request Processor.    |
| Failure mode     | Traffic cannot enter a valid system route.                 |

### Request Processor

| Field            | Contract                                                             |
| ---------------- | -------------------------------------------------------------------- |
| Game verb        | Process.                                                             |
| Software concept | Processor pool / request processing capacity.                        |
| Standalone value | Yes, for low or steady traffic once reachable.                       |
| Dependency       | Must be reachable from entry and lead to Service Core or downstream. |
| Helps            | Request Queue, Load Balancer Gate, Cache Kiosk, Validation Gate.     |
| Failure mode     | Burst or heavy traffic exceeds throughput.                           |

Behavior:

1. Claims one compatible request when off cooldown.
2. Spends deterministic work on that request.
3. Resolves the request or emits it downstream according to graph route.
4. Pulls from reachable Request Queue consumers after imminent leaks are handled.
5. Starts cooldown after work.

### Request Queue

| Field            | Contract                                                   |
| ---------------- | ---------------------------------------------------------- |
| Game verb        | Buffer.                                                    |
| Software concept | Finite job queue / buffer.                                 |
| Standalone value | No. It delays pressure but needs consumers.                |
| Dependency       | Reachable downstream Request Processor.                    |
| Helps            | Request Processor by smoothing bursts.                     |
| Failure mode     | No consumer, full buffer, or processors too slow to drain. |

Behavior:

1. Queue does not resolve requests.
2. Queue can ingest only if a reachable Request Processor consumer exists.
3. Ingested requests stop edge movement and keep their threat traits.
4. Connected processors pull queued work deterministically.
5. Overflow becomes warning, leak risk, or failure depending on wave contract.

### Load Balancer Gate

| Field            | Contract                                                            |
| ---------------- | ------------------------------------------------------------------- |
| Game verb        | Route.                                                              |
| Software concept | Load balancer / routing policy.                                     |
| Standalone value | No. It needs healthy downstream branches.                           |
| Dependency       | At least two valid downstream request-flow branches.                |
| Helps            | Processors, queues, cache, and validation by distributing pressure. |
| Failure mode     | Routes into weak branch or becomes a no-op.                         |

Behavior:

1. Load Balancer Gate is the first unlocked fanout component.
2. It chooses among compatible downstream edges using deterministic route health.
3. It does not process, slow, or store requests.
4. It emits route decisions as events for rendering and recap metrics.

## Relationship Rules

| Relationship           | Definition                                                                 | Player-facing meaning                                     |
| ---------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------- |
| Directed compatibility | Output port type can connect to target input port type.                    | This edge can carry the intended flow.                    |
| Dependency order       | Component is placed after the required upstream/downstream concept exists. | This part of the architecture can do useful work.         |
| Route position         | Component is reachable on the relevant request path.                       | Traffic can actually reach the component.                 |
| Downstream capacity    | A path after a buffer/router/cache has enough reachable processing.        | The component has somewhere useful to send work.          |
| Support edge           | Non-request edge provides telemetry, insight, or warning context.          | Support improves decisions without carrying main traffic. |
| Missing consumer       | Buffer or producer has no reachable component that can drain its output.   | Work piles up instead of getting resolved.                |
| Unsupported fanout     | Multiple request-flow outputs exist without a routing component.           | Spaghetti routing is blocked until taught.                |
| Request-flow cycle     | A request path loops back to an earlier node.                              | Retry loops are locked until intentionally introduced.    |

Ports and edges are first-class gameplay state. Connections are not inferred from road coverage, range overlap, or route influence in the active graph model.

## Pressure And Warnings

Graph warnings are gameplay feedback, not decoration.

Current warning sources:

- Missing entry-to-core route.
- Invalid edge type.
- Queue backpressure or overflow risk.
- Unsupported fanout.
- Request-flow cycle.
- Weak downstream branch.
- Cache without miss path.
- Validation missing before malformed pressure.
- Durable Vault exposed to unsafe writes.
- Observability missing before hidden pressure.

Warning severity and wave-start gating live in `graph-contract.md`.

## Level 1 Learning Contract

| Wave               | Pressure                        | Expected player action                                        | Software law                                    |
| ------------------ | ------------------------------- | ------------------------------------------------------------- | ----------------------------------------------- |
| First Request Path | Missing or incomplete route     | Connect Incident Portal, API Gateway, Processor, Service Core | Systems need explicit request paths.            |
| Basic Load         | Normal requests reach processor | Keep Request Processor on the active path                     | Throughput is capacity on the path demand uses. |

The player should be able to answer after Level 1:

- Which route requests used.
- Why the wave could or could not start.
- Which component processed a request.
- Whether failure came from missing route, overload, invalid edge, or insufficient throughput.

## Level 2 Learning Contract

| Wave        | Pressure                             | Expected player action                              | Software law                                         |
| ----------- | ------------------------------------ | --------------------------------------------------- | ---------------------------------------------------- |
| Small Burst | Fast grouped requests create backlog | Add Request Queue with reachable processor consumer | Queues smooth bursts only when consumers drain them. |

The player should be able to answer after Level 2:

- Which component buffered a request.
- Why a queue alone did not help.
- Whether failure came from missing consumer, backlog, overflow, or insufficient throughput.

## Post-Foundation Component Gate

Documented component contracts do not make every component part of the first playable. After SG005, add a component only when a level creates pressure that needs it.

Before adding a component, define:

1. The threat trait or graph pressure it answers.
2. Its game verb.
3. Its ports and allowed upstream/downstream types.
4. Whether it can solve pressure alone or depends on another component.
5. Its deterministic state machine.
6. Its failure mode.
7. Its visual effect without generic attack language.
8. Its recap software law.
9. Its tests.

Preferred post-foundation unlock order:

| Order | Component            | Unlock reason                                                     |
| ----: | -------------------- | ----------------------------------------------------------------- |
|     1 | Request Queue        | Burst pressure needs buffering before a reachable processor.      |
|     2 | Validation Gate      | Malformed traffic wastes processor/cache/database capacity.       |
|     3 | Cache Kiosk          | Repeated hot traffic creates avoidable repeated work.             |
|     4 | Load Balancer Gate   | Healthy fanout matters after one path is understood.              |
|     5 | Observability Beacon | Hidden traits or unclear route risk need visibility.              |
|     6 | Durable Vault        | State pressure creates corruption, loss, or duplicate-write risk. |
|     7 | Dead Letter Trap     | Poison or rejected work needs isolation.                          |

## Change Checklist

Before changing gameplay behavior:

- Update `graph-contract.md` when graph validity, ports, traversal, or warnings change.
- Update `graph-editor.md` when camera or graph authoring changes.
- Update this contract for entity state machines and tick order.
- Update runtime content if ids, values, waves, or descriptions change.
- Add or update focused simulator/content tests for rule changes.
- Update Phaser visual contract tests or smoke coverage when effects change.
- Update HUD copy/tooltips when player-facing meaning changes.
- Run the smallest verification that proves the changed contract.
