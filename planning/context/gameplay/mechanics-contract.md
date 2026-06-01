# Mechanics Contract

This file is the gameplay behavior source of truth for Production Town.

Use it before changing simulator rules, Phaser effects, HUD explanations, level content, or future component design.

## Purpose

The game teaches software engineering only when the software concept is visible as a tower-defense mechanic.

Every mechanic must answer four questions:

| Question                                | Required answer                                               |
| --------------------------------------- | ------------------------------------------------------------- |
| What battlefield pressure exists?       | A visible enemy, route, leak, overload, or uncertainty.       |
| What component changes the outcome?     | A buildable component with a clear game verb.                 |
| What relationship makes it useful?      | Range, queue window, route influence, support, or dependency. |
| What software law does the player feel? | A post-wave or inspectable statement tied to the outcome.     |

If a concept cannot answer all four, it stays out of the active slice.

## Source Ownership

| File                                 | Owns                                                                                                 |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `mechanics-contract.md`              | Entity behavior, interaction rules, target priority, state machines, and constants that affect play. |
| `components.md`                      | Component catalog, roles, dependencies, visual language, and future candidates.                      |
| `threats.md`                         | Enemy catalog, pressure shapes, expected counters, and future threat ideas.                          |
| `levels.md`                          | Level order, map purpose, unlocks, and learning arc.                                                 |
| `waves.md`                           | Wave scripts, previews, expected responses, rewards, and recap laws.                                 |
| `src/content/software-components.ts` | Runtime component catalog used by app/HUD content.                                                   |
| `src/content/traffic-surge-level.ts` | Runtime Level 1 map, waves, enemies, towers, and recap laws.                                         |
| `src/sim/game.ts`                    | Deterministic implementation of this contract.                                                       |
| `src/game/`                          | Visual rendering of simulator snapshots and event payloads.                                          |
| `src/app/`                           | HUD, build controls, tooltips, run controls, and recap UI.                                           |

When behavior changes, update this file before or in the same change as runtime content and tests.

## Vocabulary

Use one name per thing.

| Thing                | Primary player-facing name | Runtime/code term                     | Avoid                                                               |
| -------------------- | -------------------------- | ------------------------------------- | ------------------------------------------------------------------- |
| Protected objective  | Service Core               | `service-core`, `townHealth` meter    | Base, Town, API core unless intentionally themed later.             |
| Basic attacker       | Request Runner             | `request-runner`                      | Zombie, generic enemy in UI.                                        |
| Burst attacker       | Burst Swarm                | `burst-swarm`                         | Queue item or direct attack payload.                                |
| Heavy attacker       | Heavy Payload              | `heavy-payload`                       | Boss unless it has boss rules.                                      |
| Processing component | Request Processor          | `processor`, `request-processor`      | Staffing or direct-attack language.                                 |
| Buffer component     | Request Queue              | `queue`, `request-queue`              | Trap or damage language.                                            |
| Routing component    | Load Balancer Gate         | `load-balancer`, `load-balancer-gate` | Splitter turret.                                                    |
| Health meter         | Service Core Health        | `meters.townHealth`                   | Abstract morale or uptime labels.                                   |
| Currency meter       | Build Budget               | `meters.buildBudget`                  | Money, score, capacity unless in tooltip.                           |
| Load meter           | Pressure                   | `meters.pressure`                     | Queue-depth wording unless specifically describing queued requests. |

Code may keep stable internal ids where churn is not worth the risk, but HUD, docs, and assets should not reintroduce old prototype names.

## Core Loop Contract

1. The player reads the next wave preview.
2. The player builds, sells, or inspects components before or during a wave.
3. Requests spawn from an Incident Portal and travel along authored roads toward the Service Core.
4. Components automatically process, buffer, or route requests based on deterministic rules.
5. Requests that reach the Service Core leak and reduce Service Core Health.
6. Resolved requests award Build Budget.
7. Wave completion shows a recap with outcome metrics and one software law.
8. The next wave reuses old laws under new pressure.

The board is not a fixed backend pipeline. Components are defensive machines whose value comes from placement and relationship to pressure.

## Simulation Tick Order

The simulator should keep a stable tick order so visuals and tests stay explainable.

| Order | Step                          | Rule                                                                                                                                      |
| ----: | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
|     1 | Clear transient work signals  | Per-tick processor feedback starts empty.                                                                                                 |
|     2 | Apply player commands         | Build, sell, selection, hover, and wave-start commands are deterministic. Build and sell are allowed during `setup`, `wave`, and `recap`. |
|     3 | Spawn due requests            | Authored wave spawns create active requests. Load Balancer Gate may route new spawns before they enter the road.                          |
|     4 | Apply component effects       | Queues ingest eligible requests first, then processors work on live or queued requests.                                                   |
|     5 | Move active unqueued requests | Active requests advance by speed along their current path. Queued requests do not move.                                                   |
|     6 | Apply leaks and pressure      | Requests reaching path end reduce Service Core Health and leave the active list; Pressure is derived from the resulting enemies.          |
|     7 | Resolve defeat or wave end    | Defeat and wave completion are checked after movement, leaks, and component effects.                                                      |
|     8 | Derive previews and alerts    | Snapshots derive range, connection, weak coverage, no consumer, and overload warnings from the resulting state.                           |

