import "dotenv/config";
import { createServer } from "node:http";

import app from "./app";
import { assertAuthConfigured } from "./lib/auth";
import { startRealtime } from "./realtime";

assertAuthConfigured();

const PORT = Number(process.env.PORT) || 4000;
const server = createServer(app);
startRealtime(server);

server.listen(PORT, "0.0.0.0", () => {
  console.log(`TableTurn API running on port ${PORT}`);
});
