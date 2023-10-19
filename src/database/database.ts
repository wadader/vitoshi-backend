import { drizzle } from "drizzle-orm/mysql2";
import { createConnection } from "mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { env_Vars } from "../config/config";
import * as completeSchema from "../drizzle/schema";
import { areGameTypesDefined } from "../model/headToHead/gameTypes";

export const connection = createConnection({
  host: env_Vars.Db.HOST,
  user: env_Vars.Db.USER,
  password: env_Vars.Db.PASSWORD,
  database: env_Vars.Db.NAME,
  port: env_Vars.Db.PORT,
});

connection.connect(function (err) {
  if (err) {
    console.error("error connecting db: " + err.stack);
    return;
  }
});

export const drizzleDb = drizzle(connection, {
  schema: completeSchema,
  mode: "default",
});

// this will automatically run needed migrations on the database
migrate(drizzleDb, { migrationsFolder: "./src/drizzle" })
  .then(() => {
    console.log("completed migrations");
    areGameTypesDefined();
  })
  .catch((err) => console.error("migrations failed:", err));
