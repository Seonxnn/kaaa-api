import cors from "cors";
import express from "express";
import { config } from "./config.js";
import { UpstreamError } from "./http.js";
import { router } from "./routes.js";

const app = express();

app.use(cors({ origin: config.corsOrigin === "*" ? true : config.corsOrigin }));
app.use(express.json());
app.use(router);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof UpstreamError) {
    res.status(502).json({ error: error.message, upstreamStatus: error.status, upstreamUrl: error.url });
    return;
  }

  const message = error instanceof Error ? error.message : "Unknown error";
  res.status(500).json({ error: message });
});

app.listen(config.port, () => {
  console.log(`KAA scraper API listening on http://localhost:${config.port}`);
});
