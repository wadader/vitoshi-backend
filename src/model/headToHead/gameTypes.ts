import { drizzleDb } from "../../database/database";
import { gameTypes } from "../../drizzle/schema/schema";

import { GameType } from "../../types/headToHead";

export async function areGameTypesDefined() {
  try {
    let allGameTypes = await drizzleDb.query.gameTypes.findMany();

    if (allGameTypes.length === 0) {
      for (let i = 0; i < NUMBER_OF_GAMES; i++) {
        const gameType = GAME_TYPES[i];
        if (gameType)
          await drizzleDb.insert(gameTypes).values({ name: gameType });
      }
      allGameTypes = await drizzleDb.query.gameTypes.findMany();
    }

    if (allGameTypes.length !== NUMBER_OF_GAMES)
      throw "number of game types do not match";

    const GAME_TYPES_COPY = structuredClone(GAME_TYPES).sort(function (a, b) {
      if (a < b) {
        return -1;
      }
      if (a > b) {
        return 1;
      }
      return 0;
    });

    allGameTypes.sort(function (a, b) {
      if (a.name < b.name) {
        return -1;
      }
      if (a.name > b.name) {
        return 1;
      }
      return 0;
    });

    const areGameTypesMismatched = GAME_TYPES_COPY.some((gameType, idx) => {
      const type = allGameTypes[idx];
      gameType !== (type && type.name);
    });

    if (areGameTypesMismatched) throw "game types mismatched";

    console.log("game types set up correctly");
  } catch (e) {
    console.error("something went wrong creating/checking game types:", e);
    throw e;
  }
}

const GAME_TYPES: GameType[] = ["wordle", "minesweeper","higerNumber"];
const NUMBER_OF_GAMES = GAME_TYPES.length;
