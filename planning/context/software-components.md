# Software Component Catalog

## Methodology

Every buildable item must have:

- A software counterpart.
- A game verb the player can observe.
- A simulator behavior that is deterministic.
- A visual method that mimics the software behavior.
- A concise catalog entry used by the HUD.

Do not add a generic component whose only behavior is direct damage. If the real component does not attack, its game behavior should not look like an attack.

The runtime source of truth for the first slice lives in `src/content/software-components.ts`.
The expanded gameplay planning source lives in `planning/context/gameplay/components.md`.
Exact behavior and interaction rules live in `planning/context/gameplay/mechanics-contract.md`.

## First-Slice Components

| Component          | Software concept                   | Game verb | Behavior                                                                               | Visual method                                                                         |
| ------------------ | ---------------------------------- | --------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Request Processor  | Processor pool / request processor | Process   | Claims one request in range, spends capacity, completes it when enough work is applied | Request-to-processor claim arc, processing pulse, completion ack; no weapon-style ray |
| Request Queue      | Job queue / buffer                 | Buffer    | Buffers up to 3 connected requests so processors can consume queued work               | Amber queue slots and buffer pulse; no direct-attack line                             |
| Load Balancer Gate | Load balancer / routing policy     | Route     | Moves eligible requests at a fork toward healthier downstream capacity                 | Lane arrow and route split marker; no tower-to-road attack line                       |

## Catalog Rules

- Player-facing labels use component names: `Request Processor`, `Request Queue`, `Load Balancer Gate`.
- Short HUD names use `Processor`, `Queue`, `Balancer`.
- Processor role is `processing`, not `attack`.
- Queue role is `control`.
- Load Balancer role is `routing`.
- Runtime tower kinds and generated assets use `processor`, `queue`, and `load-balancer` naming.

## Asset Rules

- Processor effects use claim/process/complete language.
- Queue effects use buffer/hold/consumer/overflow language.
- Load Balancer effects use route/split/health language.
- Runtime code should use `processor`, `queue`, and `load-balancer` tower kinds for the first slice.
