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

const ERR_NAME_DUPLICATE = "DUPLICATE ERROR";
function getErr_Duplicate({
  value,
  key,
}: {
  value: string;
  key: string;
}): Error {
  const duplicateError = new Error(`${value} duplicate in ${key}`);
  duplicateError.name = ERR_NAME_DUPLICATE;
  return duplicateError;
}

const ERR_NAME_DETAILS_MISSING = "ADDRESS OR NAME MISSING";
function getErr_AddressOrNameMissing(
  _userAddress: string,
  _userName: string
): Error {
  const addressOrNameMissingError = new Error(
    `userAddress:${_userAddress},userName:${_userName} - at least 1 missing`
  );

  addressOrNameMissingError.name = ERR_NAME_DETAILS_MISSING;

  return addressOrNameMissingError;
}

const ERR_NAME_USER_ADDRESS_MISSING = "ADDRESS MISSING";
function getErr_AddressMissing(_userAddress: unknown): Error {
  const addressMissingError = new Error(`userAddress:${_userAddress} missing`);

  addressMissingError.name = ERR_NAME_USER_ADDRESS_MISSING;

  return addressMissingError;
}

const ERR_NAME_ADDRESS_INVALID = "ADDRESS INVALID";
function getErr_AddressInvalid(_userAddress: string) {
  const addressInvalidError = new Error(`userAddress:${_userAddress},invalid`);

  addressInvalidError.name = ERR_NAME_ADDRESS_INVALID;
  return addressInvalidError;
}

const ERR_NAME_PFP_NONCE = "PFP NONCE ERROR";
function getErr_NoPfpNonce(): Error {
  const pfpNonceError = Error("Pfp Save Nonce incorrectly initialized");
  pfpNonceError.name = ERR_NAME_PFP_NONCE;
  return pfpNonceError;
}

const ERR_NAME_NO_IMG = "NO IMG";
function getErr_NoImgFound(_userAddress: string): Error {
  const noimgErr = new Error(`NO IMG FOUND FOR ADDRESS:${_userAddress}`);
  noimgErr.name = ERR_NAME_NO_IMG;

  return noimgErr;
}

const ERR_NAME_NO_USER_NAME = "NO USER NAME";
function getErr_NoUserNameFound(_userAddress: string): Error {
  const noUserNameErr = new Error(
    `NO USER NAME FOUND FOR ADDRESS:${_userAddress}`
  );
  noUserNameErr.name = ERR_NAME_NO_USER_NAME;

  return noUserNameErr;
}

function isHandledError(errName: string) {
  const handledErrorNames = [
    ERR_NAME_DUPLICATE,
    ERR_NAME_DETAILS_MISSING,
    ERR_NAME_USER_ADDRESS_MISSING,
    ERR_NAME_ADDRESS_INVALID,
    ERR_NAME_PFP_NONCE,
    ERR_NAME_NO_IMG,
    ERR_NAME_NO_USER_NAME,
  ];

  return handledErrorNames.includes(errName);
}

export {
  isHandledError,
  getErr_Duplicate,
  getErr_AddressInvalid,
  getErr_AddressMissing,
  getErr_AddressOrNameMissing,
  getErr_NoPfpNonce,
  getErr_NoImgFound,
  getErr_NoUserNameFound,
  ERR_NAME_PFP_NONCE,
};
