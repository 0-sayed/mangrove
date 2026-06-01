# System Graph Contract

This file owns the active graph-first gameplay contract for Production Town.

The player builds a software architecture on a 2D board. Components are nodes, ports are connection points, directed edges are dependencies, and requests traverse the graph the player built.

## Core Objects

| Object              | Contract                                                                 |
| ------------------- | ------------------------------------------------------------------------ |
| Incident Portal     | Entry node that emits requests, incidents, and attackers.                |
| Component Node      | Buildable software component placed on a grid cell.                      |
| Port                | Named input or output connection point on a node border.                 |
| Directed Edge       | Player-authored connection from one output port to one compatible input. |
| Request             | Moving entity that traverses graph edges and is transformed by nodes.    |
| Threat Trait        | Request property that changes behavior, risk, or required counter.       |
| Protected Objective | Terminal asset such as Service Core or Durable Vault.                    |
| Graph Warning       | Hard block, invalid state, risky state, or info surfaced before waves.   |
| Graph Preview       | Derived route and warning view for build, connect, hover, and selection. |
| Graph Editor State  | Build, connect, inspect, pan, hover, selection, and preview intent.      |

## Graph Node Fields

| Field           | Purpose                                                  |
| --------------- | -------------------------------------------------------- |
| `id`            | Stable authored or runtime node id.                      |
| `componentType` | Component definition id or objective component identity. |
| `position`      | Grid cell or board coordinate.                           |
| `size`          | Grid footprint for hit testing and layout.               |

Incident Portal and Service Core are graph nodes, but they are authored objectives rather than normal purchased components.

Authored ports live in `GraphDef.ports`, not on graph nodes. Runtime node state such as idle, active, saturated, blocked, or warning belongs in simulator snapshots and preview results.

Graph nodes own instance identity and layout only. Component behavior, ports, dependencies, stats, capacities, prerequisites, and deterministic effects come from `ComponentDef` plus simulator mechanics. If upgrade or modifier overrides are later needed, they must be explicit override fields with deterministic validation instead of ad hoc node behavior.

## Port Fields

| Field       | Purpose                                                        |
| ----------- | -------------------------------------------------------------- |
| `id`        | Stable port id unique within its owning node.                  |
| `nodeId`    | Owning graph node id.                                          |
| `type`      | Compatibility type, such as `request.out` or `reject.in`.      |
| `direction` | `input` or `output`.                                           |
| `side`      | Visual side of the node border.                                |
| `capacity`  | Optional edge count or traffic limit.                          |
| `label`     | Short inspect/tooltip name; may reuse names across components. |

## Edge Fields

| Field        | Purpose                                   |
| ------------ | ----------------------------------------- |
| `id`         | Stable edge id unique within the graph.   |
| `fromNodeId` | Owning node for the output endpoint.      |
| `fromPortId` | Output port id scoped to `fromNodeId`.    |
| `toNodeId`   | Owning node for the input endpoint.       |
| `toPortId`   | Input port id scoped to `toNodeId`.       |
| `edgeType`   | Request-flow, support, or telemetry edge. |

Initial port types:

| Port type       | Meaning                                                       |
| --------------- | ------------------------------------------------------------- |
| `request.in`    | Accepts normal request traffic.                               |
| `request.out`   | Emits normal request traffic.                                 |
| `reject.out`    | Emits rejected, malformed, poison, or unsafe traffic.         |
| `reject.in`     | Accepts rejected work for quarantine or dead letter.          |
| `hit.out`       | Emits cache hits or already-satisfied requests.               |
| `miss.out`      | Emits cache misses that need downstream work.                 |
| `write.out`     | Emits protected state-changing work.                          |
| `write.in`      | Accepts state-changing write work.                            |
| `read.out`      | Emits read work that needs durable state.                     |
| `read.in`       | Accepts read work.                                            |
| `ack.out`       | Emits successful completion or acknowledgement.               |
| `ack.in`        | Accepts successful completion or acknowledgement.             |
| `telemetry.out` | Emits monitoring or support signal.                           |
| `telemetry.in`  | Accepts monitoring or support signal.                         |
| `insight.out`   | Emits derived revealed-information events; not edge-routable. |

