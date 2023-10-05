import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { Grid } from "./tetris";
import { Server, Socket } from "socket.io";

export interface Tetris_ClientToServerEvents {
  "tetris:start": () => void;
  "tetris:moveLeft": () => void;
  "tetris:moveRight": () => void;
  "tetris:rotate": () => void;
  "tetris:drop": () => void; //Sent by the client to request dropping the current Tetrimino to the bottom instantly
}

export interface Tetris_ServerToClientEvents {
  "tetris:started": () => void;
  "tetris:over": () => void;
  "tetris:update": (tetrisGrid: Grid) => void;
}

export interface Tetris_SocketData {
  createdTetrisGameId: number;
}

export type Tetris_Socket = Socket<
  Tetris_ClientToServerEvents,
  Tetris_ServerToClientEvents,
  DefaultEventsMap,
  Tetris_SocketData
>;

export type Tetris_Io = Server<
  Tetris_ClientToServerEvents,
  Tetris_ServerToClientEvents,
  DefaultEventsMap,
  Tetris_SocketData
>;

export type SocketUser = [{ user_address: string; contestant: number }];
