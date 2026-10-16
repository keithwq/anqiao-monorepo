/**
 * 演示云库写入器 CLI（scripts/demo-cloud-writer.mjs）类型声明。
 * 与实现逐项对应；无运行时影响。
 */

export function shTimestamp(ms: number): string;
export function makeRunId(ms: number): string;
export function redactSecrets(text: string, env?: Record<string, string | undefined>): string;
export function probeErrorText(args: {
  mode: string;
  argv: string[];
  timestamp: string;
  conclusion: string;
}): string;

export interface RunResult {
  mode: string;
  help?: boolean;
  sqlFile?: string;
  purgeFile?: string;
  seed?: string;
  days?: number;
  tables?: string[];
  schemaSnapshotFile?: string;
  rowCountsFile?: string;
}

export function runDemoCloudWriter(
  argv: string[],
  opts?: {
    env?: Record<string, string | undefined>;
    runDir?: string;
    now?: () => number;
    log?: (msg: string) => void;
    mysql2?: unknown;
  }
): Promise<RunResult>;
