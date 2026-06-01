# Threat Catalog

Threats are request traits and wave pressures that force the player to build a better software system.

Runtime source files still describe the TD007 road/pad prototype until SG implementation tasks replace them. Active threat design is graph-native.

## Graph-Native Threat Traits

| Threat           | Trait             | Movement                                                | Component effect                                               | Required counter                                     | Warning metric                                       | Failure result                                            |
| ---------------- | ----------------- | ------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------- |
| Request Runner   | `normal-request`  | Traverses the first valid request-flow route.           | Request Processor spends work and resolves it.                 | API Gateway, Request Processor, Service Core route.  | Missing route, unresolved traffic near core.         | Service Core Health leak.                                 |
| Burst Swarm      | `burst`           | Many requests spawn close together on the same route.   | Queue stores temporarily; Processor drains.                    | Request Queue with reachable Request Processor.      | Backlog depth, queue capacity, processor drain rate. | Overflow, leak, or pressure spike.                        |
| Heavy Payload    | `large-job`       | Slow request with high work requirement.                | Processor spends multiple ticks; routing can distribute load.  | More processing capacity or healthier route.         | Work remaining near Service Core.                    | High-damage leak or delayed backlog.                      |
| Malformed Glitch | `malformed`       | Looks like normal traffic until inspected or validated. | Validation Gate rejects it at the boundary before costly work. | Validation Gate before expensive work.               | Malformed share, rejected count, wasted work.        | Capacity waste, unsafe pass-through, possible corruption. |
| Hot Key Rush     | `hot-key`         | Repeated similar requests follow a hot path.            | Cache Kiosk resolves hits and sends misses downstream.         | Cache Kiosk with valid miss path.                    | Repeated-key count, cache miss route status.         | Processor overload or stale-cache warning.                |
| Branch Flood     | `branch-pressure` | Pressure concentrates on one downstream path.           | Load Balancer Gate chooses among healthy branches.             | Load Balancer Gate plus healthy downstream capacity. | Branch health difference, weak-route warning.        | Overloaded branch leaks while other capacity idles.       |
| Hidden Spike     | `hidden`          | Count, trait, or route risk is unclear until revealed.  | Observability Beacon exposes hidden trait or weak route.       | Observability Beacon support edge.                   | Unknown trait count, blind route risk.               | Surprise overload or unexplained leak.                    |
| Duplicate Write  | `duplicate-write` | Multiple copies attempt state-changing work.            | Durable Vault and validation/idempotency absorb duplicates.    | Protected write path to Durable Vault.               | Duplicate-key count, unsafe write route.             | Data integrity damage or repeated side effects.           |
| Poison Job       | `poison`          | Unsafe request should not be processed normally.        | Validation or queue reject sends it to Dead Letter Trap.       | Dead Letter Trap fed by `reject.out`.                | Poison in main path, missing quarantine.             | System damage, blocked queue, or repeated failure.        |

## Threat Design Rules

- A threat must be readable from route, count, trait icon, warning, component reaction, or recap metric.
- A threat must have at least one deterministic counter.
- The player should see why a failure happened: missing route, invalid edge, no consumer, overload, weak branch, missing validation, hidden risk, corrupt write, or no quarantine.
- In Level 3 Boundary Check, malformed requests rejected by Validation Gate are consumed as a visible boundary reject metric; they do not require `reject.out` routing until Dead Letter Trap unlocks in Level 8.
- After Dead Letter Trap unlocks, `reject.out` should feed quarantine instead of silently consuming rejected work.
- A new trait should debut alone or with familiar traits before it is mixed into harder waves.
- If a threat requires a specific answer, preview that pressure before the wave starts.
- Do not add hidden resistances or invisible counters in the first graph playable.

## Asset Targets

| Threat           | Runtime asset target     |
| ---------------- | ------------------------ |
| Request Runner   | `enemy-request-runner`   |
| Burst Swarm      | `enemy-burst-swarm`      |
| Heavy Payload    | `enemy-heavy-payload`    |
| Malformed Glitch | `enemy-malformed-glitch` |
| Hot Key Rush     | `enemy-hot-key-rush`     |
| Hidden Spike     | `enemy-hidden-spike`     |
| Duplicate Write  | `enemy-duplicate-write`  |
| Poison Job       | `enemy-poison-job`       |

Resolved, leak, corruption, quarantine, and health-loss effects should stay readable separately from enemy sprites.

## Promotion Rule

Future threats should be promoted only when their counter creates a visible, testable graph mechanic.
