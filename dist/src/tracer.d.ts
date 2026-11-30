import type { Request, Response, NextFunction } from 'express';
import type { TraceRecord } from './types.js';
export declare const MAX_TRACES = 30;
export declare const traces: TraceRecord[];
export declare function clearTraces(): void;
export declare function visualizerMiddleware(): (req: Request & {
    _startTime?: number;
}, res: Response, next: NextFunction) => void;
export declare function visualizerErrorHandler(): (err: Error, req: Request & {
    _startTime?: number;
}, res: Response, next: NextFunction) => void;
