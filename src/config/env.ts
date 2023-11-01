import {
  AlchemyEnv,
  AppEnv,
  AuthEnv,
  DbEnv,
  EnvClassConstructorArgs,
  GameEnv,
  GameLockEnv,
} from "../types/config";

export class Env_Vars {
  constructor(envArgs: EnvClassConstructorArgs) {
    console.log("constructing env_vars - this message should only appear once");

    if (!envArgs.appEnv.BACKEND_PORT) throw "BACKEND_PORT not defined in env";

    this.App = { BACKEND_PORT: Number(envArgs.appEnv.BACKEND_PORT) };
    if (isNaN(this.App.BACKEND_PORT))
      throw "BACKEND_PORT does not seem like a number";

    if (!envArgs.gameEnv.TETRIS_KEY) throw "TETRIS_KEY not defined in env";
    if (!envArgs.gameEnv.TETRIS_GAMETIME_SECONDS)
      throw "TETRIS_GAMETIME_SECONDS not defined in env";
    if (!envArgs.gameEnv.SLIDER_GAMETIME_SECONDS)
      throw "SLIDER_GAMETIME_SECONDS not defined in env";
    if (!envArgs.gameEnv.PAIRS_GAMETIME_SECONDS)
      throw "PAIRS_GAMETIME_SECONDS not defined in env";
    if (!envArgs.gameEnv.MINESWEEPER_GAMETIME_SECONDS)
      throw "MINESWEEPER_GAMETIME_SECONDS not defined in env";
    if (!envArgs.gameEnv.WORDLE_GAMETIME_SECONDS)
      throw "WORDLE_GAMETIME_SECONDS not defined in env";

    this.Game = {
      TETRIS_KEY: envArgs.gameEnv.TETRIS_KEY,
      TETRIS_GAMETIME_SECONDS: Number(envArgs.gameEnv.TETRIS_GAMETIME_SECONDS),
      SLIDER_GAMETIME_SECONDS: Number(envArgs.gameEnv.SLIDER_GAMETIME_SECONDS),
      PAIRS_GAMETIME_SECONDS: Number(envArgs.gameEnv.PAIRS_GAMETIME_SECONDS),
      MINESWEEPER_GAMETIME_SECONDS: Number(
        envArgs.gameEnv.MINESWEEPER_GAMETIME_SECONDS
      ),
      WORDLE_GAMETIME_SECONDS: Number(envArgs.gameEnv.WORDLE_GAMETIME_SECONDS),
      WORDLE_ATTEMPTS_PER_TIME_PERIOD: Number(
        envArgs.gameEnv.WORDLE_ATTEMPTS_PER_TIME_PERIOD
      ),
      WORLDE_TIME_PERIOD_IN_HOURS: Number(
        envArgs.gameEnv.WORLDE_TIME_PERIOD_IN_HOURS
      ),
    };

    if (isNaN(this.Game.TETRIS_GAMETIME_SECONDS))
      throw "TETRIS_GAMETIME_SECONDS does not seem like a valid number";
    if (isNaN(this.Game.SLIDER_GAMETIME_SECONDS))
      throw "SLIDER_GAMETIME_SECONDS does not seem like a valid number";

    if (!envArgs.dbEnv.HOST) throw "DB_HOST not defined in env";
    if (!envArgs.dbEnv.USER) throw "DB_USER not defined in env";
    if (!envArgs.dbEnv.PASSWORD) throw "DB_PASSWORD not defined in env";
    if (!envArgs.dbEnv.NAME) throw "DB_DATABASE_NAME not defined in env";
    if (!envArgs.dbEnv.PORT) throw "DB_PORT not defined in env";

    this.Db = {
      HOST: envArgs.dbEnv.HOST,
      USER: envArgs.dbEnv.USER,
      PASSWORD: envArgs.dbEnv.PASSWORD,
      NAME: envArgs.dbEnv.NAME,
      PORT: Number(envArgs.dbEnv.PORT),
    };
    if (isNaN(this.Db.PORT)) throw "DB_PORT does not seem like a valid number";

    if (!envArgs.authEnv.THIRDWEB_AUTH_PRIVATE_KEY)
      throw "THIRDWEB_AUTH_PRIVATE_KEY not defined in env";
    if (!envArgs.authEnv.THIRDWEB_AUTH_DOMAIN)
      throw "THIRDWEB_AUTH_DOMAIN not defined in env";
    if (!envArgs.authEnv.CHAINID) throw "CHAINID not defined in env";

    this.Auth = {
      THIRDWEB_AUTH_PRIVATE_KEY: envArgs.authEnv.THIRDWEB_AUTH_PRIVATE_KEY,
      THIRDWEB_AUTH_DOMAIN: envArgs.authEnv.THIRDWEB_AUTH_DOMAIN,
      CHAINID: envArgs.authEnv.CHAINID,
    };

    if (!envArgs.alchemyEnv.API_KEY) throw "Alchemy API_KEY not defined in env";
    if (!envArgs.alchemyEnv.ALCHEMY_SEPOLIA_URL)
      throw "Alchemy ALCHEMY_SEPOLIA_URL not defined in env";

    this.Alchemy = {
      API_KEY: envArgs.alchemyEnv.API_KEY,
      ALCHEMY_SEPOLIA_URL: envArgs.alchemyEnv.ALCHEMY_SEPOLIA_URL,
    };

    if (!envArgs.gameLockEnv.OWNER_KEY)
      throw "Gamelock OWNER_KEY not defined in env";
    this.GameLock = {
      OWNER_KEY: envArgs.gameLockEnv.OWNER_KEY,
    };
  }

  readonly App: AppEnv;
  readonly Game: GameEnv;
  readonly Db: DbEnv;
  readonly Auth: AuthEnv;
  readonly Alchemy: AlchemyEnv;
  readonly GameLock: GameLockEnv;
}
