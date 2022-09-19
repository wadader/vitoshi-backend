import { Request, Response } from "express";
import { app, httpServer } from "./sockets/socket";
import {gameSocket  } from "./sockets/game/gameMainLoop";

const PORT = 4000;

app.get("/api", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

const game = gameSocket;

httpServer.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
});
