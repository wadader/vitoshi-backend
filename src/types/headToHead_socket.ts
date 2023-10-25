import { DefaultEventsMap } from "socket.io/dist/typed-events";
import { Server, Socket } from "socket.io";
import { WalletAddress } from "./headToHead";

export interface HeadToHead_ClientToServerEvents {
  "headToHead:gameCreated-request": (gameIdentifier: string) => void;
  "headToHead:gameJoined-request": (gameIdentifier: string) => void;
}

export interface HeadToHead_ServerToClientEvents {
  "headToHead:gameCreated-confirmed": (
    gameId: number,
    creator: HeadToHeadPlayer,
    joiner: {
      nftContract: WalletAddress;
    }
  ) => void;
  "headToHead:gameJoined-confirmed": (
    gameId: number,
    creator: HeadToHeadPlayer,
    joiner: HeadToHeadPlayer
  ) => void;
  "headToHead:gameCreated-pending": () => void;
  "headToHead:gameCreated-invalid": () => void;
  "headToHead:gameJoined-pending": () => void;
  "headToHead:gameJoined-invalid": () => void;
  "headToHead:allPlayersReady-confirmed": () => void;
  "headToHead:countdown": (_count: number) => void;
  "headToHead:canStart": () => void;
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

export interface HeadToHeadPlayer {
  address: WalletAddress;
  nftContract: WalletAddress;
  nftId: number;
}
