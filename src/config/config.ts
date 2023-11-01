import { EnvClassConstructorArgs } from "../types/config";
import { Env_Vars } from "./env";
import * as dotenv from "dotenv"; // see https://github.com/motdotla/dotenv#how-do-i-use-dotenv-with-import
dotenv.config();

const envArg: EnvClassConstructorArgs = {
  appEnv: { BACKEND_PORT: process.env.BACKEND_PORT },
  gameEnv: {
    TETRIS_KEY: process.env.TETRIS_KEY,
    SLIDER_GAMETIME_SECONDS: process.env.SLIDER_GAMETIME_SECONDS,
    TETRIS_GAMETIME_SECONDS: process.env.TETRIS_GAMETIME_SECONDS,
    PAIRS_GAMETIME_SECONDS: process.env.PAIRS_GAMETIME_SECONDS,
    MINESWEEPER_GAMETIME_SECONDS: process.env.MINESWEEPER_GAMETIME_SECONDS,
    WORDLE_GAMETIME_SECONDS: process.env.WORDLE_GAMETIME_SECONDS,
    WORDLE_ATTEMPTS_PER_TIME_PERIOD:
      process.env.WORDLE_ATTEMPTS_PER_TIME_PERIOD,
    WORLDE_TIME_PERIOD_IN_HOURS: process.env.WORLDE_TIME_PERIOD_IN_HOURS,
  },
  dbEnv: {
    HOST: process.env.DB_HOST,
    USER: process.env.DB_USER,
    PASSWORD: process.env.DB_PASSWORD,
    NAME: process.env.DB_DATABASE_NAME,
    PORT: process.env.DB_PORT,
  },
  authEnv: {
    THIRDWEB_AUTH_PRIVATE_KEY: process.env.THIRDWEB_AUTH_PRIVATE_KEY,
    THIRDWEB_AUTH_DOMAIN: process.env.THIRDWEB_AUTH_DOMAIN,
    CHAINID: process.env.CHAINID,
  },
  alchemyEnv: {
    API_KEY: process.env.ALCHEMY_API_KEY,
    ALCHEMY_SEPOLIA_URL: process.env.ALCHEMY_SEPOLIA_URL,
  },
  gameLockEnv: {
    OWNER_KEY: process.env.GAMELOCK_OWNER_KEY,
  },
};

//? will env_Vars be created again each time I use the exported env_Vars
export const env_Vars = new Env_Vars(envArg);

export const error500Message =
  "Something went wrong. Please try again as later";
