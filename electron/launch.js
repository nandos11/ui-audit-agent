const { spawn } = require("child_process");
const path = require("path");
const electronPath = require("electron");

const mode = process.argv[2] || "prod";
try {
  process.loadEnvFile(path.join(__dirname, "..", ".env"));
} catch {
  // The app can run with defaults when no local .env file exists.
}
const env = { ...process.env };

delete env.ELECTRON_RUN_AS_NODE;

if (mode === "dev") {
  env.ELECTRON_RENDERER_URL = env.ELECTRON_RENDERER_URL || "http://127.0.0.1:5173";
} else {
  delete env.ELECTRON_RENDERER_URL;
}

const child = spawn(electronPath, [path.join(__dirname, "main.js")], {
  env,
  stdio: "inherit"
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
