import { ethers } from "ethers";
import { GAME_LOCK } from "./consts";
import { GameLock_contract, GameLock_contract__factory } from "../../contracts";
import { env_Vars } from "../../config/config";

class GameLock {
  constructor() {
    console.log("Constructing GameLock: This message should only appear once");

    const provider = new ethers.providers.JsonRpcProvider(
      env_Vars.Alchemy.ALCHEMY_SEPOLIA_URL,
      GAME_LOCK.SEPOLIA.networkId
    );

    this.gameLockContract = GameLock_contract__factory.connect(
      GAME_LOCK.SEPOLIA.address,
      provider
    );

    this.gameLockContract.on(
      this.gameLockContract.filters["gameCreated"](),
      (gameId, creator, c) => {
        console.log("--gameCreated--");
        console.log("gameId:", gameId);
        console.log("creator:", creator);
        console.log("c:", c);
      }
    );

    this.gameLockContract.on(
      this.gameLockContract.filters["gameJoined"](),
      (gameId, joiner, c) => {
        console.log("--gameJoined--");
        console.log("gameId:", gameId);
        console.log("joiner:", joiner);
        console.log("c:", c);
      }
    );
  }

  gameLockContract: GameLock_contract;
}

export { GameLock };

const numArray: number[] = [];
