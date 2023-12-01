"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("./src/config/config");
exports.default = {
    schema: "./src/drizzle/schema/",
    out: "./src/drizzle/schema/generated",
    driver: "mysql2",
    dbCredentials: {
        user: config_1.env_Vars.Db.USER,
        password: config_1.env_Vars.Db.PASSWORD,
        host: config_1.env_Vars.Db.HOST,
        port: config_1.env_Vars.Db.PORT,
        database: config_1.env_Vars.Db.NAME,
    },
};
//# sourceMappingURL=drizzle.config.js.map