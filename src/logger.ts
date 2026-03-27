// Logger interface defined inline until types.ts is available
export interface Logger {
  debug: (msg: string, data?: unknown) => void;
  info: (msg: string, data?: unknown) => void;
  warn: (msg: string, data?: unknown) => void;
  error: (msg: string, data?: unknown) => void;
}

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

function getMinLevel(): number {
  const env = (process.env.LOG_LEVEL ?? 'info').toLowerCase();
  return LEVELS[env as LogLevel] ?? LEVELS.info;
}

function emit(level: LogLevel, module: string, msg: string, data?: unknown): void {
  if (LEVELS[level] < getMinLevel()) return;
  const entry: Record<string, unknown> = { ts: new Date().toISOString(), level, module, msg };
  if (data !== undefined) entry.data = data;
  const line = JSON.stringify(entry) + '\n';
  if (level === 'error') process.stderr.write(line);
  else process.stdout.write(line);
}

export function createLogger(module: string): Logger {
  return {
    debug: (msg, data) => emit('debug', module, msg, data),
    info: (msg, data) => emit('info', module, msg, data),
    warn: (msg, data) => emit('warn', module, msg, data),
    error: (msg, data) => emit('error', module, msg, data),
  };
}

export const noopLogger: Logger = {
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: () => {},
};
