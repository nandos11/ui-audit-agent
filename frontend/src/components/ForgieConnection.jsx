import { Loader2, LogIn, LogOut, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import {
  connectForgieSession,
  disconnectForgieSession,
  getForgieStatus
} from "../services/auditApi.js";

export default function ForgieConnection() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [isWorking, setIsWorking] = useState(false);
  const desktopSsoAvailable = Boolean(window.uiAuditAgent?.ssoLogin);

  useEffect(() => {
    let active = true;

    async function restoreAndConnect() {
      setIsWorking(desktopSsoAvailable);
      try {
        let token = await window.uiAuditAgent?.ssoResolveToken?.();
        if (!token && desktopSsoAvailable) {
          const result = await window.uiAuditAgent.ssoLogin();
          token = result.token;
        }
        const nextStatus = token ? await connectForgieSession(token) : await getForgieStatus();
        if (active) setStatus(nextStatus);
      } catch (nextError) {
        if (active) setError(nextError.message || "Automatic PwC SSO login did not complete.");
      } finally {
        if (active) setIsWorking(false);
      }
    }

    restoreAndConnect();
    async function handleRejectedSession() {
      try {
        await window.uiAuditAgent?.ssoLogout?.();
        const nextStatus = await disconnectForgieSession();
        if (active) setStatus(nextStatus);
      } catch (nextError) {
        if (active) setError(nextError.message || "Unable to clear the expired Forgie session.");
      }
    }
    window.addEventListener("forgie-auth-rejected", handleRejectedSession);
    return () => {
      active = false;
      window.removeEventListener("forgie-auth-rejected", handleRejectedSession);
    };
  }, []);

  async function connect() {
    if (!desktopSsoAvailable) return;
    setIsWorking(true);
    setError("");
    try {
      const result = await window.uiAuditAgent.ssoLogin();
      setStatus(await connectForgieSession(result.token));
    } catch (nextError) {
      setError(nextError.message || "PwC SSO login did not complete.");
    } finally {
      setIsWorking(false);
    }
  }

  async function disconnect() {
    setIsWorking(true);
    setError("");
    try {
      await window.uiAuditAgent?.ssoLogout?.();
      setStatus(await disconnectForgieSession());
    } catch (nextError) {
      setError(nextError.message || "Unable to disconnect Forgie.");
    } finally {
      setIsWorking(false);
    }
  }

  const connected = Boolean(status?.connected);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs text-slate-300">
        <ShieldCheck size={15} className={connected ? "text-emerald-400" : "text-slate-500"} />
        <span className="flex-1">{connected ? "Forgie connected" : "Forgie not connected"}</span>
        {status?.model && connected && <span className="text-[10px] text-slate-500">{status.model}</span>}
      </div>

      <button
        className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-800 text-xs font-bold text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={isWorking || (!connected && !desktopSsoAvailable)}
        onClick={connected ? disconnect : connect}
        title={!desktopSsoAvailable && !connected ? "PwC SSO is available in the desktop app" : undefined}
      >
        {isWorking ? (
          <Loader2 size={14} className="animate-spin" />
        ) : connected ? (
          <LogOut size={14} />
        ) : (
          <LogIn size={14} />
        )}
        {isWorking ? "Working..." : connected ? "Disconnect" : "Connect PwC SSO"}
      </button>

      {!desktopSsoAvailable && !connected && (
        <p className="text-[10px] leading-4 text-slate-500">Open the desktop app to connect with PwC SSO.</p>
      )}
      {error && <p className="text-[10px] leading-4 text-rose-300">{error}</p>}
    </div>
  );
}
