import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { ScorePayload, SocketUserDetails } from "./tetris";
import { Server, Socket } from "socket.io";

interface ServerToClientEvents {
  noArg: () => void;
  basicEmit: (a: number, b: string, c: Buffer) => void;
  withAck: (d: string, callback: (e: number) => void) => void;
}

export interface ClientToServerEvents {
  "tetris:score": (scorePayload: ScorePayload) => void;
  "tetris:drop_fourth": () => void;
  "tetris:new_piece": () => void;
  "tetris:start": () => void;
  "tetris:end": () => void;
}

export interface SocketData {
  userAddress: string;
  contestant: number;
  createdTetrisGameId: number;
}

export type SocketWithEvents = Socket<
  ClientToServerEvents,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>;

// export interface BasicSocket extends SocketWithEvents {
//   // userAddress?: string;
//   // contestant?: number;
//   // createdTetrisGameId?: number;
// }

// export interface ExtendedSocket extends SocketWithEvents {
//   userAddress: string;
//   contestant: number;
//   createdTetrisGameId: number;
// }
