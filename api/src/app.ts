import "dotenv/config";
import express, { Request, Response } from "express";
import { prisma } from "./lib/prisma";
import { errorHandler } from "./lib/error-handler";
import { getOutletMenu, menuRoutes } from "./modules/menu";
import { kitchenRoutes, orderRoutes } from "./modules/orders/orders.routes";

const app = express();

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    message: "Welcome to TableTurn API",
  });
});

async function healthHandler(_req: Request, res: Response) {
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
}

// Health checks: /health kept for Docker/Render; /api/v1/health required by Annexure A.3
app.get("/health", healthHandler);
app.get("/api/v1/health", healthHandler);

// Fixed Annexure A.3 route: guest/cashier outlet menu
app.get("/api/v1/outlets/:outletId/menu", getOutletMenu);

// Menu management routes
app.use("/api/v1/menu", menuRoutes);

// Orders and kitchen tickets (Annexure A.3)
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/kitchen", kitchenRoutes);

// Must stay last: turns thrown errors into JSON
app.use(errorHandler);

export default app;
