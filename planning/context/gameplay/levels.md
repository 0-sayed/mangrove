# Level Roadmap

Levels teach software engineering through repeated tower-defense laws. Each level should introduce one new pressure, give the player a fair answer, then remix that answer later.

## Current First Playable

### Level 1: Traffic Surge At The Gate

Runtime id: `traffic-surge-at-the-gate`

Purpose:

- Prove the game reads as tower defense.
- Teach throughput, buffering, and distribution through visible pressure.
- Keep backend concepts as mechanic shadows, not as a literal pipeline board.

Map:

| Element           | Runtime id                      | Purpose                                          |
| ----------------- | ------------------------------- | ------------------------------------------------ |
| Map               | `map-traffic-surge-at-the-gate` | 16 by 10 battlefield                             |
| Incident Portal   | `incident-portal-1`             | Enemy spawn point                                |
| Service Core      | `service-core`                  | Protected objective                              |
| Main road         | `road-main`                     | Primary route from portal to core                |
| Relief road       | `road-relief`                   | Alternate route for fork pressure                |
| Processor pad     | `pad-processor-a`               | Early build choice near first bend               |
| Queue pad         | `pad-queue-a`                   | Buffer synergy overlapping processor coverage    |
| Load balancer pad | `pad-load-balancer-a`           | Fork/routing decision point                      |
| Service core pad  | `pad-service-core-a`            | Late defense choice near the protected objective |

Starting state:

| Meter               | Value |
| ------------------- | ----: |
| Service Core Health |    20 |
| Build Budget        |    60 |
| Pressure            |     0 |

Geometry:

| Runtime id            | Position or length |
| --------------------- | ------------------ |
| `incident-portal-1`   | `(0, 5)`           |
| `service-core`        | `(15, 6)`          |
| `road-main`           | length `17.07`     |
| `road-relief`         | length `16.6`      |
| `pad-processor-a`     | `(4, 2)`           |
| `pad-queue-a`         | `(5, 4)`           |
| `pad-load-balancer-a` | `(8, 5)`           |
| `pad-service-core-a`  | `(13, 4)`          |

All first-slice pads currently allow `processor`, `queue`, and `load-balancer` so the level can test flexible tower-defense decisions before pad restrictions harden.

Learning arc:

| Wave        | Unlock/pressure                             | Intended player realization                                       |
| ----------- | ------------------------------------------- | ----------------------------------------------------------------- |
| Normal Flow | Request Processor against basic traffic     | Processing capacity resolves normal demand.                       |
| Burst Surge | Request Queue against swarm pressure        | Buffers buy time only when connected processors consume the work. |
| Hot Shard   | Load Balancer Gate and relief-lane pressure | Distribution helps only with healthy downstream capacity.         |

## Near-Term Level Candidates

| Level                 | New pressure                                   | New answer                  | Software law                                               |
| --------------------- | ---------------------------------------------- | --------------------------- | ---------------------------------------------------------- |
| Validation Checkpoint | Malformed traffic wastes capacity              | Validation Gate             | Validate at boundaries before expensive work.              |
| Cache Kiosk           | Repeated hot traffic overloads processors      | Cache Kiosk                 | Caches protect hot paths but introduce freshness risk.     |
| Durable Vault         | State pressure threatens a secondary objective | Durable Vault / constraints | Durable state needs consistency and protected write paths. |

## Campaign Rules

- A level is ready for the roadmap only when it has a named threat, a named component answer, and a post-wave law.
- A level is ready for implementation only when new or changed behavior is captured in `mechanics-contract.md`.
- Do not add framework branding as combat before it has a mechanic.
- Avoid more than one new component family per level unless the level is explicitly a recap/remix.
- Reuse old laws under new pressure so the game feels cumulative instead of like isolated lessons.
