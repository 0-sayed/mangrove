import type {
  ComponentDef,
  GraphCommand,
  GraphDef,
  GraphRequestDef,
  GraphWaveDef
} from "@content/schemas";
import { createGraphGame, stepGraphGame, type GraphGameState } from "@sim/graph-game";
import { hashState } from "@sim/hash";

export interface GraphReplayCommand {
  readonly tick: number;
  readonly command: GraphCommand;
}

export interface GraphReplayInput {
  readonly graph: GraphDef;
  readonly components: readonly ComponentDef[];
  readonly requests: readonly GraphRequestDef[];
  readonly waves: readonly GraphWaveDef[];
  readonly seed: number;
  readonly startingBuildBudget: number;
  readonly ticks: number;
  readonly commandLog: readonly GraphReplayCommand[];
}

export interface GraphReplayResult {
  readonly state: GraphGameState;
  readonly hash: string;
}

function indexCommandsByTick(
  commandLog: readonly GraphReplayCommand[]
): Map<number, GraphCommand[]> {
  const commandsByTick = new Map<number, GraphCommand[]>();

  for (const entry of commandLog) {
    const commands = commandsByTick.get(entry.tick);

    if (commands) {
      commands.push(entry.command);
    } else {
      commandsByTick.set(entry.tick, [entry.command]);
    }
  }

  return commandsByTick;
}

export function runGraphReplay(input: GraphReplayInput): GraphReplayResult {
  if (!Number.isInteger(input.ticks) || input.ticks < 0) {
    throw new Error("Replay duration must be a non-negative integer.");
  }

  const commandsByTick = indexCommandsByTick(input.commandLog);
  let state = createGraphGame(input);

  for (let tick = 0; tick < input.ticks; tick += 1) {
    state = stepGraphGame(state, commandsByTick.get(state.tick) ?? []);
  }

  return { state, hash: hashState(state) };
}
