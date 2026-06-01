# Software Components

Buildable items are software concepts expressed as graph nodes. They should not become generic towers with software names.

Runtime source files still describe the TD007 road/pad prototype until SG implementation tasks replace them. Active component design lives here and in `graph-contract.md`.

Exact traversal, warning, and state-machine rules live in `mechanics-contract.md`.

## Graph Node Catalog

| Component            | Type                | Ports                                                    | Allowed upstream                                                             | Allowed downstream                                                                  | Prerequisite                            | Effect                                                     | Failure mode                                                 | Unlock level          |
| -------------------- | ------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------ | --------------------- |
| Incident Portal      | Entry               | `request.out`                                            | None                                                                         | API Gateway                                                                         | Authored by level                       | Emits wave requests and threat traits.                     | No playable ingress if missing.                              | First Request Path    |
| API Gateway          | Ingress / boundary  | `request.in`, `request.out`                              | Incident Portal                                                              | Validation Gate, Load Balancer Gate, Request Queue, Request Processor, Cache Kiosk  | Entry route exists                      | Accepts traffic into the player-built system.              | No valid entry route or traffic reaches core unresolved.     | First Request Path    |
| Request Processor    | Worker              | `request.in`, `request.out`, `write.out`, `ack.out`      | API Gateway, Validation Gate, Load Balancer Gate, Request Queue, Cache Kiosk | Durable Vault, Service Core                                                         | Reachable from entry                    | Spends deterministic work to resolve or advance requests.  | Throughput overwhelmed by burst or heavy work.               | First Request Path    |
| Service Core         | Protected objective | `request.in`, `ack.in`                                   | Request Processor, Cache Kiosk, Durable Vault                                | None                                                                                | At least one valid route from entry     | Terminal objective; receives safe resolved traffic.        | Harmful or unresolved requests leak health/trust.            | First Request Path    |
| Request Queue        | Buffer              | `request.in`, `request.out`, `reject.out`                | API Gateway, Validation Gate, Load Balancer Gate                             | Request Processor, Dead Letter Trap                                                 | Reachable downstream Request Processor  | Stores burst traffic so processors can drain it.           | Backlog, overflow, or no consumer.                           | Burst Buffer          |
| Validation Gate      | Boundary / filter   | `request.in`, `request.out`, `reject.out`                | API Gateway, Load Balancer Gate                                              | Cache Kiosk, Request Queue, Request Processor, Load Balancer Gate, Dead Letter Trap | Malformed or unsafe pressure introduced | Rejects malformed or poison traffic before expensive work. | Bad traffic wastes downstream capacity or corrupts state.    | Boundary Check        |
| Cache Kiosk          | Cache / shortcut    | `request.in`, `hit.out`, `miss.out`, `read.out`          | API Gateway, Validation Gate, Load Balancer Gate                             | Request Processor, Durable Vault, Service Core                                      | Repeated traffic plus valid miss path   | Resolves repeated hot reads or sends misses downstream.    | Decorative cache, stale result, or blocked miss route.       | Hot Path              |
| Load Balancer Gate   | Router / fanout     | `request.in`, two `request.out` ports (`out-a`, `out-b`) | API Gateway, Validation Gate                                                 | Validation Gate, Cache Kiosk, Request Queue, Request Processor                      | Two or more healthy downstream routes   | Chooses deterministic healthy branch for traffic.          | Routes into weak branch or becomes a no-op.                  | Routing Pressure      |
| Observability Beacon | Support / telemetry | `telemetry.in`, `insight.out`                            | Support edges from components                                                | Derived HUD/graph warning events                                                    | Hidden or ambiguous threat exists       | Reveals hidden traits, weak routes, and risk metrics.      | Decorative visibility; player cannot explain hidden failure. | Visibility Gap        |
| Durable Vault        | State               | `write.in`, `read.in`, `ack.out`                         | Request Processor, Cache Kiosk                                               | Service Core                                                                        | Validated/protected write path          | Persists safe state-changing work.                         | Duplicate or corrupt writes damage integrity.                | Durable State         |
| Dead Letter Trap     | Isolation           | `reject.in`                                              | Validation Gate, Request Queue, future poison producers                      | None initially                                                                      | Reject-producing component exists       | Quarantines unsafe work.                                   | Poison or malformed work keeps circulating or leaks.         | Unsafe Work Isolation |

Support ports are overlay ports, not request traversal routes. When Visibility Gap unlocks, traffic-bearing components may expose `telemetry.out` support ports that connect only to Observability Beacon `telemetry.in`; Observability Beacon `insight.out` emits derived preview/simulator insight events for HUD and graph-warning systems instead of authored graph edges.

