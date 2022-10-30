import { NextFunction, Request, Response } from "express";
import { connection } from "../../database/database";
import { ErrorI } from "./types";

export const verifyUser = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userAddress = req.headers.useraddress;
    const userKey = req.headers.userkey;

    console.log(userAddress, "auth userAdd");
    console.log(userKey, "auth userKey");

    const getUserKeyForAddressPromise = new Promise<[{ userKey: string }]>(
      function (resolve, reject) {
        connection.query(
          "SELECT userKey from users WHERE userAddress = ?",
          [userAddress],
          function (error, results, fields) {
            if (error) {
              reject(error);
            } else {
              resolve(results);
            }
          }
        );
      }
    );
    const getUserKeyForAddress = await getUserKeyForAddressPromise;

    const fetchedKey =
      getUserKeyForAddress.length && getUserKeyForAddress[0].userKey;

    console.log(fetchedKey, "fetchedKey");

    if (fetchedKey === userKey) {
      if (!req.body.userAddress) req.body.userAddress = userAddress;
      if (!req.body.contestant) req.body.contestant = req.headers.contestant;
      next();
    } else {
      const err: ErrorI = new Error("User not verified");
      err.status = 401;
      return next(err);
    }
  } catch (err) {
    console.log(err, "auth error");
    res.status(500).json({ err });
  }
};
