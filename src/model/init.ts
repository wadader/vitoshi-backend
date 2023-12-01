import { migrate } from "drizzle-orm/mysql2/migrator";
import { Profiles } from "./Profiles/Profiles";
import { Wordle } from "./wordle/wordle";
import { areGameTypesDefined } from "./headToHead/gameTypes";
import { drizzleDb } from "../database/database";
import { areTraitCategoriesAndValuesDefined } from "./traits/traits";
import { Encryption } from "../utils/Encryption";
import structuredClone from "@ungap/structured-clone";

if (!("structuredClone" in globalThis)) {
  // @ts-ignore
  globalThis.structuredClone = structuredClone;
}

let profiles: Profiles;
let wordle: Wordle;
let encryptor: Encryption;

async function init() {
  try {
    profiles = new Profiles();
    await profiles.createPlayersTable();

    // this will automatically run needed migrations on the database
    await migrate(drizzleDb, {
      migrationsFolder: "./src/drizzle/schema/configured",
    });

    console.log("completed migrations");
    areGameTypesDefined();
    areTraitCategoriesAndValuesDefined();
  } catch (err) {
    console.error("migrations failed:", err);
    throw err;
  }

  wordle = new Wordle();
  encryptor = new Encryption();
  encryptor.init();
}

init();

export { profiles, wordle, encryptor };
