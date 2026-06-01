# Level Roadmap

Levels teach software engineering through graph scenarios. Each level should introduce one new pressure, give the player a fair graph answer, then remix that answer later.

## Graph-Native Level Ladder

| Level | Scenario              | New pressure                                          | New answer                                         | Required graph idea                             | Software law                                         |
| ----: | --------------------- | ----------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------- |
|     1 | First Request Path    | Missing route and basic request load                  | API Gateway, Request Processor, Service Core route | Valid entry-to-core path                        | Systems need explicit request paths.                 |
|     2 | Burst Buffer          | Many requests arrive faster than one processor drains | Request Queue                                      | Queue with reachable consumer                   | Queues smooth bursts only when consumers drain them. |
|     3 | Boundary Check        | Malformed traffic wastes downstream work              | Validation Gate                                    | Boundary before costly components, reject route | Validate at boundaries before expensive work.        |
|     4 | Hot Path              | Repeated requests overload normal processing          | Cache Kiosk                                        | Hit path plus miss path                         | Caches protect hot paths but need miss handling.     |
|     5 | Routing Pressure      | One route saturates while another has capacity        | Load Balancer Gate                                 | Controlled fanout to healthy branches           | Distribution helps only when targets are healthy.    |
|     6 | Visibility Gap        | Hidden traits or weak routes are unclear              | Observability Beacon                               | Support/telemetry edge and warning reveal       | You cannot operate what you cannot see.              |
|     7 | Durable State         | Writes can duplicate, corrupt, or arrive unsafe       | Durable Vault                                      | Protected write path                            | Durable state needs consistency and safe writes.     |
|     8 | Unsafe Work Isolation | Poison or rejected work should not reenter main flow  | Dead Letter Trap                                   | Quarantine path from `reject.out`               | Unsafe work should be isolated, not retried blindly. |

## Current First Playable Target

### Level 1: First Request Path

Runtime id target: `first-request-path`

Purpose:

- Prove the game reads as a playable software-system graph.
- Teach valid route, basic processing, visible request traversal, and failure from missing architecture.
- Establish camera navigation, grid placement, ports, directed edges, route preview, and warnings.

Minimum authored graph:

| Element           | Runtime id target     | Purpose                                         |
| ----------------- | --------------------- | ----------------------------------------------- |
| Incident Portal   | `incident-portal-1`   | Emits incoming request pressure.                |
| API Gateway       | `api-gateway-1`       | First player-facing ingress boundary.           |
| Request Processor | `request-processor-1` | Resolves normal requests through work capacity. |
| Service Core      | `service-core`        | Protected objective.                            |

Minimum valid route:

`Incident Portal -> API Gateway -> Request Processor -> Service Core`

Starting state:

| Meter               |                                    Target |
| ------------------- | ----------------------------------------: |
| Service Core Health |                                        20 |
| Build Budget        | Enough to place required first components |
| Pressure            |                                         0 |

Learning arc:

| Wave        | Unlock/pressure             | Intended player realization                             |
| ----------- | --------------------------- | ------------------------------------------------------- |
| Route Check | Missing or incomplete route | The system cannot run until the graph has a valid path. |
| Basic Load  | Request Runner traffic      | Processing capacity must be reachable on the path.      |
| Small Burst | Burst pressure              | A queue helps only with a reachable processor consumer. |

## Campaign Rules

- A level is ready for the roadmap only when it has a named threat trait, named component answer, required graph shape, warning metric, and post-wave law.
- A level is ready for implementation only when new or changed behavior is captured in `graph-contract.md` and `mechanics-contract.md`.
- Do not add framework branding as combat before it has a mechanic.
- Avoid more than one new component family per level unless the level is explicitly a recap/remix.
- Reuse old laws under new pressure so the game feels cumulative instead of like isolated lessons.
