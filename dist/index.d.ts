import type { Express } from 'express';
import { visualizerMiddleware, visualizerErrorHandler } from './tracer.js';
export * from './types.js';
export declare const visualizer: {
    middleware: typeof visualizerMiddleware;
    errorHandler: typeof visualizerErrorHandler;
    mount: (app: Express | any, routePath?: string) => void;
};
