import mysql from "mysql";
import * as dotenv from "dotenv"; // see https://github.com/motdotla/dotenv#how-do-i-use-dotenv-with-import
dotenv.config();

export const connection = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  port: Number(process.env.DB_PORT),
});

connection.connect(function (err) {
  if (err) {
    console.error("error connecting db: " + err.stack);
    return;
  }

  console.log("database connected as id " + connection.threadId);
});
