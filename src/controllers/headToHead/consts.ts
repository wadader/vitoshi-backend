import { Network } from "alchemy-sdk";

const GAME_LOCK = {
  SEPOLIA: {
    network: Network.ETH_SEPOLIA,
    networkId: 11155111,
    address: "0x347c38bE95159CDF3cc8785Ec028558912ECfD48",
  },
} as const;

// for a 2 player game,
const NUMBER_OF_PLAYERS = 1;

// for a 2 player game,
const JOIN_PLAYER_NUMBER = 1;

export { GAME_LOCK, JOIN_PLAYER_NUMBER, NUMBER_OF_PLAYERS };
