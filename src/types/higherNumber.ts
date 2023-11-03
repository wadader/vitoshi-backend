interface HigherNumberScoreObject {
  submittedNumber: number;
}

function isHigherNumberScoreObject(
  _obj: unknown
): _obj is HigherNumberScoreObject {
  return (
    typeof _obj === "object" &&
    _obj !== null &&
    "submittedNumber" in _obj &&
    typeof _obj.submittedNumber === "number"
  );
}

export type { HigherNumberScoreObject };

export { isHigherNumberScoreObject };
