import { Request, Response } from "express";
import { app, httpServer } from "./sockets/socket";
import { playerSocket as playerSocketImport } from "./sockets/controllers/playerController";

const PORT = 4000;

app.get("/api", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

const playerSocket = playerSocketImport;

httpServer.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
});
