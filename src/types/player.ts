import { type } from "os";

interface PlayerRecord {
  address: string;
  pfp_location: string;
  user_name: string;
}

export type { PlayerRecord };

const duplicateError = new Error("some player property duplicated");

export { duplicateError };
