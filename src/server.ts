// src/server.ts
import express, { Request, Response, NextFunction } from 'express';
import { visualizer } from './index.js';

const app = express();

app.use(visualizer.middleware());
visualizer.mount(app);

// 1. Service Layer (Where the failure occurs)
function paymentService(amount: number) {
  const account: any = null;
  // 💥 Line 13 crashes!
  return account.balance - amount;
}

// 2. Controller Layer (Receives request, delegates to service)
function checkoutController(req: Request, res: Response, next: NextFunction) {
  paymentService(100);
  res.json({ success: true });
}

// 3. Route Layer (Endpoint mapping)
app.post('/api/checkout', (req: Request, res: Response, next: NextFunction) => {
  try {
    checkoutController(req, res, next);
  } catch (err) {
    next(err);
  }
});

app.use(visualizer.errorHandler());

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(3000, () => {
  console.log('🚀 Server running on http://localhost:3000');
  console.log('📊 Visualizer at http://localhost:3000/__visualizer');
});
