import fs from 'fs';
import path from 'path';
import { Config } from '../utils/types.js';
import { logger } from '../utils/logger.js';

const REQUIRED_FIELDS: (keyof Config)[] = [
  'rpcUrl',
  'wsUrl',
  'privateKey',
  'telegramBotToken',
  'telegramChatId',
  'profitTarget',
  'lossEstimate',
  'tradeSizeNormal',
  'tradeSizeMicro',
  'maxDailyLossPercent',
  'maxPositions',
  'refreshIntervalMs',
  'riskCoefficients',
  'minLiquidity',
  'minMarketCap',
  'slippageBps',
  'priorityFeeMicroLamports',
  'paperTrading',
  'autoTrading',
  'ruggers',
];

export const loadConfig = (configPath = path.resolve('config.json')): Config => {
  if (!fs.existsSync(configPath)) {
    throw new Error(`Config file not found at ${configPath}. Please copy config/config.example.json.`);
  }

  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw);

  for (const field of REQUIRED_FIELDS) {
    if (parsed[field] === undefined || parsed[field] === null) {
      throw new Error(`Missing required config field: ${field}`);
    }
  }

  logger.info(`Config loaded from ${configPath}`);
  return parsed as Config;
};