Initial port compatibility:

| Output type     | Compatible input           |
| --------------- | -------------------------- |
| `request.out`   | `request.in`               |
| `hit.out`       | `request.in`               |
| `miss.out`      | `request.in`, `read.in`    |
| `reject.out`    | `reject.in`                |
| `write.out`     | `write.in`                 |
| `read.out`      | `read.in`                  |
| `ack.out`       | `ack.in`                   |
| `telemetry.out` | `telemetry.in`             |
| `insight.out`   | None; derives HUD warnings |

## Edge Rules

- Edges are directed.
- Edges connect one output port to one compatible input port.
- Request-flow edges and support/telemetry edges are visually distinct.
- Invalid links are rejected or shown with a blocking reason before wave start.
- Disconnected components may exist only when their isolation is meaningful and visible.
- Removing a node removes its owned edges and recalculates warnings deterministically.
- `insight.out` does not create authored graph edges. Observability and analysis components emit derived insight events that HUD and graph-warning systems render from preview/simulator output.

## Compatibility Matrix

| From                 | Allowed downstream                                                                                | Required condition                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Incident Portal      | API Gateway                                                                                       | Always required for a playable route.                                       |
| API Gateway          | Validation Gate, Load Balancer Gate, Request Queue, Request Processor, Cache Kiosk                | Must eventually reach Processor or Service Core through a valid path.       |
| Validation Gate      | Cache Kiosk, Request Queue, Request Processor, Load Balancer Gate; Dead Letter Trap once unlocked | `reject.out` may only connect to Dead Letter Trap after quarantine unlocks. |
| Load Balancer Gate   | Validation Gate, Cache Kiosk, Request Queue, Request Processor                                    | Needs at least two valid downstream branches.                               |
| Request Queue        | Request Processor; Dead Letter Trap once unlocked                                                 | Needs at least one reachable Processor consumer.                            |
| Cache Kiosk          | Request Processor, Durable Vault, Service Core                                                    | `miss.out` must reach Processor or Durable Vault.                           |
| Request Processor    | Durable Vault, Service Core                                                                       | Needed before queues/caches can prove value.                                |
| Durable Vault        | Service Core                                                                                      | Requires validated/protected write path once corruption unlocks.            |
| Observability Beacon | No request-flow downstream initially                                                              | Uses telemetry/support edges only.                                          |
| Dead Letter Trap     | No downstream initially                                                                           | Retry edges stay locked until retry-loop mechanics exist.                   |
| Service Core         | None                                                                                              | Terminal objective.                                                         |

## Dependency Matrix

| Component            | Prerequisite                                | Invalid or missing state                              |
| -------------------- | ------------------------------------------- | ----------------------------------------------------- |
| API Gateway          | Entry route exists                          | No playable ingress.                                  |
| Request Processor    | Reachable from entry                        | Traffic reaches objective unresolved.                 |
| Request Queue        | Downstream reachable Request Processor      | Backlog, overflow, or no consumer.                    |
| Load Balancer Gate   | Two or more healthy downstream routes       | Routes into weak branch or becomes a no-op.           |
| Validation Gate      | Boundary before costly work                 | Bad traffic wastes processor/cache/database capacity. |
| Cache Kiosk          | Repeated traffic plus miss path             | Decorative cache, stale cache, or blocked misses.     |
| Observability Beacon | Hidden or ambiguous threat exists           | Decorative visibility.                                |
| Durable Vault        | Validated/protected write path              | Duplicate or corrupt write failure.                   |
| Dead Letter Trap     | Validation, Queue, or other reject producer | Unused quarantine.                                    |
| Service Core         | At least one valid route from entry         | Wave start blocked.                                   |

