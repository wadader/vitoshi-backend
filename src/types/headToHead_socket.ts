import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { Server, Socket } from "socket.io";

export interface HeadToHead_ClientToServerEvents {
  "headToHead:gameCreated-request": (gameIdentifier: string) => void;
}

export interface HeadToHead_ServerToClientEvents {
  "headToHead:gameCreated-confirmed": () => void;
  "headToHead:gameCreated-pending": () => void;
  "headToHead:gameCreated-invalid": () => void;
}

export interface HeadToHead_SocketData {}

export type HeadToHead_Socket = Socket<
  HeadToHead_ClientToServerEvents,
  HeadToHead_ServerToClientEvents,
  DefaultEventsMap,
  HeadToHead_SocketData
>;

export type HeadToHead_Io = Server<
  HeadToHead_ClientToServerEvents,
  HeadToHead_ServerToClientEvents,
  DefaultEventsMap,
  HeadToHead_SocketData
>;

export type SocketUser = [{ user_address: string; contestant: number }];
