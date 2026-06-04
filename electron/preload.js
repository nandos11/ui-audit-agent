const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("uiAuditAgent", {
  appName: "UI Audit Agent",
  runtime: "electron",
  ssoLogin: () => ipcRenderer.invoke("sso:login"),
  ssoResolveToken: () => ipcRenderer.invoke("sso:resolve-token"),
  ssoLogout: () => ipcRenderer.invoke("sso:logout")
});
