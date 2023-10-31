import { WalletAddress, isWalletAddress } from "./headToHead";

interface AuthenticatedRequest {
  userAddress: WalletAddress;
}

interface HigherNumberPlayRequest extends AuthenticatedRequest {
  higherNumberId: number;
  submittedNumber: number;
}

function isHigherNumberPlayRequest(
  _obj: unknown
): _obj is HigherNumberPlayRequest {
  return (
    typeof _obj === "object" &&
    _obj !== null &&
    "higherNumberId" in _obj &&
    typeof _obj.higherNumberId === "number" &&
    "submittedNumber" in _obj &&
    typeof _obj.submittedNumber === "number" &&
    "userAddress" in _obj &&
    typeof _obj.userAddress === "string" &&
    isWalletAddress(_obj.userAddress)
  );
}

export type { HigherNumberPlayRequest };

export { isHigherNumberPlayRequest };
