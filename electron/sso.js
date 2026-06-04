const { ipcMain, net, shell } = require("electron");

const LOGIN_BASE_URL =
  process.env.FORGIE_SSO_LOGIN_URL ||
  "https://dev.packagepreparationprocess.mer.pwc.com/code-generation";
const TOKEN_BASE_URL =
  process.env.FORGIE_SSO_TOKEN_URL || `${LOGIN_BASE_URL}/api/token`;
const AUTH_CHECK_URL =
  process.env.FORGIE_SSO_AUTH_CHECK_URL || `${LOGIN_BASE_URL}/api/auth-check`;
const USER_LOGIN_STATE_ID =
  process.env.FORGIE_USER_LOGIN_STATE_ID ||
  "199b164e-8d42-fsbfehb3h6-ssasa";
const LOGIN_HASH = process.env.FORGIE_SSO_HASH || "";
const POLL_INTERVAL_MS = Number(process.env.FORGIE_SSO_POLL_INTERVAL_MS || 2000);
const POLL_TIMEOUT_MS = Number(process.env.FORGIE_SSO_TIMEOUT_MS || 5 * 60 * 1000);
const REQUEST_TIMEOUT_MS = Number(process.env.FORGIE_SSO_REQUEST_TIMEOUT_MS || 10 * 1000);

let token;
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

function buildStateUrl(baseUrl) {
  const url = new URL(baseUrl);
  url.searchParams.set("userLoginStateId", USER_LOGIN_STATE_ID);
  if (LOGIN_HASH) url.searchParams.set("hash", LOGIN_HASH);
  return url.toString();
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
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

async function pollForToken() {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  const tokenUrl = buildStateUrl(TOKEN_BASE_URL);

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
      // Keep polling until the timeout so temporary network failures can recover.
    }
  }

  throw new Error(
    "SSO login timed out. The token endpoint did not return an idToken or token within 5 minutes."
  );
}

async function login() {
  if (token && !isExpired(token) && (await checkToken(token))) {
    return { token, url: buildStateUrl(LOGIN_BASE_URL) };
  }
  token = undefined;

  const loginUrl = buildStateUrl(LOGIN_BASE_URL);
  await shell.openExternal(loginUrl);
  token = await pollForToken();
  return { token, url: loginUrl };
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
  });
}

function stopSso() {
  token = undefined;
  activeLoginPromise = undefined;
}

module.exports = { setupSsoHandlers, stopSso };
