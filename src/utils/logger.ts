import fs from 'fs';
import path from 'path';

const logDir = path.resolve('logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const append = (file: string, message: string) => {
  const filePath = path.join(logDir, file);
  fs.appendFileSync(filePath, `${new Date().toISOString()} ${message}\n`);
};

export const logger = {
  info: (message: string) => {
    console.log(message);
    append('engine.log', `[INFO] ${message}`);
  },
  warn: (message: string) => {
    console.warn(message);
    append('engine.log', `[WARN] ${message}`);
  },
  error: (message: string, err?: unknown) => {
    console.error(message, err);
    append('errors.log', `[ERROR] ${message} ${(err as Error)?.message ?? ''}`);
  },
  trade: (message: string) => {
    console.log(message);
    append('trades.log', `[TRADE] ${message}`);
  },
};
