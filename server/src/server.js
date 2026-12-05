import "dotenv/config";
import http from "node:http";
import { Server } from "socket.io";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { validateEnvironment } from "./config/env.js";

const port = Number(process.env.PORT || 5000);
const httpServer = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((value) => value.trim());
const io = new Server(httpServer, { cors: { origin: allowedOrigins, credentials: true } });

app.set("io", io);
io.on("connection", (socket) => {
  socket.on("disconnect", () => {});
});

validateEnvironment();
await connectDatabase();
httpServer.listen(port, () => console.log(`AgriConnect API listening on port ${port}`));
