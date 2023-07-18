export interface ErrorI extends Error {
  status?: number;
}

export interface NoGameForContestant {
  message: "no game found for contestant";
  game:
    | "pairs"
    | "slider"
    | "minesweeper"
    | "skippingStones"
    | "tetris"
    | "wheresVitoshi"
    | "wordle";
}

export const ERR_DUPLICATE_ = "DUPLICATE_ERROR";

export const ERR_USER_DETAILS_MISSING = "ADDRESS OR NAME MISSING";

export const ERR_USER_ADDRESS_MISSING = "ADDRESS MISSING";

export const ERR_ADDRESS_INVALID = "ADDRESS INVALID";

export function getAddressOrNameMissingError(
  _userAddress: string,
  _userName: string
) {
  const addressOrNameMissingError = new Error(
    `userAddress:${_userAddress},userName:${_userName} - at least 1 missing`
  );

  addressOrNameMissingError.name = ERR_USER_DETAILS_MISSING;

  return addressOrNameMissingError;
}

export function getAddressMissingError(_userAddress: unknown) {
  const addressMissingError = new Error(`userAddress:${_userAddress} missing`);

  addressMissingError.name = ERR_USER_ADDRESS_MISSING;

  return addressMissingError;
}

export function getAddressInvalidError(_userAddress: string) {
  const addressInvalidError = new Error(`userAddress:${_userAddress},invalid`);

  addressInvalidError.name = ERR_ADDRESS_INVALID;

  return addressInvalidError;
}
