import mysql from "mysql";
import { connection } from "../database/database";

export class Login {
  constructor() {
    console.log("construcing login model for nonces - should only run once");

    const createLoginTableQuery = `
            CREATE TABLE IF NOT EXISTS
                login (
                    nonce VARCHAR(16) PRIMARY KEY
                       )`;

    connection.query(createLoginTableQuery, async function (err, result) {
      if (err) {
        console.error("error creating login table - ", err);
      } else if (result) {
        console.log("login table creation success");
      }
    });
  }

  readonly saveNonce = (_nonce: string) => {
    connection.query(
      this.saveNonceQuery(_nonce),
      (error: unknown, results: unknown, fields: unknown) => {
        if (results) {
        } else if (error) {
          console.error(error, "error saving new login nonce");
        }
      }
    );
  };

  readonly geDoesNonceExist = async (_nonce: string): Promise<boolean> => {
    const getNonceResult = await this.getSelectNoncePromise(_nonce);
    if (getNonceResult.length) {
      return true;
    }
    return false;
  };

  private saveNonceQuery = (_nonce: string) => {
    return mysql.format(
      `
    INSERT INTO
        login
    SET
        nonce = ?`,
      [_nonce]
    );
  };

  private getSelectNoncePromise = (_nonce: string) => {
    return new Promise<{ nonce: string }[]>(function (resolve, reject) {
      const getNonceQuery = mysql.format(
        `
SELECT
    nonce
FROM
    login
WHERE
    nonce = ?`,
        [_nonce]
      );

      connection.query(getNonceQuery, function (err, result) {
        if (err) {
          reject(err);
        }
        if (result) {
          resolve(result);
        }
      });
    });
  };
}
