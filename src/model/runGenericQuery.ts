import { Connection, ResultSetHeader } from "mysql2";
import { connection } from "../database/database";

export default function executeQuery(
  query: string,
  values?: any[]
): Promise<QueryResponse> {
  return new Promise((resolve, reject) => {
    connection.query(query, values, (error, results) => {
      const resultsTyped = results as ResultSetHeader;
      if (error) {
        console.error("Query execution failed:", error);
        reject({ success: false });
        return;
      }

      const insertedId = resultsTyped.insertId;
      const successResponse: QueryResponse = { success: true };

      if (insertedId !== undefined && insertedId !== null) {
        successResponse.insertedId = insertedId;
      }

      resolve(successResponse);
    });
  });
}

interface QueryResponse {
  success: boolean;
  insertedId?: number;
}
