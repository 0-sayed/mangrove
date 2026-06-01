# Wave Roadmap

Waves are authored pressure scripts. They should be readable before they start and explainable after they end.

Runtime source for the current slice:

- `src/content/traffic-surge-level.ts`

## Level 1: Traffic Surge At The Gate

| Wave        | Runtime id         | Preview pressure | Preview hint                                                     | Spawn script                                                                                                                                                                                             | Budget reward | Expected answer                                         | Recap law                                                                          |
| ----------- | ------------------ | ---------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------: | ------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Normal Flow | `wave-normal-flow` | low              | Basic traffic follows the main road.                             | 6 Request Runners on `road-main`, starting tick 0, every 18 ticks                                                                                                                                        |            15 | Build or observe Request Processor coverage             | Throughput is capacity placed close to demand, not a label on a diagram.           |
| Burst Surge | `wave-burst-surge` | medium           | A swarm arrives fast enough that queue buffering buys time.      | 8 Request Runners on `road-main`, starting tick 0, every 14 ticks; 10 Burst Swarms on `road-main`, starting tick 6, every 8 ticks                                                                        |            22 | Add Request Queue overlapping processor coverage        | Queues absorb bursts only when connected processors can consume the buffered work. |
| Hot Shard   | `wave-hot-shard`   | high             | Heavy traffic and relief-lane pressure make distribution matter. | 3 Heavy Payloads on `road-main`, starting tick 0, every 28 ticks; 12 Burst Swarms on `road-relief`, starting tick 8, every 9 ticks; 6 Request Runners on `road-relief`, starting tick 18, every 12 ticks |            30 | Use Load Balancer Gate and maintain downstream coverage | Load balancing helps only when the destination has enough healthy capacity.        |

## Escalation Shape

| Step | What changes                              | Why it matters                                                           |
| ---- | ----------------------------------------- | ------------------------------------------------------------------------ |
| 1    | Basic traffic on one visible road         | Teaches road, core, build pads, processing, leaks, and rewards.          |
| 2    | More enemies arrive faster                | Teaches that raw throughput can be overwhelmed by burst pressure.        |
| 3    | Heavy enemies and relief-lane traffic mix | Teaches route pressure and the danger of moving load into weak coverage. |

## Wave Authoring Rules

- Each wave needs a purpose, not only a harder number set.
- Enemy debut waves should make the new failure mode visible.
- The preview should name the pressure in game terms: swarm, heavy, lane pressure, leak risk.
- The expected counter should already exist or be unlocked before the wave punishes the player.
- Recap laws should explain what the player felt, not introduce a lecture before play.
- Keep first-slice waves deterministic and table-authored.

## Balance Questions To Verify In Play

- Can the player survive Normal Flow with a sensible first Processor?
- Does Burst Surge visibly improve when a Queue overlaps Processor coverage?
- Does Hot Shard make route pressure legible without hiding enemies or effects?
- Can a player identify whether a failure came from no coverage, no buffer, weak routing, or insufficient capacity?
- Do simulator behavior, Phaser effects, and HUD explanations match `mechanics-contract.md`?

## TD007 Playtest Notes

- Normal Flow: Request Processor on `pad-processor-a` reaches recap with at least 18 Service Core Health and no leaks, so processor throughput is legible before burst pressure appears.
- Burst Surge: Adding Request Queue on `pad-queue-a` reaches recap with at least 10 Service Core Health, and the recap law ties queue buffering to processor consumption.
- Hot Shard: Adding Load Balancer Gate on `pad-load-balancer-a` reaches `complete` with at least 1 Service Core Health, and the final recap law ties route distribution to healthy downstream capacity.
