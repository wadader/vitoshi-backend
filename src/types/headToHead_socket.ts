import { Server, Socket } from "socket.io";
import { WalletAddress } from "./headToHead";
import { CreatedWordleDetails } from "./wordle";
import { DefaultEventsMap } from "./socket";

export interface HeadToHead_ClientToServerEvents {
  "headToHead:request:createGame-request": (gameIdentifier: string) => void;
  "headToHead:request:joinGame-request": (gameIdentifier: string) => void;
}

export interface HeadToHead_ServerToClientEvents {
  // createGame Requests
  "headToHead:request:createGame-invalid": () => void;
  "headToHead:request:createGame-pending": () => void;
  "headToHead:request:createGame-confirmedOnSmartContract": (
    gameId: number,
    creator: HeadToHeadPlayer,
    joiner: {
      nftContract: WalletAddress;
    }
  ) => void;

  //joinGame Requests
  "headToHead:request:joinGame-pending": () => void;
  "headToHead:request:joinGame-invalid": () => void;
  "headToHead:request:joinGame-confirmedOnSmartContract": (
    gameId: number,
    creator: HeadToHeadPlayer,
    joiner: HeadToHeadPlayer
  ) => void;

  //lobby
  "headToHead:lobby:allPlayersReady-confirmed": () => void;
  "headToHead:lobby:countdown": (_count: number) => void;
  "headToHead:lobby:game-active": (gameDetails: ActiveGame) => void;

  //play
  "headToHead:play:matchingGames-completed": () => void;
  "headToHead:play:completed-winner": (winner: string, txHash: string) => void;
  "headToHead:play:completed-tied": (txHash: string) => void;
}

export interface ActiveGame {
  headToHeadId: number;
  createdGameDetails: CreatedWordleDetails | null;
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
