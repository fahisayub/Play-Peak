import type { LogFields, Logger } from '../../logger.port';

export interface LogEntry {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  fields: LogFields;
}

export interface MemoryLogger extends Logger {
  entries: LogEntry[];
}

/** A logger for tests: keeps everything it is given so a test can look at it. */
export function createMemoryLogger(
  entries: LogEntry[] = [],
  bindings: LogFields = {},
): MemoryLogger {
  const add =
    (level: LogEntry['level']) =>
    (message: string, fields: LogFields = {}) => {
      entries.push({ level, message, fields: { ...bindings, ...fields } });
    };
  return {
    entries,
    debug: add('debug'),
    info: add('info'),
    warn: add('warn'),
    error: add('error'),
    child: (more) => createMemoryLogger(entries, { ...bindings, ...more }),
  };
}
