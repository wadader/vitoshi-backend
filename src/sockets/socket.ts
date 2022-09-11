import express from "express";
import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";

import {ClientToServerEvents, InterServerEvents, ServerToClientEvents, SocketData} from "./types"

const app = express();
app.use(cors());

const httpServer = createServer();
const socketIO = new Server<ClientToServerEvents,ServerToClientEvents,InterServerEvents, SocketData>(httpServer, {
  cors: {
    origin: "http://localhost:3000",
  },
});


export { app, socketIO, httpServer };