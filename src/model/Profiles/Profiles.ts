import { isAddress } from "ethers/lib/utils";
import { connection } from "../../database/database";
import {
  getErr_AddressInvalid,
  getErr_AddressOrNameMissing,
  getErr_Duplicate,
  getErr_InvalidUserName,
  getErr_NoImgFound,
  getErr_NoPfpNonce,
} from "../../types/error";

import { ProfileRecordWithLocation } from "../../types/player";
import { ResultSetHeader } from "mysql2";

class Profiles {
  constructor() {
    function createPlayersTable() {
      let createPlayersTablePromise = new Promise<void>(function (
        resolve,
        reject
      ) {
        const createPlayersTableQuery = `CREATE TABLE IF NOT EXISTS players (
                    player_id INT AUTO_INCREMENT PRIMARY KEY,
                    user_address char(42) NOT NULL,
                    user_name varchar(22) NOT NULL,
                    pfp_location varchar(255) NOT NULL,
                    UNIQUE (user_address),
                    UNIQUE (user_name),
                    UNIQUE (pfp_location)
                  )`;
        connection.query(createPlayersTableQuery, async function (err, result) {
          if (err) {
            console.error(err, "error creating players table");
            reject(err);
          } else if (result) {
            resolve();
          }
        });
      });

      createPlayersTablePromise
        .then(() => {
          console.log(
            "constructed players class. This message will appear once"
          );
        })
        .catch((e) => {
          console.error("error constructing players");
          throw e;
        });
    }
    createPlayersTable();
  }

  create = async (
    _address: string,
    _userName: string,
    _pfpLocation: string
  ) => {
    try {
      const playerRecord: ProfileRecordWithLocation = {
        user_address: _address,
        pfp_location: _pfpLocation,
        user_name: _userName,
      };

      return new Promise<{ createdPlayerId: number }>((resolve, reject) => {
        connection.query(
          "INSERT INTO players SET ?",
          playerRecord,
          (error, results) => {
            if (error) {
              console.error("create error:", error);
              if (error.code === "ER_DUP_ENTRY") {
                const sqlMessage = error.message;
                if (sqlMessage) {
                  const duplicate = extractDuplicate(sqlMessage);
                  if (duplicate) {
                    const duplicateError = getErr_Duplicate(duplicate);
                    reject(duplicateError);
                  } else {
                    reject("something went wrong");
                  }
                }
              }
            } else {
              const okPacket = results as ResultSetHeader;
              resolve({ createdPlayerId: okPacket.insertId });
            }
          }
        );
      });
    } catch (e) {
      console.error("Players-create-e:", e);
      throw e;
    }
  };

  updatePfp = async (_address: string, _newPfpLocation: string) => {
    const updateImageQuery = `
    UPDATE
      players
    SET
      pfp_location = ?
    WHERE
      user_address = ?
    `;

    const updatePfpPromise = new Promise<void>((resolve, rejects) => {
      connection.query(
        updateImageQuery,
        [_newPfpLocation, _address],
        function (err, results) {
          if (err) rejects(err);
          else resolve();
        }
      );
    });
    await updatePfpPromise;
  };

  public getImageLocationForAddress = async (
    userAddress: string
  ): Promise<string> => {
    const getImgForAddressQuery = `
        SELECT
            pfp_location
        FROM
            players
        WHERE
            user_address = ?
            `;

    const getImgForAddrPromise = new Promise<[{ pfp_location: string }]>(
      (resolve, reject) => {
        connection.query(
          getImgForAddressQuery,
          [userAddress],
          function (error, results, fields) {
            if (error) reject(error);
            if (!results || (Array.isArray(results) && !results.length))
              reject(getErr_NoImgFound(userAddress));
            resolve(results as [{ pfp_location: string }]);
          }
        );
      }
    );

    return (await getImgForAddrPromise)[0].pfp_location;
  };

  public getProfileDetailsAddress = async (
    userAddress: string
  ): Promise<
    | { user_name: string; pfp_location: string }
    | { user_name: null; pfp_location: null }
    | null
  > => {
    const getProfileForAddressQ = `
        SELECT
            user_name,pfp_location
        FROM
            players
        WHERE
            user_address = ?
            `;

    const ProfileForAddress = new Promise<
      [{ user_name: string; pfp_location: string }] | null
    >((resolve, reject) => {
      connection.query(
        getProfileForAddressQ,
        [userAddress],
        function (error, results, fields) {
          if (error) reject(error);
          if (!results || (Array.isArray(results) && !results.length))
            resolve(null);
          resolve(
            results as [{ user_name: string; pfp_location: string }] | null
          );
        }
      );
    });
    const profileArr = await ProfileForAddress;
    if (profileArr) return profileArr[0];
    return profileArr;
  };

  public validateCreatePlayerFields(
    userAddress: string,
    userName: string
  ): Error | null {
    if (!userAddress || !userName) {
      return getErr_AddressOrNameMissing(userAddress, userName);
    }

    if (!isAddress(userAddress)) return getErr_AddressInvalid(userAddress);

    if (userName.length < 4 || userName.length > 20) {
      return getErr_InvalidUserName(userAddress, userName);
    }

    return null;
  }
}

export { Profiles };

function extractDuplicate(sqlMessage: string) {
  const pattern = /Duplicate entry '(.*?)' for key '(.*?)'/;
  const match = sqlMessage.match(pattern);
  if (match) {
    const value = match[1];
    const key = match[2];
    if (value && key) return { value, key };
  } else {
    throw "duplicate entry message incorrectly formatter";
  }
}
