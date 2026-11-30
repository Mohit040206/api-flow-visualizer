"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  visualizer: () => visualizer
});
module.exports = __toCommonJS(index_exports);

// src/tracer.ts
var import_node_fs = __toESM(require("fs"), 1);
var import_node_path = __toESM(require("path"), 1);
var MAX_TRACES = 30;
var traces = [];
function clearTraces() {
  traces.length = 0;
}
function visualizerMiddleware() {
  return (req, res, next) => {
    req._startTime = Date.now();
    next();
  };
}
function visualizerErrorHandler() {
  return (err, req, res, next) => {
    const duration = Date.now() - (req._startTime || Date.now());
    const errorName = err && typeof err === "object" && "name" in err ? err.name : "Error";
    const errorMessage = err && typeof err === "object" && "message" in err ? err.message : String(err);
    const errorStack = err && typeof err === "object" && typeof err.stack === "string" ? err.stack : "";
    const stackLines = errorStack.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("at "));
    const appFrames = stackLines.filter(
      (line) => !line.includes("node_modules") && !line.includes("node:internal") && !line.includes("tracer.ts") && !line.includes("tracer.js")
    );
    const parsedFrames = [];
    for (const frame of appFrames) {
      const match = frame.match(/(?:at\s+(?:(?<fn>.*?)\s+\()?)?(?<file>[a-zA-Z]:[\\/][^:]+|\/[^:]+|file:\/\/\/[^:]+):(?<line>\d+):(?<col>\d+)\)?/);
      if (match?.groups?.file && match.groups.line) {
        let filePath2 = match.groups.file;
        if (filePath2.startsWith("file:///")) {
          filePath2 = decodeURIComponent(filePath2.replace(/^file:\/\/\/?/, ""));
        }
        parsedFrames.push({
          fn: match.groups.fn ? match.groups.fn.trim() : "Route Handler",
          file: filePath2,
          line: parseInt(match.groups.line, 10)
        });
      }
    }
    const flow = [
      {
        stage: "Route",
        label: `${req.method} ${req.originalUrl || req.url}`,
        file: null,
        line: null,
        status: "passed"
      }
    ];
    const callChain = [...parsedFrames].reverse();
    callChain.forEach((f, idx) => {
      const isCrash = idx === callChain.length - 1;
      const fileName = import_node_path.default.basename(f.file);
      let stage = "Service";
      if (isCrash) {
        stage = "Crash";
      } else if (idx === 0 || f.fn.toLowerCase().includes("controller") || f.fn.toLowerCase().includes("handler")) {
        stage = "Controller";
      }
      flow.push({
        stage,
        label: f.fn,
        file: fileName,
        line: f.line,
        status: isCrash ? "crashed" : "passed"
      });
    });
    const crashFrame = parsedFrames[0] || null;
    let codeSnippet = [];
    let filePath = crashFrame?.file || null;
    let lineNumber = crashFrame?.line || null;
    if (filePath && lineNumber && import_node_fs.default.existsSync(filePath)) {
      try {
        const fileContent = import_node_fs.default.readFileSync(filePath, "utf-8").split("\n");
        const start = Math.max(0, lineNumber - 5);
        const end = Math.min(fileContent.length, lineNumber + 5);
        codeSnippet = fileContent.slice(start, end).map((code, index) => {
          const currentLine = start + index + 1;
          return {
            line: currentLine,
            code,
            isCrashLine: currentLine === lineNumber
          };
        });
      } catch (e) {
        console.error("Failed to read crash file snippet:", e);
      }
    }
    const trace = {
      id: Date.now().toString(),
      timestamp: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
      method: req.method,
      path: req.originalUrl || req.url,
      duration: `${duration}ms`,
      status: 500,
      flow,
      error: {
        name: errorName,
        message: errorMessage,
        filePath,
        lineNumber,
        codeSnippet
      }
    };
    traces.unshift(trace);
    if (traces.length > MAX_TRACES) {
      traces.pop();
    }
    next(err);
  };
}

