export type LogFields = Record<string, unknown>;

/** Our own logging interface. No vendor type crosses it (docs/RULES.md §5). */
export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(bindings: LogFields): Logger;
}
