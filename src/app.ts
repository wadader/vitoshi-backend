import { Request, Response } from "express";
import { app, httpServer } from "./sockets/socket";
import { gameSocket } from "./sockets/game/gameMainLoop";
import { connection } from "./database/database";

//port number should be between 49152 & 65535
//https://stackoverflow.com/questions/44079039/run-node-js-on-cpanel-hosting-server
const PORT = 60003;

app.get("/", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

app.get("*", function (req, res) {
  console.log("404ing");
  res.json({ status: "404" });
});

const game = gameSocket;

const dbConnection = connection;

httpServer.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
});
