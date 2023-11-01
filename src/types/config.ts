export interface AppEnv {
  BACKEND_PORT: number;
}

export interface GameEnv {
  TETRIS_KEY: string;
  SLIDER_GAMETIME_SECONDS: number;
  TETRIS_GAMETIME_SECONDS: number;
  PAIRS_GAMETIME_SECONDS: number;
  MINESWEEPER_GAMETIME_SECONDS: number;
  WORDLE_GAMETIME_SECONDS: number;
  WORDLE_ATTEMPTS_PER_TIME_PERIOD: number;
  WORLDE_TIME_PERIOD_IN_HOURS: number;
}

export interface DbEnv {
  HOST: string;
  USER: string;
  PASSWORD: string;
  NAME: string;
  PORT: number;
}

export interface AuthEnv {
  THIRDWEB_AUTH_PRIVATE_KEY: string;
  THIRDWEB_AUTH_DOMAIN: string;
  CHAINID: string;
}

export interface AlchemyEnv {
  API_KEY: string;
  ALCHEMY_SEPOLIA_URL: string;
}

export interface GameLockEnv {
  OWNER_KEY: string;
}

type OptionalStringProperties<T> = {
  [K in keyof T]: string | undefined;
};

export interface EnvClassConstructorArgs {
  appEnv: OptionalStringProperties<AppEnv>;
  gameEnv: OptionalStringProperties<GameEnv>;
  dbEnv: OptionalStringProperties<DbEnv>;
  authEnv: OptionalStringProperties<AuthEnv>;
  alchemyEnv: OptionalStringProperties<AlchemyEnv>;
  gameLockEnv: OptionalStringProperties<GameLockEnv>;
}
