import { Request, Response } from "express";
import { app, httpServer } from "./sockets/socket";

const PORT = 4000;

app.get("/api", (req: Request, res: Response) => {
  res.json({
    message: "Hello world",
  });
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
});
