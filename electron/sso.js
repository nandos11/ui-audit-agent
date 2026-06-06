const { ipcMain, shell } = require("electron");
const http = require("http");

const LOGIN_BASE_URL =
  process.env.FORGIE_SSO_LOGIN_URL ||
  "https://dev.packagepreparationprocess.mer.pwc.com/code-generation";
const TIMEOUT_MS = Number(process.env.FORGIE_SSO_TIMEOUT_MS || 5 * 60 * 1000);

let token;
let activeServerShutdown;
let activeLoginPromise;

function decodeExpiration(value) {
  try {
    const payload = value.split(".")[1];
    if (!payload) return undefined;
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof claims.exp === "number" ? claims.exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

function isExpired(value) {
  const expiration = decodeExpiration(value);
  return expiration !== undefined && Date.now() >= expiration;
}

function buildLoginUrl(port) {
  const url = new URL(LOGIN_BASE_URL);
  url.searchParams.set("callbackPort", String(port));
  return url.toString();
}

function callbackSuccessPage() {
  return `<!doctype html>
<html><head><title>Login successful</title></head>
<body style="font-family:sans-serif;display:grid;place-items:center;height:100vh;margin:0">
  <div style="text-align:center"><h2>Login successful</h2><p>You can close this tab and return to UI Audit Agent.</p></div>
</body></html>`;
}

function startCallbackServer() {
  return new Promise((resolveSetup, rejectSetup) => {
    let resolveToken;
    let rejectToken;
    let settled = false;

    const tokenPromise = new Promise((resolve, reject) => {
      resolveToken = resolve;
      rejectToken = reject;
    });

    const server = http.createServer((request, response) => {
      const requestUrl = new URL(request.url || "/", "http://127.0.0.1");

      if (requestUrl.pathname !== "/provider/sso/callback") {
        response.writeHead(404, { "Content-Type": "text/plain" });
        response.end("Not found");
        return;
      }

      const accessToken = requestUrl.searchParams.get("token");
      const idToken = requestUrl.searchParams.get("idToken");
      const receivedToken = idToken && idToken !== "null" ? idToken : accessToken;

      if (!receivedToken) {
        response.writeHead(400, { "Content-Type": "text/plain" });
        response.end("Missing token");
        if (!settled) {
          settled = true;
          rejectToken(new Error("SSO callback received no token."));
        }
        return;
      }

      response.writeHead(200, { "Content-Type": "text/html" });
      response.end(callbackSuccessPage());
      if (!settled) {
        settled = true;
        resolveToken(receivedToken);
      }
    });

    server.once("error", rejectSetup);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolveSetup({
        port: address.port,
        waitForToken: () => tokenPromise,
        shutdown: () => {
          try {
            server.close();
          } catch {
            // The callback server may already be closed.
          }
        }
      });
    });
  });
}

async function login() {
  if (token && !isExpired(token)) return { token };

  token = undefined;
  activeServerShutdown?.();

  const { port, waitForToken, shutdown } = await startCallbackServer();
  activeServerShutdown = shutdown;
  const loginUrl = buildLoginUrl(port);
  await shell.openExternal(loginUrl);

  try {
    token = await Promise.race([
      waitForToken(),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("SSO login timed out. No callback was received within 5 minutes.")),
          TIMEOUT_MS
        )
      )
    ]);
    return { token, url: loginUrl };
  } finally {
    shutdown();
    activeServerShutdown = undefined;
  }
}

function setupSsoHandlers() {
  ipcMain.handle("sso:login", async () => {
    if (!activeLoginPromise) {
      activeLoginPromise = login().finally(() => {
        activeLoginPromise = undefined;
      });
    }
    return activeLoginPromise;
  });

  ipcMain.handle("sso:resolve-token", () => {
    if (!token) return null;
    if (isExpired(token)) {
      token = undefined;
      return null;
    }
    return token;
  });

  ipcMain.handle("sso:logout", () => {
    token = undefined;
    activeServerShutdown?.();
    activeServerShutdown = undefined;
  });
}

function stopSso() {
  token = undefined;
  activeServerShutdown?.();
  activeServerShutdown = undefined;
  activeLoginPromise = undefined;
}

module.exports = { setupSsoHandlers, stopSso };
