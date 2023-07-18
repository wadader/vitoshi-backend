import { ERR_DUPLICATE_ } from "./error";

interface PlayerRecord {
  address: string;
  pfp_location: string;
  user_name: string;
}

export type { PlayerRecord };

function getDuplicateError({
  value,
  key,
}: {
  value: string;
  key: string;
}): Error {
  const duplicateError = new Error(`${value} duplicate in ${key}`);
  duplicateError.name = ERR_DUPLICATE_;
  return duplicateError;
}
export { getDuplicateError };
