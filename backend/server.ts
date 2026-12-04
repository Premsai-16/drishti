// Load environment variables first
import "dotenv/config";

import express, { Request, Response, NextFunction } from "express";
import http from "http";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality, type Session } from "@google/genai";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { SERVER_CONFIG, validateConfig } from "./config.js";
import visionRouter from "./routes/vision.js";
import intentRouter from "./routes/intent.js";
import transcribeRouter from "./routes/transcribe.js";
import ttsRouter from "./routes/tts.js";

validateConfig();

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "*",
    methods: ["GET", "POST", "OPTIONS"],
  }),
);

// Body parsing
// Images arrive as base64 (about 4.5 MB of binary data at most), so allow some JSON overhead.
app.use(express.json({ limit: "7mb" }));

// Rate limiting
const limiter = rateLimit({
  windowMs: SERVER_CONFIG.RATE_LIMIT_WINDOW,
  limit: SERVER_CONFIG.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Rate limit exceeded. Please try again later." },
});
app.use("/api/", limiter);

// API Routes
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/models", async (_req: Request, res: Response) => {
  // This will be called on startup to report available models
  res.json({
    configured: {
      vision: SERVER_CONFIG.MODEL_VISION,
      fast: SERVER_CONFIG.MODEL_FAST,
      live: SERVER_CONFIG.MODEL_LIVE,
      transcribe: SERVER_CONFIG.MODEL_TRANSCRIBE,
      tts: SERVER_CONFIG.MODEL_TTS,
    },
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/vision", visionRouter);
app.use("/api/intent", intentRouter);
app.use("/api/transcribe", transcribeRouter);
app.use("/api/tts", ttsRouter);
app.use("/api", (_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

// Health check endpoint (for debugging)
app.get("/server-status", (_req: Request, res: Response) => {
  res.json({
    status: "running",
    port: SERVER_CONFIG.PORT,
    hasApiKey: !!SERVER_CONFIG.GEMINI_API_KEY,
    modelVision: SERVER_CONFIG.MODEL_VISION,
    modelFast: SERVER_CONFIG.MODEL_FAST,
    modelLive: SERVER_CONFIG.MODEL_LIVE,
  });
});

// Serve the production UI and its recognition resources from the same origin.
const webRoot = fileURLToPath(new URL(
  import.meta.url.endsWith("/dist/server.js") ? "../../dist/" : "../dist/",
  import.meta.url,
));
app.use(helmet.contentSecurityPolicy({
  directives: {
    scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
    workerSrc: ["'self'", "blob:"],
    connectSrc: ["'self'", "data:", "blob:"],
    upgradeInsecureRequests: null,
  },
}));
app.use(express.static(webRoot));

// JSON errors (for example an oversized or malformed request body).
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(err);
  const status = (err as { status?: number }).status ?? 500;
  res.status(status).json({
    error: status === 413 ? "Request too large." : status < 500 ? "Invalid request." : "Server error.",
  });
});

// WebSocket upgrade handler for Live sessions
server.on("upgrade", (request, socket, head) => {
  if (request.url === "/live") {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  } else {
    socket.destroy();
  }
});

wss.on("connection", async (ws) => {
  if (!SERVER_CONFIG.GEMINI_API_KEY) {
    ws.close(1011, "Live service is not configured");
    return;
  }
  const ai = new GoogleGenAI({ apiKey: SERVER_CONFIG.GEMINI_API_KEY });
  let session: Session | undefined;
  ws.on("close", () => session?.close());
  ws.on("error", () => session?.close());
  try {
    session = await ai.live.connect({
      model: SERVER_CONFIG.MODEL_LIVE,
      config: { responseModalities: [Modality.AUDIO] },
      callbacks: {
        onmessage: (message) => {
          if (ws.readyState === WebSocket.OPEN)
            ws.send(JSON.stringify(message));
        },
        onerror: () => ws.close(1011, "Live provider unavailable"),
        onclose: () => ws.close(),
      },
    });
    if (ws.readyState !== WebSocket.OPEN) {
      session.close();
      return;
    }
    ws.on("message", (raw) => {
      try {
        const input = JSON.parse(raw.toString());
        if (typeof input.text === "string" && input.text.trim())
          session?.sendClientContent({ turns: input.text, turnComplete: true });
        else if (
          typeof input.data === "string" &&
          ["audio/pcm;rate=16000", "image/jpeg"].includes(input.mimeType)
        )
          session?.sendRealtimeInput({
            media: { data: input.data, mimeType: input.mimeType },
          });
        else ws.close(1008, "Unsupported live input");
      } catch {
        ws.close(1007, "Invalid live message");
      }
    });
    ws.send(JSON.stringify({ type: "ready" }));
  } catch {
    ws.close(1011, "Live provider unavailable");
  }
});

const PORT = SERVER_CONFIG.PORT;
server.listen(PORT, () => {
  console.log(`🚀 Drishti AI server listening on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log(`   Models: http://localhost:${PORT}/api/models`);
});

export default app;