// src/index.ts
var visualizer = {
  middleware: visualizerMiddleware,
  errorHandler: visualizerErrorHandler,
  mount: (app, routePath = "/__visualizer") => {
    app.get(`${routePath}/api/traces`, (req, res) => {
      res.json(traces);
    });
    app.delete(`${routePath}/api/traces`, (req, res) => {
      clearTraces();
      res.json({ success: true, message: "All traces cleared" });
    });
    app.get(routePath, (req, res) => {
      res.send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <title>\u26A1 Backend Flow Visualizer</title>
          <style>
            * { box-sizing: border-box; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
              background: #090d16;
              color: #f1f5f9;
              padding: 0;
              margin: 0;
            }
            header {
              position: sticky;
              top: 0;
              z-index: 100;
              background: rgba(9, 13, 22, 0.88);
              backdrop-filter: blur(12px);
              -webkit-backdrop-filter: blur(12px);
              display: flex;
              align-items: center;
              justify-content: space-between;
              padding: 18px 32px;
              border-bottom: 1px solid #1e293b;
              box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
            }
            .content-wrapper {
              padding: 28px 32px;
              max-width: 1400px;
              margin: 0 auto;
            }
            .brand {
              display: flex;
              align-items: center;
              gap: 12px;
            }
            .brand h1 {
              font-size: 22px;
              font-weight: 700;
              color: #38bdf8;
              margin: 0;
              letter-spacing: -0.5px;
            }
            .live-pill {
              background: #064e3b;
              color: #34d399;
              font-size: 11px;
              font-weight: 700;
              padding: 4px 10px;
              border-radius: 9999px;
              border: 1px solid #059669;
              display: flex;
              align-items: center;
              gap: 6px;
            }
            .clear-btn {
              background: #1e293b;
              color: #94a3b8;
              border: 1px solid #334155;
              padding: 6px 14px;
              border-radius: 6px;
              font-size: 12px;
              font-weight: 600;
              cursor: pointer;
              transition: all 0.2s;
              display: inline-flex;
              align-items: center;
              gap: 6px;
            }
            .clear-btn:hover {
              background: #334155;
              color: #f8fafc;
              border-color: #64748b;
            }
            .github-btn {
              display: inline-flex;
              align-items: center;
              gap: 6px;
              background: #1e293b;
              color: #f1f5f9;
              text-decoration: none;
              padding: 6px 12px;
              border-radius: 6px;
              border: 1px solid #334155;
              font-size: 12px;
              font-weight: 600;
              transition: all 0.2s;
            }
            .github-btn:hover {
              background: #334155;
              border-color: #38bdf8;
              color: #38bdf8;
            }
            .footer-box {
              margin-top: 50px;
              padding: 24px 0 12px 0;
              border-top: 1px solid #1e293b;
              display: flex;
              align-items: center;
              justify-content: space-between;
              color: #64748b;
              font-size: 13px;
            }
            .footer-box a {
              color: #38bdf8;
              text-decoration: none;
              font-weight: 600;
            }
            .footer-box a:hover {
              text-decoration: underline;
            }
            .live-dot {
              width: 7px;
              height: 7px;
              background: #34d399;
              border-radius: 50%;
              animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
            }
            @keyframes ping {
              75%, 100% { transform: scale(1.8); opacity: 0; }
            }

            .trace-card {
              background: #10172a;
              border: 1px solid #1e293b;
              border-radius: 12px;
              padding: 24px;
              margin-bottom: 28px;
              box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
              border-left: 5px solid #ef4444;
            }
            .card-header {
              display: flex;
              align-items: center;
              justify-content: space-between;
              margin-bottom: 20px;
            }
            .method-badge {
              background: #2563eb;
              color: #ffffff;
              font-weight: 800;
              font-size: 13px;
              padding: 5px 12px;
              border-radius: 6px;
              letter-spacing: 0.5px;
            }
            .route-path {
              font-size: 17px;
              font-weight: 600;
              color: #f8fafc;
              margin-left: 12px;
            }
            .time-badge {
              color: #64748b;
              font-size: 13px;
              font-family: monospace;
            }

            /* GRAPHICAL FLOW PIPELINE */
            .pipeline-box {
              background: #0a0f1d;
              border: 1px solid #1e293b;
              border-radius: 10px;
              padding: 20px;
              margin: 20px 0;
            }
            .pipeline-title {
              font-size: 11px;
              font-weight: 700;
              color: #94a3b8;
              text-transform: uppercase;
              letter-spacing: 1px;
              margin-bottom: 16px;
            }
            .pipeline-steps {
              display: flex;
              align-items: center;
              flex-wrap: wrap;
              gap: 12px;
            }
            .pipeline-node {
              flex: 1;
              min-width: 200px;
              background: #131d35;
              border: 1px solid #334155;
              border-radius: 8px;
              padding: 14px 16px;
              position: relative;
              transition: all 0.2s ease;
            }
            .pipeline-node.passed {
              border-color: #059669;
              background: linear-gradient(180deg, rgba(6, 78, 59, 0.25) 0%, rgba(19, 29, 53, 0.8) 100%);
            }
            .pipeline-node.crashed {
              border-color: #ef4444;
              background: linear-gradient(180deg, rgba(127, 29, 29, 0.3) 0%, rgba(19, 29, 53, 0.8) 100%);
              box-shadow: 0 0 15px rgba(239, 68, 68, 0.2);
            }
            .node-top {
              display: flex;
              align-items: center;
              justify-content: space-between;
              margin-bottom: 6px;
            }
            .stage-tag {
              font-size: 10px;
              font-weight: 700;
              text-transform: uppercase;
              padding: 2px 6px;
              border-radius: 4px;
              letter-spacing: 0.5px;
            }
            .stage-route { background: #0284c7; color: white; }
            .stage-controller { background: #6366f1; color: white; }
            .stage-service { background: #d97706; color: white; }
            .stage-crash { background: #dc2626; color: white; }

            .status-indicator {
              display: flex;
              align-items: center;
              gap: 4px;
              font-size: 12px;
              font-weight: 700;
            }
            .status-passed { color: #34d399; }
            .status-crashed { color: #f87171; }

            .node-title {
              font-size: 14px;
              font-weight: 600;
              color: #f1f5f9;
              margin-top: 4px;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .node-loc {
              font-size: 12px;
              color: #94a3b8;
              font-family: monospace;
              margin-top: 4px;
            }

            .pipeline-connector {
              color: #475569;
              font-size: 20px;
              display: flex;
              align-items: center;
              justify-content: center;
              padding: 0 4px;
              user-select: none;
            }

            /* ERROR & CODE BOX */
            .error-card {
              background: rgba(239, 68, 68, 0.08);
              border: 1px solid rgba(239, 68, 68, 0.3);
              border-radius: 8px;
              padding: 16px;
              margin: 16px 0;
            }
            .error-header {
              display: flex;
              align-items: center;
              justify-content: space-between;
            }
            .error-title {
              color: #f87171;
              font-size: 15px;
              font-weight: 700;
            }
            .vscode-btn {
              background: #0284c7;
              color: white;
              text-decoration: none;
              padding: 5px 12px;
              border-radius: 6px;
              font-size: 12px;
              font-weight: 600;
              display: inline-flex;
              align-items: center;
              gap: 6px;
              transition: background 0.15s;
            }
            .vscode-btn:hover {
              background: #0369a1;
            }
            .error-desc {
              color: #fca5a5;
              font-size: 13px;
              margin-top: 6px;
            }

            .code-preview {
              background: #050811;
              border: 1px solid #1e293b;
              border-radius: 8px;
              padding: 14px;
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
              font-size: 13px;
              line-height: 1.6;
              overflow-x: auto;
              margin-top: 12px;
            }
            .code-line {
              display: flex;
              align-items: center;
              padding: 1px 0;
            }
            .code-line.crash {
              background: rgba(239, 68, 68, 0.25);
              border-left: 3px solid #ef4444;
              font-weight: 700;
              color: #fca5a5;
            }
            .line-number {
              display: inline-block;
              width: 45px;
              color: #475569;
              user-select: none;
              padding-left: 8px;
            }
            .line-content {
              padding-left: 8px;
              color: #cbd5e1;
            }
            .code-line.crash .line-content {
              color: #fecaca;
            }
          </style>
        </head>
        <body>
          <header>
            <div class="brand">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
              </svg>
              <h1>API Lifecycle Flow Visualizer</h1>
            </div>
            <div style="display: flex; align-items: center; gap: 12px;">
              <a href="https://github.com/Mohit040206/api-flow-visualizer" target="_blank" class="github-btn" title="View Mohit's GitHub">
                <svg height="15" width="15" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"></path></svg>
                <span>Mohit</span>
              </a>
              <button onclick="clearAllTraces()" class="clear-btn">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
                <span>Clear Traces</span>
              </button>
              <div class="live-pill">
                <span class="live-dot"></span>
                LIVE AUTO-REFRESH
              </div>
            </div>
          </header>

          <main class="content-wrapper">
            <div id="traces">Loading failures...</div>
            <div class="footer-box">
              <span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -2px; margin-right: 6px;"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>
                Engineered for Backend Developers by <a href="https://github.com/Mohit040206" target="_blank">Mohit (@Mohit040206)</a>
              </span>
              <span>API Flow Visualizer v1.0.0 \xB7 MIT License</span>
            </div>
          </main>

          <script>
            async function loadTraces() {
              try {
                const res = await fetch('${routePath}/api/traces');
                const data = await res.json();
                const container = document.getElementById('traces');

                if (!data || data.length === 0) {
                  container.innerHTML = '<div style="color: #64748b; padding: 40px; text-align: center; border: 1px dashed #334155; border-radius: 8px;">No errors captured yet. Trigger a request to see the execution flow diagram!</div>';
                  return;
                }

                container.innerHTML = data.map(t => {
                  const pipelineHtml = (t.flow || []).map((step, idx) => {
                    const isLast = idx === t.flow.length - 1;
                    const isCrashed = step.status === 'crashed';
                    const stageClass = 'stage-' + step.stage.toLowerCase();
                    const statusIcon = isCrashed
                      ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -1px; margin-right: 4px;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
                      : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -1px; margin-right: 4px;"><polyline points="20 6 9 17 4 12"></polyline></svg>';
                    const statusText = isCrashed ? 'CRASHED' : 'PASSED';
                    const statusClass = isCrashed ? 'status-crashed' : 'status-passed';

                    const fileIcon = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -1px; margin-right: 4px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>';
                    const reqIcon = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#0284c7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: -1px; margin-right: 4px;"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>';

                    return \`
                      <div class="pipeline-node \${isCrashed ? 'crashed' : 'passed'}">
                        <div class="node-top">
                          <span class="stage-tag \${stageClass}">\${step.stage}</span>
                          <span class="status-indicator \${statusClass}">
                            <span>\${statusIcon}</span> \${statusText}
                          </span>
                        </div>
                        <div class="node-title" title="\${escapeHtml(step.label)}">\${escapeHtml(step.label)}</div>
                        <div class="node-loc">\${step.file ? \`\${fileIcon}\${escapeHtml(step.file)}:\${step.line}\` : \`\${reqIcon}Inbound Request\`}</div>
                      </div>
                      \${!isLast ? '<div class="pipeline-connector"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg></div>' : ''}
                    \`;
                  }).join('');

                  const snippetHtml = (t.error.codeSnippet || []).length > 0
                    ? t.error.codeSnippet.map(line => \`
                        <div class="code-line \${line.isCrashLine ? 'crash' : ''}">
                          <span class="line-number">\${line.line}</span>
                          <span class="line-content">\${escapeHtml(line.code)}</span>
                        </div>
                      \`).join('')
                    : '<div style="color: #64748b; padding: 8px;">Source code preview unavailable</div>';

                  const vscodeUrl = t.error.filePath ? \`vscode://file/\${encodeURI(t.error.filePath)}:\${t.error.lineNumber || 1}\` : '#';

                  return \`
                    <div class="trace-card">
                      <div class="card-header">
                        <div>
                          <span class="method-badge">\${t.method}</span>
                          <span class="route-path">\${t.path}</span>
                        </div>
                        <span class="time-badge">\${t.timestamp} (\${t.duration})</span>
                      </div>

                      <div class="pipeline-box">
                        <div class="pipeline-title">Request Execution Pipeline</div>
                        <div class="pipeline-steps">
                          \${pipelineHtml}
                        </div>
                      </div>

                      <div class="error-card">
                        <div class="error-header">
                          <span class="error-title">\${escapeHtml(t.error.name)}: \${escapeHtml(t.error.message)}</span>
                          \${t.error.filePath ? \`<a class="vscode-btn" href="\${vscodeUrl}">Open in VS Code \u2197</a>\` : ''}
                        </div>
                        <div class="error-desc">Crash point detected at: <code>\${escapeHtml(t.error.filePath || 'Unknown')}:\${t.error.lineNumber || '?'}</code></div>
                      </div>

                      <div class="code-preview">
                        \${snippetHtml}
                      </div>
                    </div>
                  \`;
                }).join('');
              } catch (err) {
                console.error('Failed to load traces:', err);
              }
            }

            function escapeHtml(str) {
              if (!str) return '';
              return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
            }

            async function clearAllTraces() {
              if (confirm('Clear all captured error traces?')) {
                await fetch('${routePath}/api/traces', { method: 'DELETE' });
                loadTraces();
              }
            }

            loadTraces();
            setInterval(loadTraces, 1500);
          </script>
        </body>
        </html>
      `);
    });
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  visualizer
});