## Valid Route Rules

Minimum valid graph for the first graph level:

1. Incident Portal.
2. API Gateway.
3. Request Processor.
4. Service Core.

A wave can start only when the authored level's required directed request-flow route exists. For Level 1, that route must pass through API Gateway and Request Processor before Service Core.

Hard blocks:

- No Incident Portal.
- No Service Core.
- No directed entry-to-core route.
- Missing required node for the authored level's minimum route.
- Invalid edge on a required route.
- Missing required downstream consumer for a component on an active request-flow route.
- Unsupported fanout.
- Request-flow cycle before retry loops are unlocked.

Warnings:

- Disconnected useful component.
- Queue backpressure or overflow risk while a reachable consumer exists.
- Cache with no miss path.
- Load Balancer Gate branch weaker than expected.
- Observability support edge with no hidden or ambiguous threat.
- Durable Vault exposed to unvalidated writes after state threats unlock.

## Cycle And Fanout Policy

- Request-flow cycles are disallowed until retry-loop mechanics intentionally unlock.
- Fanout is allowed only through Load Balancer Gate at first.
- Support/telemetry edges may use separate compatibility rules, but they cannot create request traversal routes.
- Retry, dead-letter replay, and circuit-breaker loops are future mechanics, not silent exceptions.

## Warning Severities

| Severity   | Meaning                                                      | Wave start                    |
| ---------- | ------------------------------------------------------------ | ----------------------------- |
| Hard block | The graph cannot run fairly or deterministically.            | Blocked                       |
| Invalid    | A concrete edge, dependency, or route is wrong.              | Blocked if on required route. |
| Risky      | The graph can run but likely fails under previewed pressure. | Allowed                       |
| Info       | Teaching, hint, or optional improvement.                     | Allowed                       |

## Deterministic Traversal Rules

1. Requests spawn at Incident Portal output ports according to wave schedules.
2. A request chooses a directed outgoing edge by authored route rule or deterministic component policy.
3. A request moves along an edge by tick-based progress.
4. On node arrival, the node effect may resolve, reject, buffer, route, reveal, store, duplicate, corrupt, leak, or continue the request.
5. If multiple valid outgoing edges exist, only a routing component may choose among them.
6. If no valid outgoing edge exists before a terminal objective, the request becomes blocked or leaks according to the node contract.
7. Terminal arrival at Service Core resolves success or leak based on request state and threat trait.

## Component Effect Hooks

| Hook        | Purpose                                                |
| ----------- | ------------------------------------------------------ |
| `onEnter`   | Validate, reject, reveal, enqueue, or transform.       |
| `onTick`    | Spend processing, drain queue, cooldown, or timeout.   |
| `onExit`    | Pick next edge, emit support signal, or record metric. |
| `onResolve` | Award budget, update health, produce recap metrics.    |
| `onFail`    | Leak, corrupt, backlog, quarantine, or alert.          |

Effects must live in the simulator. Phaser and React render the resulting snapshot and events.

## Content Validation Requirements

Schema/content validation must catch:

- Duplicate node ids, edge ids, or port ids within the same owning node.
- Missing referenced endpoint node or node-scoped port.
- Input-to-input or output-to-output edges.
- Incompatible port types.
- Missing entry or objective.
- Unsupported request-flow cycles.
- Unsupported fanout.
- Malformed component dependency references in authored content, such as unknown component ids or dependency ids.
- Wave references to unknown portals, threats, components, or objectives.

Preview and wave-start validation, not schema/content loading, must catch a missing authored minimum route for playable levels. This lets Level 1 start from a deliberately broken graph while still blocking wave start until the player connects the required route.

Component dependency violations caused by the current graph shape must also stay in preview and wave-start validation. Hard-block dependency failures block start when they affect required request-flow routes; risky or teachable states remain loadable so the UI can surface the intended warning severity.
