import express from "express";
import { prisma } from "./lib/prisma";
import "dotenv/config";
const app = express();

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    message: "Welcome to TableTurn API",
  });
});




app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "ok",
      service: "tableturn-api",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    res.status(503).json({
      status: "error",
      service: "tableturn-api",
      database: "disconnected",
    });
  }
});
export default app;