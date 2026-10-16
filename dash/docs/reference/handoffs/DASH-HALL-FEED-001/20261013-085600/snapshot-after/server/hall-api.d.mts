export interface HallApiServerAddress {
  port: number;
  family: string;
  address: string;
}

export interface HallApiHttpServer {
  readonly listening: boolean;
  listen(port: number, hostname: string, listeningListener?: () => void): this;
  address(): HallApiServerAddress | string | null;
  close(callback?: (err?: Error) => void): this;
  once(event: 'error', listener: (err: Error) => void): this;
  on(event: 'error', listener: (err: Error) => void): this;
}

export interface HallApiServerOptions {
  now?: (() => number) | number;
  enableDemoScenarios?: boolean;
}

export function resolveLocalApiPort(rawPort?: string): number;
export function createHallApiServer(options?: HallApiServerOptions): HallApiHttpServer;
