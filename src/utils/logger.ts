export type LogLevel = 'info' | 'ok' | 'warn' | 'err';

export function nowTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

export const logger = {
  log(message: string, level: LogLevel = 'info', data?: unknown): void {
    if (!import.meta.env.DEV) return;
    const prefix = `[쉼표길 ${nowTime()}]`;
    if (level === 'err') {
      console.error(prefix, message, data ?? '');
    } else if (level === 'warn') {
      console.warn(prefix, message, data ?? '');
    } else {
      console.info(prefix, message, data ?? '');
    }
  },
  info(message: string, data?: unknown): void {
    this.log(message, 'info', data);
  },
  ok(message: string, data?: unknown): void {
    this.log(message, 'ok', data);
  },
  warn(message: string, data?: unknown): void {
    this.log(message, 'warn', data);
  },
  error(message: string, data?: unknown): void {
    this.log(message, 'err', data);
  },
};
