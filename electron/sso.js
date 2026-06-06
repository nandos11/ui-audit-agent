const { ipcMain, net, shell } = require("electron");
const { randomUUID } = require("crypto");
const http = require("http");

const LOGIN_BASE_URL =
  process.env.FORGIE_SSO_LOGIN_URL ||
  "https://dev.packagepreparationprocess.mer.pwc.com/code-generation";
const SSO_MODE = (process.env.FORGIE_SSO_MODE || "user_login_state").trim().toLowerCase();
const TOKEN_URL = process.env.FORGIE_SSO_TOKEN_URL || `${LOGIN_BASE_URL}/api/token`;
const AUTH_CHECK_URL =
  process.env.FORGIE_SSO_AUTH_CHECK_URL || `${LOGIN_BASE_URL}/api/auth-check`;
const USER_LOGIN_STATE_PARAM = process.env.FORGIE_SSO_STATE_PARAM || "userLoginStateId";
const FIXED_USER_LOGIN_STATE_ID = process.env.FORGIE_USER_LOGIN_STATE_ID || "";
const POLL_INTERVAL_MS = Number(process.env.FORGIE_SSO_POLL_INTERVAL_MS || 2000);
const TIMEOUT_MS = Number(process.env.FORGIE_SSO_TIMEOUT_MS || 5 * 60 * 1000);
const REQUEST_TIMEOUT_MS = Number(process.env.FORGIE_SSO_REQUEST_TIMEOUT_MS || 10 * 1000);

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

function buildStateUrl(baseUrl, stateId) {
  const url = new URL(baseUrl);
  url.searchParams.set(USER_LOGIN_STATE_PARAM, stateId);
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

async function checkToken(value) {
  try {
    const response = await net.fetch(AUTH_CHECK_URL, {
      headers: { Authorization: `Bearer ${value}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    return response.ok;
  } catch {
    return false;
  }
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function pollForToken(stateId) {
  const deadline = Date.now() + TIMEOUT_MS;
  const tokenUrl = buildStateUrl(TOKEN_URL, stateId);

  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);

    try {
      const response = await net.fetch(tokenUrl, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!response.ok) continue;

      const data = await response.json().catch(() => undefined);
      const picked = data?.idToken ?? data?.token;
      if (typeof picked === "string" && picked) return picked;
    } catch {
      // Keep polling until timeout. The login page may not have finished yet.
    }
  }

  throw new Error("SSO login timed out. No token was received within 5 minutes.");
}

async function loginWithUserState() {
  if (token && !isExpired(token) && (await checkToken(token))) {
    return { token, url: LOGIN_BASE_URL };
  }

  token = undefined;
  const stateId = FIXED_USER_LOGIN_STATE_ID || randomUUID();
  const loginUrl = buildStateUrl(LOGIN_BASE_URL, stateId);

  await shell.openExternal(loginUrl);
  token = await pollForToken(stateId);
  return { token, url: loginUrl };
}

async function loginWithCallbackPort() {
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

async function login() {
  if (SSO_MODE === "callback_port") {
    return loginWithCallbackPort();
  }
  return loginWithUserState();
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
