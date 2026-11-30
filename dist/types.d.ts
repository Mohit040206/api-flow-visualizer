export interface CodeLine {
    line: number;
    code: string;
    isCrashLine: boolean;
}
export interface FlowStep {
    stage: 'Route' | 'Controller' | 'Service' | 'Crash';
    label: string;
    file: string | null;
    line: number | null;
    status: 'passed' | 'crashed';
}
export interface ErrorDetail {
    name: string;
    message: string;
    filePath: string | null;
    lineNumber: number | null;
    codeSnippet: CodeLine[];
}
export interface TraceRecord {
    id: string;
    timestamp: string;
    method: string;
    path: string;
    duration: string;
    status: number;
    flow: FlowStep[];
    error: ErrorDetail;
}
