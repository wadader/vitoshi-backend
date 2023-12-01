import { drizzle } from "drizzle-orm/mysql2";
import { createConnection, createPool } from "mysql2";
import { env_Vars } from "../config/config";
import * as completeSchema from "../drizzle/schema/schema";

export const connection = createPool({
  host: env_Vars.Db.HOST,
  user: env_Vars.Db.USER,
  password: env_Vars.Db.PASSWORD,
  database: env_Vars.Db.NAME,
  port: env_Vars.Db.PORT,
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 10, // max idle connections, the default value is the same as `connectionLimit`
  idleTimeout: 60000, // idle connections timeout, in milliseconds, the default value 60000
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

// export const connection = createConnection({
//   host: env_Vars.Db.HOST,
//   user: env_Vars.Db.USER,
//   password: env_Vars.Db.PASSWORD,
//   database: env_Vars.Db.NAME,
//   port: env_Vars.Db.PORT,
// });

// connection.connect(function (err) {
//   if (err) {
//     console.error("error connecting db: " + err.stack);
//     return;
//   }
// });

export const drizzleDb = drizzle(connection, {
  schema: completeSchema,
  mode: "default",
});
