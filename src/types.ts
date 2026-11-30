

// The shape of a single line of code in the preview
export interface CodeLine {
  line: number;
  code: string;
  isCrashLine: boolean;
}

// A step in the execution flow diagram
export interface FlowStep {
  stage: 'Route' | 'Controller' | 'Service' | 'Crash';
  label: string;
  file: string | null;
  line: number | null;
  status: 'passed' | 'crashed';
}

// The shape of the error details
export interface ErrorDetail {
  name: string;
  message: string;
  filePath: string | null;
  lineNumber: number | null;
  codeSnippet: CodeLine[];
}

// The complete record of a captured failure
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
