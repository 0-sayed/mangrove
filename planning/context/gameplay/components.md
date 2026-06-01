# Software Components

Buildable items are software concepts expressed as tower-defense defenses. They should not become generic towers with software names.

Runtime source for the current slice:

- `src/content/software-components.ts`
- `src/content/traffic-surge-level.ts`

Exact interaction rules, target priority, state machines, and gameplay constants live in `mechanics-contract.md`.

## First-Slice Components

| Component          | Id                   | Cost | Range | Runtime behavior                                                         | Role       | Game verb | Software concept                            |
| ------------------ | -------------------- | ---: | ----: | ------------------------------------------------------------------------ | ---------- | --------- | ------------------------------------------- |
| Request Processor  | `request-processor`  |   30 |   2.6 | 3 work every 12 ticks                                                    | processing | Process   | Processor pool / request processor capacity |
| Request Queue      | `request-queue`      |   25 |   2.2 | Buffers up to 3 connected requests so processors can consume queued work | control    | Buffer    | Job queue / finite buffer                   |
| Load Balancer Gate | `load-balancer-gate` |   35 |   2.8 | Routes new traffic at covered forks toward healthier downstream capacity | routing    | Route     | Load balancer / routing policy              |

## Component Mechanisms

| Component          | What it does in play                                                                                                                                | What it must communicate                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Request Processor  | Claims one enemy in range, spends work capacity, and resolves it when enough work is applied.                                                       | Throughput comes from capacity near demand.                |
| Request Queue      | Holds up to 3 active enemies only when it overlaps processor coverage; connected processors pull queued work after imminent live leaks are handled. | Queues need consumers, and every buffer is finite.         |
| Load Balancer Gate | Reroutes eligible traffic at a fork toward healthier downstream coverage.                                                                           | Distribution helps only when the destination has capacity. |

## Component Dependency Matrix

Components can be placed independently, but not every component creates value alone. This is the main software-engineering lesson: infrastructure only helps when the downstream system can use it.

| Component          | Can solve traffic alone?    | Depends on                                        | Helps                             | Failure mode                                                              |
| ------------------ | --------------------------- | ------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------- |
| Request Processor  | Yes, for low/steady traffic | Road coverage near demand                         | Request Queue, Load Balancer Gate | Throughput is overwhelmed by bursts or heavy work.                        |
| Request Queue      | No, it delays work          | Overlapping Request Processor coverage            | Request Processor                 | Buffered traffic becomes backlog or overflow if no processor consumes it. |
| Load Balancer Gate | No, it redirects work       | Healthy downstream coverage on at least one route | Request Processor, Request Queue  | Traffic is routed into weak lanes or distribution has no useful effect.   |

## Build Order Logic

The first slice should teach this order:

1. Place processing capacity where demand travels.
2. Add buffering when demand arrives faster than processors can handle.
3. Add routing only after both possible destinations have enough health or coverage to receive traffic.

Future architecture components should follow the same rule:

| Future component       | Should appear after                            | Why                                                                            |
| ---------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------ |
| API / Ingress Gate     | Processor or Validation Gate                   | Accepting traffic before there is capacity creates leaks.                      |
| Queue / Broker variant | Processor                                      | A queue without consumers is just stored pressure.                             |
| Cache Kiosk            | Repeated traffic source and processor pressure | Caching only matters when repeated work is visible.                            |
| Durable Vault / DB     | Protected write path                           | Storage should be introduced when state can be lost, duplicated, or corrupted. |
| Observability Beacon   | Hidden or ambiguous threat                     | Visibility should answer uncertainty, not decorate the board.                  |

## Threat Coverage Matrix

| Threat               | Primary answer             | Support answer                                | Failure if missing                                               |
| -------------------- | -------------------------- | --------------------------------------------- | ---------------------------------------------------------------- |
| Request Runner       | Request Processor          | Queue near processor if volume rises          | Normal traffic leaks through uncovered roads.                    |
| Burst Swarm          | Request Queue              | Processor coverage around the buffer window   | Small enemies outrun single-target throughput.                   |
| Heavy Payload        | Request Processor coverage | Load Balancer Gate when route pressure splits | Slow expensive work reaches the core with high leak damage.      |
| Uneven lane pressure | Load Balancer Gate         | Coverage on both downstream lanes             | Routing moves traffic into weak coverage or does nothing useful. |

## Visual Contract

| Component          | Use                                                                         | Avoid                                      |
| ------------------ | --------------------------------------------------------------------------- | ------------------------------------------ |
| Request Processor  | Claim arcs, processing pulse, completion ack                                | Direct-attack rays or weapon language      |
| Request Queue      | Amber queue slots, buffer pulse, missing-consumer warning, overflow warning | Damage flashes or direct-attack lines      |
| Load Balancer Gate | Fork marker, route arrow, lane health cue                                   | Attack lines that hide why routing changed |

## Connection Rules

| Connection       | Meaning                                                              |
| ---------------- | -------------------------------------------------------------------- |
| Coverage overlap | Processor and Queue influence the same road segment.                 |
| Buffer window    | Queue holds traffic for connected processors to consume.             |
| Missing consumer | Queue has coverage but no overlapping processor to pull the work.    |
| Route influence  | Load Balancer Gate changes fork choice based on downstream coverage. |
| Weak coverage    | A road segment or route has too little useful capacity.              |
| Overload warning | Queue capacity is full or pressure exceeds local defenses.           |

## Expansion Slots

Add new components only when a level has a threat that needs them.

| Candidate            | Game verb  | Threat it should answer                                 | First useful level                |
| -------------------- | ---------- | ------------------------------------------------------- | --------------------------------- |
| Validation Gate      | Filter     | Malformed or poison traffic wasting processor capacity  | Validation Checkpoint             |
| Cache Kiosk          | Accelerate | Repeated hot traffic overwhelming normal throughput     | Cache Kiosk                       |
| Observability Beacon | Reveal     | Hidden traits, weak coverage, or route risk             | Any level that hides enemy intent |
| Durable Vault        | Protect    | State corruption, duplicate writes, or storage pressure | Durable Vault                     |

## Authoring Checklist

Before adding a component:

- Name the threat it answers.
- Name the player-visible verb.
- Define the deterministic simulator behavior.
- Define the visual effect without using generic attack language.
- Add a HUD one-liner for game job and a separate software shadow.
