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

const ERR_NAME_DUPLICATE = "DUPLICATE_ERROR";
const ERR_NAME_DETAILS_MISSING = "ADDRESS_OR_NAME_MISSING";
const ERR_NAME_USER_ADDRESS_MISSING = "ADDRESS_MISSING";
const ERR_NAME_ADDRESS_INVALID = "ADDRESS_INVALID";
const ERR_NAME_PFP_NONCE = "PFP_NONCE_ERROR";
const ERR_NAME_NO_IMG = "NO_IMG";
const ERR_NAME_NO_USER_NAME = "NO_USER_NAME";
const ERR_NAME_INVALID_FILE ="INVALID FILE";
const ERR_USERNAME_INVALID = "INVALID_USERNAME";
const ERR_NO_PROFILE = "NO PROFILE FOUND"

function createCustomError(name: string, message: string): Error {
  const err = new Error(message);
  err.name = name;
  return err;
}

function getErr_Duplicate({ value, key }: { value: string; key: string }): Error {
  return createCustomError(ERR_NAME_DUPLICATE, `${value} duplicate in ${key}`);
}

function getErr_AddressOrNameMissing(userAddress: string, userName: string): Error {
  return createCustomError(ERR_NAME_DETAILS_MISSING, `userAddress:${userAddress},userName:${userName} - at least 1 missing`);
}

function getErr_AddressInvalid(userAddress: string): Error {
  return createCustomError(ERR_NAME_ADDRESS_INVALID, `userAddress:${userAddress},invalid`);
}

function getErr_NoPfpNonce(): Error {
  return createCustomError(ERR_NAME_PFP_NONCE, "Pfp Save Nonce incorrectly initialized");
}

function getErr_NoImgFound(userAddress: string): Error {
  return createCustomError(ERR_NAME_NO_IMG, `NO IMG FOUND FOR ADDRESS:${userAddress}`);
}

function getErr_InvalidUserName(userAddress: string, userName: string): Error {
  return createCustomError(ERR_NAME_DUPLICATE, `USERNAME FOR PROFILE CREATION OF ADDRESS:${userAddress} IS --${userName}--, WHILE REQUIREMENTS ARE > 4 AND < 20`);
}

function getErr_ProfileNotCreated(userAddress: string): Error {
  return createCustomError(ERR_NO_PROFILE, `NO PROFILE CREATED FOR ${userAddress}`);
}


const profileNotFoundSqlMessage = "Column 'player_id' cannot be null";

function isHandledError(errName: string): boolean {
  const handledErrorNames = [
    ERR_NAME_DUPLICATE,
    ERR_NAME_DETAILS_MISSING,
    ERR_NAME_USER_ADDRESS_MISSING,
    ERR_NAME_ADDRESS_INVALID,
    ERR_NAME_PFP_NONCE,
    ERR_NAME_NO_IMG,
    ERR_NAME_NO_USER_NAME,
    ERR_USERNAME_INVALID,
    ERR_NO_PROFILE
  ];

  return handledErrorNames.includes(errName);
}

function returnErrorObject(_code:number,_message:string){
  return ({code:_code,message:_message})
}

export {
  isHandledError,
  getErr_Duplicate,
  getErr_AddressInvalid,
  getErr_AddressOrNameMissing,
  getErr_NoPfpNonce,
  getErr_NoImgFound,
  getErr_InvalidUserName,
  getErr_ProfileNotCreated,
  ERR_NAME_PFP_NONCE,
  ERR_NAME_DUPLICATE,
  ERR_NAME_INVALID_FILE,
  ERR_NO_PROFILE,
  
  profileNotFoundSqlMessage,

  returnErrorObject
};
