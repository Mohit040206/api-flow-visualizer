// src/tracer.ts
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import type { TraceRecord, CodeLine, FlowStep } from './types.js';

// In-memory array of captured failures (capped to last 30 to prevent memory leaks)
export const MAX_TRACES = 30;
export const traces: TraceRecord[] = [];

export function clearTraces(): void {
  traces.length = 0;
}

export function visualizerMiddleware() {
  return (req: Request & { _startTime?: number }, res: Response, next: NextFunction): void => {
    req._startTime = Date.now();
    next();
  };
}

export function visualizerErrorHandler() {
  return (
    err: any,
    req: Request & { _startTime?: number },
    res: Response,
    next: NextFunction
  ): void => {
    const duration = Date.now() - (req._startTime || Date.now());

    const errorName = (err && typeof err === 'object' && 'name' in err) ? err.name : 'Error';
    const errorMessage = (err && typeof err === 'object' && 'message' in err) ? err.message : String(err);
    const errorStack: string = (err && typeof err === 'object' && typeof err.stack === 'string') ? err.stack : '';

    // 1. Get all stack trace lines that start with "at "
    const stackLines = errorStack
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.startsWith('at '));

    // 2. Filter down to user application code (exclude node_modules & node internals)
    const appFrames = stackLines.filter(
      line =>
        !line.includes('node_modules') &&
        !line.includes('node:internal') &&
        !line.includes('tracer.ts') &&
        !line.includes('tracer.js')
    );

    const parsedFrames: Array<{ fn: string; file: string; line: number }> = [];

    for (const frame of appFrames) {
      const match = frame.match(/(?:at\s+(?:(?<fn>.*?)\s+\()?)?(?<file>[a-zA-Z]:[\\/][^:]+|\/[^:]+|file:\/\/\/[^:]+):(?<line>\d+):(?<col>\d+)\)?/);
      if (match?.groups?.file && match.groups.line) {
        let filePath = match.groups.file;
        if (filePath.startsWith('file:///')) {
          filePath = decodeURIComponent(filePath.replace(/^file:\/\/\/?/, ''));
        }
        parsedFrames.push({
          fn: match.groups.fn ? match.groups.fn.trim() : 'Route Handler',
          file: filePath,
          line: parseInt(match.groups.line, 10),
        });
      }
    }

    // 3. Build the visual flow (Route -> Controller -> Service -> Crash)
    const flow: FlowStep[] = [
      {
        stage: 'Route',
        label: `${req.method} ${req.originalUrl || req.url}`,
        file: null,
        line: null,
        status: 'passed',
      },
    ];

    // The frames in parsedFrames are [CrashPoint, Caller, CallerOfCaller...]
    // Reversing them gives the chronological call hierarchy: [Controller, Service, Crash]
    const callChain = [...parsedFrames].reverse();

    callChain.forEach((f, idx) => {
      const isCrash = idx === callChain.length - 1;
      const fileName = path.basename(f.file);
      
      let stage: 'Controller' | 'Service' | 'Crash' = 'Service';
      if (isCrash) {
        stage = 'Crash';
      } else if (idx === 0 || f.fn.toLowerCase().includes('controller') || f.fn.toLowerCase().includes('handler')) {
        stage = 'Controller';
      }

      flow.push({
        stage,
        label: f.fn,
        file: fileName,
        line: f.line,
        status: isCrash ? 'crashed' : 'passed',
      });
    });

    // 4. Extract code snippet from the crash frame (parsedFrames[0])
    const crashFrame = parsedFrames[0] || null;
    let codeSnippet: CodeLine[] = [];
    let filePath: string | null = crashFrame?.file || null;
    let lineNumber: number | null = crashFrame?.line || null;

    if (filePath && lineNumber && fs.existsSync(filePath)) {
      try {
        const fileContent = fs.readFileSync(filePath, 'utf-8').split('\n');
        const start = Math.max(0, lineNumber - 5);
        const end = Math.min(fileContent.length, lineNumber + 5);

        codeSnippet = fileContent.slice(start, end).map((code, index) => {
          const currentLine = start + index + 1;
          return {
            line: currentLine,
            code,
            isCrashLine: currentLine === lineNumber,
          };
        });
      } catch (e) {
        console.error('Failed to read crash file snippet:', e);
      }
    }

    // 5. Save structured trace
    const trace: TraceRecord = {
      id: Date.now().toString(),
      timestamp: new Date().toLocaleTimeString(),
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
        codeSnippet,
      },
    };

    traces.unshift(trace);
    if (traces.length > MAX_TRACES) {
      traces.pop(); // Remove oldest trace to keep memory footprint lean
    }

    // Continue to standard app error handler
    next(err);
  };
}