If runtime order changes, this table and simulator tests must change together.

## Request Lifecycle

| State    | Meaning                                                                            | Movement                       | Exit                                                                                       |
| -------- | ---------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------ |
| Active   | Request is on a road and can be processed, routed before spawn, queued, or leaked. | Moves each tick unless queued. | Resolved, leaked, or queued.                                                               |
| Queued   | Request is stored by a Request Queue and waits for a connected processor.          | Does not move.                 | Released into processor coverage when a processor pulls it, then resolved or active again. |
| Resolved | Request was completed by processing work.                                          | Removed from active play.      | Awards Build Budget.                                                                       |
| Leaked   | Request reached the Service Core.                                                  | Removed from active play.      | Reduces Service Core Health.                                                               |

Queued requests are still requests. They are not destroyed by the queue.

## Component Contract

### Request Processor

| Field                  | Contract                                                               |
| ---------------------- | ---------------------------------------------------------------------- |
| Game verb              | Process.                                                               |
| Software concept       | Processor pool / request processing capacity.                          |
| Standalone value       | Yes, for low or steady traffic.                                        |
| Dependency             | Needs road coverage near demand.                                       |
| Helps                  | Request Queue, Load Balancer Gate, future ingress and cache mechanics. |
| Failure mode           | Burst or heavy traffic exceeds throughput.                             |
| Current runtime values | Cost 30, range 2.6, work 3, cooldown 12 ticks.                         |

Behavior:

1. Claims one eligible request in range when off cooldown.
2. Spends work on that request.
3. If health reaches zero, resolves it and awards reward.
4. If the request came from a queue and survives, releases it at a point inside processor coverage and removes queue state.
5. Starts cooldown after work.

Target priority:

| Priority | Target class                                           | Why                                               |
| -------: | ------------------------------------------------------ | ------------------------------------------------- |
|        1 | Imminent live leak in range                            | Protect the Service Core before draining backlog. |
|        2 | Oldest compatible queued request from connected queues | Consumers drain backlog after live emergencies.   |
|        3 | Furthest-progress live request in range                | Normal tower-defense behavior.                    |

Visual contract:

- Use claim arcs, processing pulses, and completion acknowledgements.
- Do not show direct-attack rays, impact payloads, muzzle flashes, or weapon language.
- If a queued request is pulled, make the processor look like it requested work and then processed the released request.

### Request Queue

| Field                  | Contract                                                     |
| ---------------------- | ------------------------------------------------------------ |
| Game verb              | Buffer.                                                      |
| Software concept       | Finite job queue / buffer.                                   |
| Standalone value       | No. It delays pressure but needs consumers.                  |
| Dependency             | Overlapping processor coverage on at least one road segment. |
| Helps                  | Request Processor by smoothing bursts.                       |
| Failure mode           | No consumer, full buffer, or processors too slow to drain.   |
| Current runtime values | Cost 25, range 2.2, capacity 3.                              |

Behavior:

1. A queue does not damage requests.
2. A queue can ingest only when at least one Request Processor has overlapping covered path ids.
3. A queue ingests eligible active requests immediately up to capacity.
4. Ingested requests stop moving and keep their health.
5. The queue emits a queued/buffered event with the original path and progress.
6. Connected processors pull queued requests when their target priority selects backlog.
7. The queue never resolves a request by itself.

Visual contract:

- Ingest: show a clear buffer marker under the request, then move state into visible queue slots.
- Stored: show slot count and overload state.
- Release: show the request appearing inside the pulling processor coverage before processing work resolves it.
- Do not show direct-attack lines, damage flashes, or an effect that implies the queue killed the request.

### Load Balancer Gate

| Field                  | Contract                                                                 |
| ---------------------- | ------------------------------------------------------------------------ |
| Game verb              | Route.                                                                   |
| Software concept       | Load balancer / routing policy.                                          |
| Standalone value       | No. It needs healthy downstream coverage.                                |
| Dependency             | At least two candidate routes with meaningful downstream coverage.       |
| Helps                  | Processors and queues by moving new pressure toward healthier lanes.     |
| Failure mode           | Routes into weak coverage, or does nothing because no lane is healthier. |
| Current runtime values | Cost 35, range 2.8.                                                      |

Behavior:

1. A Load Balancer Gate affects new spawns only.
2. It can route only among sibling paths that share portal and core.
3. It must cover all candidate paths to influence the fork.
4. It chooses the route with the highest downstream coverage score.
5. It keeps authored routing when no candidate is strictly healthier.
6. It does not damage, slow, or store requests.

Visual contract:

