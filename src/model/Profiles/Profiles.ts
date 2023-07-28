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

import { PlayerRecord } from "../../types/player";
import { userAvatarsDir } from "../../middleware/images/images";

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
                    user_name varchar(22),
                    pfp_filename varchar(255),
                    UNIQUE (user_address),
                    UNIQUE (user_name),
                    UNIQUE (pfp_filename)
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
    _pfpFilename: string,
    _userName: string
  ) => {
    try {
      const playerRecord: PlayerRecord = {
        user_address: _address,
        pfp_filename: _pfpFilename,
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
                const sqlMessage = error.sqlMessage;
                if (sqlMessage) {
                  const duplicate = extractDuplicate(sqlMessage);
                  const duplicateError = getErr_Duplicate(duplicate);
                  reject(duplicateError);
                }
              }
            } else {
              resolve({ createdPlayerId: results.insertId });
            }
          }
        );
      });
    } catch (e) {
      console.error("Players-create-e:", e);
      throw e;
    }
  };

  updatePfp = async (_address: string, _newPfpFilename: string) => {
    const updateImageQuery = `
    UPDATE
      players
    SET
      pfp_filename = ?
    WHERE
      user_address = ?
    `;

    const updatePfpPromise = new Promise<void>((resolve, rejects) => {
      connection.query(
        updateImageQuery,
        [_newPfpFilename, _address],
        function (err, results) {
          if (err) rejects(err);
          else resolve(results);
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
            pfp_filename
        FROM
            players
        WHERE
            user_address = ?
            `;

    const getImgForAddrPromise = new Promise<[{ pfp_filename: string }]>(
      (resolve, reject) => {
        connection.query(
          getImgForAddressQuery,
          [userAddress],
          function (error, results, fields) {
            if (error) reject(error);
            if (!results || !results.length)
              reject(getErr_NoImgFound(userAddress));
            resolve(results);
          }
        );
      }
    );

    const previousFilename = (await getImgForAddrPromise)[0].pfp_filename;
    return `${userAvatarsDir}/${previousFilename}`;
  };

  public getProfileDetailsAddress = async (
    userAddress: string
  ): Promise<{ user_name: string; pfp_filename: string } | null> => {
    const getImgForAddressQuery = `
        SELECT
            user_name,pfp_filename
        FROM
            players
        WHERE
            user_address = ?
            `;

    const getImgForAddrPromise = new Promise<
      [{ user_name: string; pfp_filename: string }] | null
    >((resolve, reject) => {
      connection.query(
        getImgForAddressQuery,
        [userAddress],
        function (error, results, fields) {
          if (error) reject(error);
          if (!results || !results.length) resolve(null);
          resolve(results);
        }
      );
    });
    const userNameArr = await getImgForAddrPromise;
    if (userNameArr) return userNameArr[0];
    return userNameArr;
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
    return { value, key };
  } else {
    throw "duplicate entry message incorrectly formatter";
  }
}
