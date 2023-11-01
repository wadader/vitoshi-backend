import { WalletAddress, isWalletAddress } from "./headToHead";

interface AuthenticatedRequest {
  userAddress: WalletAddress;
}

interface HigherNumberPlayRequest extends AuthenticatedRequest {
  headToHeadRecordId: number;
  submittedNumber: number;
}

function isHigherNumberPlayRequest(
  _obj: unknown
): _obj is HigherNumberPlayRequest {
  return (
    typeof _obj === "object" &&
    _obj !== null &&
    "headToHeadRecordId" in _obj &&
    typeof _obj.headToHeadRecordId === "number" &&
    "submittedNumber" in _obj &&
    typeof _obj.submittedNumber === "number" &&
    "userAddress" in _obj &&
    typeof _obj.userAddress === "string" &&
    isWalletAddress(_obj.userAddress)
  );
}

export type { HigherNumberPlayRequest };

export { isHigherNumberPlayRequest };