## Component Mechanisms

| Component            | What it does in play                                                             | What it must communicate                             |
| -------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------- |
| API Gateway          | Gives traffic an explicit controlled entry into the graph.                       | Every system starts with an ingress boundary.        |
| Request Processor    | Claims compatible requests and spends work until they resolve or continue.       | Throughput must be on the route demand uses.         |
| Request Queue        | Stores active requests only when a consumer can drain them.                      | Queues need consumers, and every buffer is finite.   |
| Validation Gate      | Sends normal requests forward and malformed/poison requests to rejection routes. | Validate before expensive work.                      |
| Cache Kiosk          | Resolves hits quickly and sends misses to real downstream work.                  | Caches help hot paths only with a miss strategy.     |
| Load Balancer Gate   | Enables controlled fanout and chooses a healthy downstream branch.               | Distribution helps only when targets are healthy.    |
| Observability Beacon | Reveals hidden traits, route risk, or missing dependency warnings.               | You cannot operate what you cannot see.              |
| Durable Vault        | Accepts protected writes and produces integrity-sensitive outcomes.              | Durable state needs consistency and safe writes.     |
| Dead Letter Trap     | Holds rejected or poison work away from the main path.                           | Unsafe work should be isolated, not retried blindly. |

## Build Order Logic

The first graph slice should teach this order:

1. Establish a valid route: Incident Portal, API Gateway, Request Processor, Service Core.
2. Add buffering only when burst traffic appears and a processor can drain it.
3. Add validation before malformed work reaches expensive components.
4. Add cache only when repeated traffic and a miss path exist.
5. Add fanout through Load Balancer Gate only when branches are healthy.
6. Add observability when hidden traits or ambiguous route risk appears.
7. Add durable state when writes can be duplicated, corrupted, or lost.
8. Add dead-letter isolation when rejection or poison mechanics exist.

## Threat Coverage Matrix

| Threat trait      | Primary answer                     | Support answer                         | Failure if missing                                                  |
| ----------------- | ---------------------------------- | -------------------------------------- | ------------------------------------------------------------------- |
| `normal-request`  | API Gateway plus Request Processor | Service Core route preview             | Traffic reaches objective unresolved or no wave-start route exists. |
| `burst`           | Request Queue                      | Processor consumer and warning metrics | Backlog overflows or processors cannot drain.                       |
| `malformed`       | Validation Gate                    | Dead Letter Trap                       | Bad input wastes processor/cache/database capacity.                 |
| `hot-key`         | Cache Kiosk                        | Processor miss path                    | Repeated work overwhelms normal throughput.                         |
| `branch-pressure` | Load Balancer Gate                 | Healthy downstream branches            | Traffic concentrates on weak route.                                 |
| `hidden`          | Observability Beacon               | Warning list and route preview         | Player cannot identify the actual risk before failure.              |
| `duplicate-write` | Durable Vault                      | Validation and idempotent processing   | Data integrity damage or repeated side effects.                     |
| `poison`          | Dead Letter Trap                   | Validation Gate or queue reject output | Unsafe work keeps circulating or leaks.                             |

## Visual Contract

| Component            | Use                                                         | Avoid                                   |
| -------------------- | ----------------------------------------------------------- | --------------------------------------- |
| API Gateway          | Clear ingress building, entry port, outbound flow pulse     | Decorative frontend with no graph role  |
| Request Processor    | Processing pulse, queue pull cue, completion ack            | Direct-attack rays or weapon language   |
| Request Queue        | Amber slots, backlog count, consumer link highlight         | Damage flashes or kill effects          |
| Validation Gate      | Split normal/reject ports, red reject path, safe-pass pulse | Hidden filtering with no route feedback |
| Cache Kiosk          | Hit sparkle, miss edge highlight, stale warning             | Magic global speed buff                 |
| Load Balancer Gate   | Branch arrows, route health highlights                      | Unrestricted spaghetti fanout           |
| Observability Beacon | Insight pulses, hidden-trait reveal, warning focus          | Passive decoration                      |
| Durable Vault        | Protected write lock, integrity meter, ack pulse            | Generic health tower                    |
| Dead Letter Trap     | Quarantine slots, poison containment, reject edge highlight | Silent deletion                         |

## Authoring Checklist

Before adding a component:

- Name the threat trait or graph pressure it answers.
- Name the player-visible verb.
- Define ports, allowed upstream, and allowed downstream.
- Define deterministic simulator behavior.
- Define dependency, failure mode, and warning metric.
- Define the visual effect without generic attack language.
- Add a HUD one-liner and a separate software law.