- Show fork markers, route arrows, and lane-health cues.
- Make route changes visible at spawn or fork choice time.
- Do not show an attack line from the gate to the road.

## Relationship Rules

| Relationship     | Definition                                                                   | Player-facing meaning                                         |
| ---------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Coverage overlap | Two components cover at least one same road segment or path id.              | These components can cooperate.                               |
| Buffer window    | A Request Queue overlaps a Request Processor on a covered path.              | The queue can hold traffic that processors can later consume. |
| Missing consumer | A Request Queue covers roads but has no overlapping Request Processor.       | The queue cannot do useful work yet.                          |
| Overload warning | A Request Queue is full or local pressure exceeds useful capacity.           | More capacity or better placement is needed.                  |
| Route influence  | A Load Balancer Gate covers all candidate fork paths.                        | New traffic may move to a healthier lane.                     |
| Weak coverage    | A route has no useful downstream capacity or is weaker than a sibling route. | Routing or placement may fail.                                |

No explicit wire-drawing mechanic exists in the current slice. Connections are inferred from road coverage overlap and route influence. If a future level adds manual links, it must be designed as a new mechanic instead of silently changing these rules.

## Pressure And Coverage

Coverage is a gameplay estimate, not a real capacity-planning model.

Current scoring:

- Processor coverage contributes work per cooldown over a normalized window.
- Connected queue coverage contributes a small buffer bonus.
- Active requests on the path subtract pressure.
- Load Balancer Gate uses this score to compare sibling paths.

Coverage numbers should be used for routing, previews, and warnings. They should not be presented as exact software math in the HUD.

## Constants

| Constant               | Current value | Location                        | Design meaning                                    | Should become content?              |
| ---------------------- | ------------: | ------------------------------- | ------------------------------------------------- | ----------------------------------- |
| Request Queue capacity |             3 | `src/sim/tower-targeting.ts`    | Small finite buffer readable in UI slots.         | Yes, before adding queue variants.  |
| Sell refund fraction   |          0.75 | `src/sim/economy.ts`            | Encourages correction without free rebuilding.    | Yes, if levels tune economy.        |
| Default run interval   |        220 ms | `src/app/run-controller.ts`     | Keeps first slice slow enough to read.            | Maybe, if per-level pacing appears. |
| Default seed           |         12345 | app/run setup                   | Replay identity, currently not behavior-changing. | No, unless RNG enters gameplay.     |
| Build hitbox           |         43 px | `src/game/battlefield-input.ts` | Touch/click affordance for pads.                  | No, renderer concern.               |

Hard-coded values are allowed in the first playable only when documented here and covered by tests or smoke checks.

## Level 1 Learning Contract

| Wave        | Pressure                                          | Expected player action                            | Software law                                             |
| ----------- | ------------------------------------------------- | ------------------------------------------------- | -------------------------------------------------------- |
| Normal Flow | Basic traffic on main road.                       | Place or observe Request Processor coverage.      | Throughput is capacity close to demand.                  |
| Burst Surge | Many fast requests exceed one processor's timing. | Add Request Queue overlapping processor coverage. | Queues smooth bursts only with consumers.                |
| Hot Shard   | Heavy work and relief-lane pressure.              | Add routing and maintain downstream coverage.     | Load balancing helps only when destinations are healthy. |

The player should be able to answer after Level 1:

- Why a processor helped.
- Why a queue alone did not help.
- Why a queue with a processor did help.
- Why routing without downstream capacity can fail.
- Whether a leak came from no coverage, no buffer, overload, weak routing, or insufficient throughput.

## Future Component Gate

Do not add a future component because it is an important software term. Add it only when a level creates pressure that needs it.

Before adding a component, define:

1. The enemy or route pressure it answers.
2. Its game verb.
3. Whether it can solve pressure alone or depends on another component.
4. Its target priority or state machine.
5. Its failure mode.
6. Its visual effect without generic attack language.
7. Its recap software law.
8. Its tests.

Preferred future order:

| Order | Component            | Unlock reason                                                     |
| ----: | -------------------- | ----------------------------------------------------------------- |
|     1 | Validation Gate      | Malformed traffic wastes processor capacity.                      |
|     2 | Cache Kiosk          | Repeated hot traffic creates avoidable repeated work.             |
|     3 | Durable Vault        | State pressure creates corruption, loss, or duplicate-write risk. |
|     4 | Observability Beacon | Hidden traits or unclear lane risk need visibility.               |

API, database, cache, message broker, deployment, and CI/CD content should stay out of combat until they have a pressure, verb, relationship, failure mode, and recap law.

## Change Checklist

Before changing gameplay behavior:

- Update this contract.
- Update runtime content if ids, values, waves, or descriptions change.
- Add or update focused simulator/content tests for rule changes.
- Update Phaser visual contract tests or smoke coverage when effects change.
- Update HUD copy/tooltips when player-facing meaning changes.
- Run the smallest verification that proves the changed contract.
