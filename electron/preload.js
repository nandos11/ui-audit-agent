const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("uiAuditAgent", {
  appName: "UI Audit Agent",
  runtime: "electron"
});
