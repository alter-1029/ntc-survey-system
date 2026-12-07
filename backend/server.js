/**
 * NTC Guest Satisfaction Survey System — API Server
 * Vanilla Node.js + Express, JSON-file storage (see /data and /utils/jsonStore.js).
 * The storage layer is written so that swapping in a real database (e.g. MySQL)
 * later only means rewriting utils/jsonStore.js — routes/controllers stay the same.
 */

const express = require("express");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./routes/auth");
const responseRoutes = require("./routes/responses");
const questionRoutes = require("./routes/questions");
const categoryRoutes = require("./routes/categories");
const analyticsRoutes = require("./routes/analytics");
const divisionRoutes = require("./routes/divisions");

const app = express();
const PORT = process.env.PORT || 4179;
const APP_MODE = String(process.env.APP_MODE || "full").toLowerCase();
const frontendDir = path.join(__dirname, "..", "frontend");
app.set("trust proxy", 1);

app.use(cors());
app.use(express.json());

function apiBaseUrl() {
  const value = String(process.env.API_BASE_URL || "").trim().replace(/\/$/, "");
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  const hostname = value.includes(".") ? value : `${value}.onrender.com`;
  return `https://${hostname}`;
}

if (["public", "admin"].includes(APP_MODE)) {
  app.use((req, res, next) => {
    if (APP_MODE === "public" && req.path.startsWith("/admin/")) {
      return res.status(404).send("Not found");
    }
    if (APP_MODE === "admin" && req.path.startsWith("/public/")) {
      return res.status(404).send("Not found");
    }
    if (req.method !== "GET" || !req.path.endsWith(".html") || !apiBaseUrl()) return next();
    const requestedFile = path.resolve(frontendDir, `.${req.path}`);
    if (!requestedFile.startsWith(frontendDir + path.sep)) return next();

    const fs = require("fs");
    if (!fs.existsSync(requestedFile)) return next();

    const html = fs.readFileSync(requestedFile, "utf-8");
    const injection = `<script>window.NTC_API_BASE_URL=${JSON.stringify(apiBaseUrl())};</script>`;
    res.type("html").send(html.replace("<head>", `<head>${injection}`));
  });

  app.use(express.static(frontendDir));
  app.get("/", (req, res) => {
    res.redirect(APP_MODE === "admin" ? "/admin/login.html" : "/public/index.html");
  });
} else {
  app.use(express.static(frontendDir));
  app.get("/", (req, res) => {
    res.redirect("/public/index.html");
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/responses", responseRoutes);
  app.use("/api/questions", questionRoutes);
  app.use("/api/categories", categoryRoutes);
  app.use("/api/analytics", analyticsRoutes);
  app.use("/api/divisions", divisionRoutes);
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Fallback 404 for unknown API routes
app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.listen(PORT, () => {
  console.log(`NTC Guest Satisfaction API running on http://localhost:${PORT}`);
});
