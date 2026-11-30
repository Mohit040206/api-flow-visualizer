# ⚡ API Flow Visualizer

> Interactive local visualizer for backend API request lifecycles and failures.

[![Author](https://img.shields.io/badge/Author-Mohit-38bdf8?style=flat-square&logo=github)](https://github.com/Mohit040206)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald?style=flat-square)](https://opensource.org/licenses/MIT)
[![NPM Version](https://img.shields.io/badge/version-1.0.0-blue?style=flat-square)](https://github.com/Mohit040206/api-flow-visualizer)

Catch and visually trace route execution and 500 crashes right in your browser during local development.

```
🌐 ROUTE [POST /api/checkout] ✅
        ⬇
🎮 CONTROLLER [checkoutController] ✅
        ⬇
💥 SERVICE [paymentService] ❌ CRASHED at Line 14
```

---

## 📦 Installation

```bash
npm install api-flow-visualizer
```
*(Or install locally for testing via `npm install /path/to/api-flow-visualizer` or `npm link`)*

---

## 🚀 Quick Start (Express)

Add the visualizer to your Express application in **3 simple steps**:

```javascript
import express from 'express';
import { visualizer } from 'api-flow-visualizer';

const app = express();

// 1. Mount visualizer middleware at the top
app.use(visualizer.middleware());

// 2. Mount the dashboard route (default: /__visualizer)
visualizer.mount(app);

// ... your regular routes and controllers ...
app.post('/api/checkout', (req, res, next) => {
  try {
    // Controller logic
  } catch (err) {
    next(err);
  }
});

// 3. Mount visualizer error handler at the end (before your custom error response)
app.use(visualizer.errorHandler());

app.listen(3000, () => {
  console.log('App running on http://localhost:3000');
  console.log('📊 Visualizer at http://localhost:3000/__visualizer');
});
```

---

## ✨ Features

* **Visual Pipeline**: Displays the exact path of your request: `Route ➔ Controller ➔ Service ➔ Crash`.
* **Crash Code Snippet**: Reads and highlights the exact line of code where the failure occurred.
* **One-Click IDE Jump**: Includes an `Open in VS Code ↗` shortcut to jump directly to the crashing line.
* **Live Auto-Refresh**: Automatically updates in real time whenever an API failure occurs (via Postman, Frontend, or curl).
* **Lean & Safe**: Keeps an in-memory capped history (last 30 traces) with a **Clear History** button to ensure zero memory bloat.
* **TypeScript & CommonJS Ready**: Fully typed with `.d.ts` declaration files included.

---

## ⚙️ Custom Route Path

You can customize the dashboard URL path:

```javascript
// Available at http://localhost:3000/debug-flow
visualizer.mount(app, '/debug-flow');
```

---

## 👨‍💻 Author & Credits

Engineered and maintained for backend developers by **Mohit**.

* GitHub: [@Mohit040206](https://github.com/Mohit040206)
* Repository: [api-flow-visualizer](https://github.com/Mohit040206/api-flow-visualizer)

⭐ If you find this visualizer helpful in your projects, feel free to star the repository!

---

## 📄 License

MIT © [Mohit](https://github.com/Mohit040206)
