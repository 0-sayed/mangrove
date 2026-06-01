# Threat Catalog

Threats are enemy behaviors and wave pressures that force the player to build a better software system.

Runtime source for the current slice:

- `src/content/traffic-surge-level.ts`

## First-Slice Enemies

| Enemy          | Id               | Health | Speed | Leak damage | Reward | Traits                   | Debut       |
| -------------- | ---------------- | -----: | ----: | ----------: | -----: | ------------------------ | ----------- |
| Request Runner | `request-runner` |      3 |  0.25 |           1 |      2 | `normal-request`         | Normal Flow |
| Burst Swarm    | `burst-swarm`    |      1 |  0.32 |           1 |      1 | `burst-traffic`, `swarm` | Burst Surge |
| Heavy Payload  | `heavy-payload`  |      8 |  0.14 |           3 |      5 | `large-job`, `heavy`     | Hot Shard   |

## Threat Roles

| Threat               | Pressure shape                   | What it punishes                             | Expected answer                             | Software lesson                                              |
| -------------------- | -------------------------------- | -------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------ |
| Request Runner       | Basic steady traffic             | No processor near the road                   | Request Processor                           | Throughput needs capacity close to demand.                   |
| Burst Swarm          | Many fast, low-health enemies    | Single-target processing without buffer time | Request Queue connected to nearby Processor | A queue smooths bursts only when consumers can pull from it. |
| Heavy Payload        | Few slow, high-health enemies    | Weak sustained processing and late reactions | Processor coverage before the core          | Expensive work needs enough service capacity.                |
| Relief-lane pressure | Traffic appears on `road-relief` | One-lane defenses and blind routing          | Load Balancer Gate plus downstream coverage | Balancing only works if targets are healthy.                 |

## Threat Design Rules

- Enemies move continuously by path progress; they are not lifecycle stages.
- A threat must be readable from movement, count, health, route, or visible trait.
- The player should see why a leak happened: no coverage, no buffer, overloaded route, or insufficient capacity.
- A new threat should debut alone or with familiar enemies before it is mixed into harder waves.
- If a threat requires a specific answer, preview that pressure before the wave starts.
- Do not add hidden resistances or invisible counters in the first playable slice.

## Asset Targets

| Threat         | Runtime asset target   |
| -------------- | ---------------------- |
| Request Runner | `enemy-request-runner` |
| Burst Swarm    | `enemy-burst-swarm`    |
| Heavy Payload  | `enemy-heavy-payload`  |

Resolved, leak, and health-loss effects should stay readable separately from enemy sprites.

## Future Threat Ideas

| Threat            | Battlefield behavior                                            | Component answer     | Software concept                   |
| ----------------- | --------------------------------------------------------------- | -------------------- | ---------------------------------- |
| Malformed Glitch  | Looks like normal traffic but wastes processing unless filtered | Validation Gate      | Input validation at boundaries     |
| Duplicate Request | Splits into duplicate enemies unless neutralized                | Idempotency Guard    | Idempotent writes and request keys |
| Poison Job        | Cannot be processed safely by normal processors                 | Dead Letter Trap     | Isolation and dead-letter queues   |
| Hidden Spike      | Conceals count or trait until near the core                     | Observability Beacon | Telemetry and early warning        |
| Hot Key Rush      | Repeated same-pattern enemies arrive in clusters                | Cache Kiosk          | Cache hot paths, watch staleness   |

Future threats should be promoted only when their counter creates a visible, testable mechanic.
