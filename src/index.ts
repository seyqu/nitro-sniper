import { loadConfig } from './config/configLoader.js';
import { logger } from './utils/logger.js';
import { SolanaClient } from './integrations/solanaClient.js';
import { AxiomWatcher } from './integrations/axiomWatcher.js';
import { JupiterClient } from './integrations/jupiterClient.js';
import { FeatureEngine } from './core/featureEngine.js';
import { PositionManager } from './core/positionManager.js';
import { LogManager } from './core/logManager.js';
import { TradeEngine } from './core/tradeEngine.js';
import { TelegramNotifier } from './integrations/telegramBot.js';

const main = async () => {
  try {
    const config = loadConfig();
    const solanaClient = new SolanaClient(config);
    const watcher = new AxiomWatcher(config);
    const featureEngine = new FeatureEngine(watcher, config);
    const jupiterClient = new JupiterClient();
    const positionManager = new PositionManager();
    const logManager = new LogManager();
    const tradeEngine = new TradeEngine(config, solanaClient, jupiterClient, positionManager, logManager);
    const telegramBot = new TelegramNotifier(config, tradeEngine, positionManager, logManager);
    tradeEngine.setTelegramNotifier(telegramBot);

    watcher.start();

    setInterval(() => {
      const tokens = watcher.getActiveTokenStates();
      tokens.forEach((token) => tradeEngine.handleTokenState(token));
      positionManager.getOpenPositions().forEach((position) => {
        const tokenState = tokens.find((t) => t.tokenMint === position.tokenMint);
        if (tokenState) {
          tradeEngine.handlePosition(position, tokenState);
          positionManager.updatePositionMarketState(position.tokenMint, tokenState.price);
        }
      });
    }, config.refreshIntervalMs);

    logger.info('Axiom Rug Surfer started.');
  } catch (e) {
    logger.error('Fatal error during initialization', e);
  }
};

main();
