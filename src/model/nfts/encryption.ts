import crypto from "crypto";
import { connection } from "../../database/database";
import executeQuery from "../runGenericQuery";

export const getIv = async (): Promise<Buffer> => {
  try {
    const createTableQuery = `
    CREATE TABLE IF NOT EXISTS encrypted_data (
      id INT AUTO_INCREMENT PRIMARY KEY,
      iv VARBINARY(16) NOT NULL
    )
  `;

    await executeQuery(createTableQuery);

    const iv = await new Promise<Buffer>((resolve, reject) => {
      const checkTableQuery = `SELECT 1 FROM encrypted_data LIMIT 1`;
      connection.query(checkTableQuery, async (checkError, result) => {
        if (Array.isArray(result) && result.length === 0) {
          connection.query(createTableQuery, async (createError) => {
            if (createError) {
              reject(createError);
            } else {
              const iv = crypto.randomBytes(16);

              const saveIVQuery = `INSERT INTO encrypted_data (iv) VALUES (?)`;
              connection.query(saveIVQuery, [iv], async (saveError) => {
                if (saveError) {
                  reject(saveError);
                } else {
                  resolve(iv);
                }
              });
            }
          });
        } else {
          const getIVQuery = `SELECT iv FROM encrypted_data LIMIT 1`;
          connection.query(getIVQuery, async (getIVError, rows) => {
            if (getIVError) {
              reject(getIVError);
            } else if (Array.isArray(rows) && rows.length === 1) {
              const typedRows = rows as [{ iv: Buffer }];
              const existingIV = typedRows[0].iv;
              resolve(existingIV);
            } else {
              reject(new Error("No IV found in the encrypted_data table"));
            }
          });
        }
      });
    });
    return iv;
  } catch (e) {
    console.error("getIv-error:", e);
    throw e;
  }
};
