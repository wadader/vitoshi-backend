import { Network } from "alchemy-sdk";

const GAME_LOCK = {
  SEPOLIA: {
    network: Network.ETH_SEPOLIA,
    networkId: 11155111,
    address: "0x31D8C73872e199783D688dd2f3320F3056312552",
  },
} as const;

// for a 2 player game,
const NUMBER_OF_PLAYERS = 2;

// for a 2 player game,
const JOIN_PLAYER_NUMBER = 1;

export { GAME_LOCK, JOIN_PLAYER_NUMBER, NUMBER_OF_PLAYERS };
