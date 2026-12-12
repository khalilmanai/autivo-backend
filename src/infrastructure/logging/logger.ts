type LogLevel = 'debug' | 'info' | 'warn' | 'error';

function isEnabled(level: LogLevel): boolean {
  if (level === 'debug') return process.env.NODE_ENV !== 'production';
  return true;
}

function serializeMeta(meta?: Record<string, unknown>): string {
  if (!meta) return '';
  try {
    return ` ${JSON.stringify(meta)}`;
  } catch {
    return ' [unserializable-meta]';
  }
}

function write(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  if (!isEnabled(level)) return;
  const line = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}${serializeMeta(meta)}`;
  switch (level) {
    case 'debug':
    case 'info':
      console.log(line);
      break;
    case 'warn':
      console.warn(line);
      break;
    case 'error':
      console.error(line);
      break;
  }
}

export const logger = {
  debug(message: string, meta?: Record<string, unknown>): void {
    write('debug', message, meta);
  },
  info(message: string, meta?: Record<string, unknown>): void {
    write('info', message, meta);
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    write('warn', message, meta);
  },
  error(message: string, error?: unknown): void {
    let detail = message;
    if (error instanceof Error) detail = `${message}: ${error.stack ?? error.message}`;
    else if (error !== undefined) detail = `${message}: ${String(error)}`;
    write('error', detail);
  },
};
