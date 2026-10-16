declare namespace NodeJS {
  interface ProcessEnv {
    [key: string]: string | undefined;
    DASH_LOCAL_API_PORT?: string;
  }
  interface ErrnoException extends Error {
    code?: string;
  }
}

declare const process: {
  env: NodeJS.ProcessEnv;
  execPath: string;
  argv: string[];
  cwd(): string;
  exit(code?: number): never;
  on(event: string, listener: () => void): void;
};

declare module 'node:child_process' {
  export interface SpawnStream {
    on(event: 'data', listener: (chunk: unknown) => void): void;
  }
  export interface SpawnedProcess {
    stdout: SpawnStream;
    stderr: SpawnStream;
    on(event: 'close', listener: (code: number | null) => void): void;
  }
  export function spawn(
    command: string,
    args: string[],
    options?: {
      env?: NodeJS.ProcessEnv;
      stdio?: Array<'ignore' | 'pipe' | 'inherit'>;
    }
  ): SpawnedProcess;
}
