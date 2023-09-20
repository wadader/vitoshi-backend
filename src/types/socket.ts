import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { Grid } from "./tetris";
import { Server, Socket } from "socket.io";

export interface ClientToServerEvents {
  "tetris:start": () => void;
  "tetris:moveLeft": () => void;
  "tetris:moveRight": () => void;
  "tetris:rotate": () => void;
  "tetris:drop": () => void; //Sent by the client to request dropping the current Tetrimino to the bottom instantly
}

export interface ServerToClientEvents {
  "tetris:started": () => void;
  "tetris:over": () => void;
  "tetris:update": (tetrisGrid: Grid) => void;
}

export interface SocketData {
  createdTetrisGameId: number;
}

export type TypedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  SocketData
>;

export type TypedIo = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  SocketData
>;

export type SocketUser = [{ user_address: string; contestant: number }];
