import { Network } from "alchemy-sdk";

const GAME_LOCK = {
  SEPOLIA: {
    network: Network.ETH_SEPOLIA,
    networkId: 11155111,
    address: "0x347c38bE95159CDF3cc8785Ec028558912ECfD48",
  },
} as const;


export { GAME_LOCK };
