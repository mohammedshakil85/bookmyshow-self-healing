window.__mobileErrShown = false;
window.addEventListener('error', (e) => {
  if (window.__mobileErrShown) return;
  window.__mobileErrShown = true;
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#09090b;color:#fca5a5;padding:20px;font-family:monospace;font-size:12px;overflow:auto;white-space:pre-wrap;';
  d.textContent = 'MOBILE ERROR:\n' + (e.message || '') + '\n' + (e.filename || '') + ':' + (e.lineno || '') + '\n\n' + (e.error && e.error.stack ? e.error.stack : '');
  document.body.appendChild(d);
});
window.addEventListener('unhandledrejection', (e) => {
  if (window.__mobileErrShown) return;
  window.__mobileErrShown = true;
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#09090b;color:#fca5a5;padding:20px;font-family:monospace;font-size:12px;overflow:auto;white-space:pre-wrap;';
  d.textContent = 'MOBILE PROMISE ERROR:\n' + String(e.reason && (e.reason.stack || e.reason.message || e.reason));
  document.body.appendChild(d);
});
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(<App />);

