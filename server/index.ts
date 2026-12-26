import express from "express";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { setupAuth, registerAuthRoutes } from "./auth/authService";
import account from "./routes/account";
import { cleanupUploads } from "./storage/supabaseStorage";
import apiRoutes from "./routes/api";
import { registerUploadRoutes } from "./routes/uploads";
import { Problem, base } from "./http";

export async function createApp() {
  const app = express();
  const production = process.env.NODE_ENV === "production";
  if (production && (!process.env.BASE_URL || !base().startsWith("https://")))
    throw new Error("Set BASE_URL to the public HTTPS origin.");
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)
    throw new Error("Set a random SESSION_SECRET of at least 32 characters.");
  const images = ["'self'", "data:", "blob:"];
  if (process.env.SUPABASE_URL)
    images.push(new URL(process.env.SUPABASE_URL).origin);
  if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
  app.use(
    helmet({
      strictTransportSecurity: production,
      contentSecurityPolicy: {
        directives: {
          imgSrc: images,
          connectSrc: images,
          upgradeInsecureRequests: production ? [] : null,
        },
      },
    }),
  );
  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "private, no-store");
      const origin = req.get("origin");
      if (
        (origin && origin !== base()) ||
        req.get("sec-fetch-site") === "cross-site"
      )
        return next(new Problem(403, "Use the configured app origin."));
      if (
        ["POST", "PUT", "PATCH"].includes(req.method) &&
        Number(req.headers["content-length"]) > 0 &&
        !req.is("application/json")
      )
        return next(new Problem(415, "JSON required."));
      next();
    },
    express.json({ limit: "512kb" }),
    (req, _res, next) => {
      // Empty requests such as logout are valid. Let field validators reject missing input.
      req.body ??= {};
      next();
    },
  );
  app.use(
    [
      "/api/auth/login",
      "/api/auth/register",
      "/api/auth/forgot-password",
      "/api/auth/reset-password",
      "/api/auth/change-password",
      "/api/account/delete",
      "/api/auth/request-email-change",
      "/api/uploads/request-url",
    ],
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 30,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: "Please wait before trying again." },
    }),
  );
  app.post(
    "/api/household-members",
    rateLimit({ windowMs: 3600000, limit: 20 }),
  );
  await setupAuth(app);
  registerAuthRoutes(app);
  registerUploadRoutes(app);
  app.get("/api/service", (_req, res) =>
    res.json({
      operator: process.env.OPERATOR_NAME || null,
      support: process.env.SUPPORT_EMAIL || null,
      retention: process.env.RETENTION_NOTICE || null,
      photos: Boolean(
        process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
      ),
      mail: Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM),
      demo: process.env.NODE_ENV === "test",
    }),
  );
  app.use(account);
  app.use(apiRoutes);
  app.use("/api", (_req, res) =>
    res.status(404).json({ message: "Unknown API route." }),
  );
  if (production || process.env.SERVE_WEB === "1") {
    const dir = resolve("dist");
    app.use(express.static(dir));
    app.get("/{*splat}", (req, res, next) => {
      if (req.path.startsWith("/server/") || !req.accepts("html"))
        return next();
      res.sendFile(resolve(dir, "index.html"));
    });
  }
  const errors: express.ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem)
      return void res.status(err.status).json({ message: err.message });
    if (err instanceof ZodError)
      return void res.status(400).json({
        message: "Check the supplied fields.",
        fields: err.issues.map((i) => i.path.join(".")),
      });
    if (err?.code === "23505" || err?.cause?.code === "23505")
      return void res
        .status(409)
        .json({ message: "This record already exists." });
    if (err?.type === "entity.too.large")
      return void res.status(413).json({ message: "Request too large." });
    if (err?.type === "entity.parse.failed")
      return void res.status(400).json({ message: "Invalid JSON." });
    console.error(
      "Request failed",
      err?.name || "Error",
      err?.cause?.code || "",
    );
    res
      .status(500)
      .json({ message: "The server could not finish this request." });
  };
  app.use(errors);
  return app;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  createApp()
    .then((app) => {
      const clean = () =>
        cleanupUploads().catch(() => console.warn("Photo cleanup will retry."));
      if (process.env.SUPABASE_URL) {
        void clean();
        setInterval(clean, 60 * 60 * 1000).unref();
      }
      const port = Number(process.env.PORT || 3001);
      app.listen(port, process.env.HOST || "127.0.0.1", () =>
        console.log("Tend listening on port", port),
      );
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
