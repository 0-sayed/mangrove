# Wave Roadmap

Waves are authored graph pressure scripts. They should be readable before they start and explainable after they end.

Runtime source files still describe the TD007 road/pad prototype until SG implementation tasks replace them. Active wave design is graph-native.

## Wave Grammar

Each wave must define:

| Field                               | Purpose                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| Scenario problem                    | The system-design problem the player must solve.                                      |
| Threat traits                       | Request traits used by the wave.                                                      |
| Required or recommended graph shape | Components and edges expected before or during the wave.                              |
| Component dependency being tested   | The dependency, compatibility, route position, or downstream capacity under pressure. |
| Warning metrics                     | Signals shown before or during the wave.                                              |
| Failure mode                        | What happens when the graph cannot handle the pressure.                               |
| Recap law                           | One software lesson tied to visible outcome.                                          |

## Level 1: First Request Path

| Wave        | Scenario problem                                       | Threat traits                       | Required or recommended graph shape                                   | Dependency tested                         | Warning metrics                                        | Failure mode             | Recap law                                       |
| ----------- | ------------------------------------------------------ | ----------------------------------- | --------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------ | ------------------------ | ----------------------------------------------- |
| Route Check | The system has no complete path.                       | None or preview-only Request Runner | `Incident Portal -> API Gateway -> Request Processor -> Service Core` | Directed route validity                   | Missing route, invalid edge, disconnected node         | Wave start blocked       | Systems need explicit request paths.            |
| Basic Load  | Normal traffic must be processed before reaching core. | `normal-request`                    | Same valid route with Request Processor on path                       | Processor reachable from ingress and core | Unresolved traffic, processor cooldown, near-core risk | Service Core Health leak | Throughput is capacity on the path demand uses. |

## Level 2: Burst Buffer

| Wave        | Scenario problem                                  | Threat traits             | Required or recommended graph shape                    | Dependency tested         | Warning metrics                               | Failure mode              | Recap law                                            |
| ----------- | ------------------------------------------------- | ------------------------- | ------------------------------------------------------ | ------------------------- | --------------------------------------------- | ------------------------- | ---------------------------------------------------- |
| Small Burst | Requests arrive faster than one processor drains. | `normal-request`, `burst` | Add Request Queue before a reachable Request Processor | Queue consumer dependency | Queue depth, backpressure risk, overflow risk | Backlog overflow or leaks | Queues smooth bursts only when consumers drain them. |

## Escalation Shape

| Step | What changes                                                                   | Why it matters                                                  |
| ---: | ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
|    1 | Wave start checks graph validity before spawning pressure.                     | Teaches that architecture shape is gameplay state.              |
|    2 | Basic requests traverse the authored route.                                    | Teaches ports, edges, component effects, and leaks.             |
|    3 | Level 2 burst pressure exceeds simple processing.                              | Teaches queue dependency and finite buffering.                  |
|    4 | Later levels add malformed, hot-key, branch, hidden, state, and poison traits. | Teaches system design as a growing architecture, not new skins. |

## Future Wave Families

| Scenario              | Threat traits                  | Required graph shape                                                | Dependency tested                           | Warning metrics                              | Failure mode                                    | Recap law                                            |
| --------------------- | ------------------------------ | ------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------- |
| Boundary Check        | `malformed`                    | API Gateway -> Validation Gate -> Processor, with reject path later | Validation before expensive work            | Malformed share, rejected count, wasted work | Bad traffic consumes capacity or corrupts state | Validate at boundaries before expensive work.        |
| Hot Path              | `hot-key`                      | Cache Kiosk with hit path and miss path                             | Cache must not block misses                 | Hit rate, miss route, stale warning          | Processor overload or stale cache risk          | Caches protect hot paths but need miss handling.     |
| Routing Pressure      | `branch-pressure`, `large-job` | Load Balancer Gate with two healthy branches                        | Fanout requires healthy downstream capacity | Branch health, weak-route warning            | One branch leaks while another idles            | Distribution helps only when targets are healthy.    |
| Visibility Gap        | `hidden`                       | Observability Beacon support edge                                   | Support edge reveals risk                   | Unknown traits, hidden route risk            | Surprise overload                               | You cannot operate what you cannot see.              |
| Durable State         | `duplicate-write`              | Validated write path to Durable Vault                               | State needs protected writes                | Duplicate count, unsafe write path           | Integrity damage                                | Durable state needs consistency and safe writes.     |
| Unsafe Work Isolation | `poison`                       | Validation or queue reject to Dead Letter Trap                      | Unsafe work needs quarantine                | Poison in main path, missing trap            | Poison blocks or damages main flow              | Unsafe work should be isolated, not retried blindly. |

## Wave Authoring Rules

- Each wave needs a purpose, not only a harder number set.
- Trait debut waves should make the new failure mode visible.
- The preview should name graph risk in game terms: missing route, burst, malformed, hot path, weak branch, hidden risk, unsafe write, poison.
- The expected counter should already exist or be unlocked before the wave punishes the player.
- Recap laws should explain what the player felt, not introduce a lecture before play.
- Keep graph waves deterministic and table-authored.

## Balance Questions To Verify In Play

- Can the player identify the valid route before starting the wave?
- Does the game block wave start for missing route, invalid edge, unsupported fanout, or cycle?
- Do requests visibly traverse edges and node effects?
- Does queue value become obvious only when a processor consumer can drain it?
- Can a player identify whether failure came from missing route, invalid edge, no consumer, overload, weak branch, missing validation, hidden risk, corrupt write, or no quarantine?
- Do simulator behavior, Phaser effects, and HUD explanations match `graph-contract.md` and `mechanics-contract.md`?

## TD007 Prototype Notes

TD007 proved that short deterministic waves, preview text, recap laws, and browser smoke are valuable. Its fixed road, build pad, range preview, coverage overlap, and route influence details are historical prototype evidence, not the active wave model.
