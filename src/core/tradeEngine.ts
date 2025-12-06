import { JupiterClient } from '../integrations/jupiterClient.js';
import { SolanaClient } from '../integrations/solanaClient.js';
import { TelegramNotifier } from '../integrations/telegramBot.js';
import { computeRugProbability } from './riskEngine.js';
import { PositionManager } from './positionManager.js';
import { LogManager } from './logManager.js';
import { Config, Position, TokenState } from '../utils/types.js';
import { logger } from '../utils/logger.js';

const EPS = 1e-6;

export class TradeEngine {
  private dailyPnlSol = 0;
  private lastResetDay = new Date().getUTCDate();

  private telegram?: TelegramNotifier;

  constructor(
    private config: Config,
    private solanaClient: SolanaClient,
    private jupiterClient: JupiterClient,
    private positionManager: PositionManager,
    private logManager: LogManager
  ) {}

  setTelegramNotifier(telegram: TelegramNotifier) {
    this.telegram = telegram;
  }

  isAutoTrading() {
    return this.config.autoTrading;
  }

  isPaperTrading() {
    return this.config.paperTrading;
  }

  setAutoTrading(value: boolean) {
    this.config.autoTrading = value;
    logger.info(`autoTrading=${value}`);
  }

  setPaperTrading(value: boolean) {
    this.config.paperTrading = value;
    logger.info(`paperTrading=${value}`);
  }

  forceClose(tokenMint: string, reason: string) {
    const position = this.positionManager.getPosition(tokenMint);
    if (position) {
      this.executeSell(position, reason, { price: position.entryPrice, buyVolume: 0, sellVolume: 0 });
    }
  }

  private resetDailyPnl() {
    const now = new Date();
    if (now.getUTCDate() !== this.lastResetDay) {
      this.dailyPnlSol = 0;
      this.lastResetDay = now.getUTCDate();
    }
  }

  handleTokenState(token: TokenState) {
    this.resetDailyPnl();
    const pRug = computeRugProbability(token, this.config);
    const momentum = token.buyVolume / Math.max(token.sellVolume, EPS);
    const pMax = this.config.profitTarget / (this.config.profitTarget + this.config.lossEstimate);

    if (this.positionManager.getPosition(token.tokenMint)) return;
    if (this.positionManager.getOpenPositions().length >= this.config.maxPositions) return;
    if (token.liquidity < this.config.minLiquidity || token.marketCap < this.config.minMarketCap) return;
    if (pRug >= pMax) return;
    if ((1 - pRug) * this.config.profitTarget - pRug * this.config.lossEstimate <= 0) return;
    if (momentum <= 1.5) return;
    if (this.dailyPnlSol <= -this.config.maxDailyLossPercent) return;

    const sizeSol = pRug < 0.5 * pMax ? this.config.tradeSizeNormal : this.config.tradeSizeMicro;
    this.enterPosition(token, sizeSol, pRug);
  }

  handlePosition(position: Position, tokenState: TokenState) {
    const pRug = computeRugProbability(tokenState, this.config);
    const momentum = tokenState.buyVolume / Math.max(tokenState.sellVolume, EPS);
    const pnl = (tokenState.price - position.entryPrice) / position.entryPrice;
    const pMax = this.config.profitTarget / (this.config.profitTarget + this.config.lossEstimate);

    if (pnl >= this.config.profitTarget) {
      this.executeSell(position, 'TP', tokenState);
    } else if (pRug >= pMax) {
      this.executeSell(position, 'RUG_RISK', tokenState);
    } else if (momentum <= 1.0 || tokenState.price < position.entryPrice * 0.98) {
      this.executeSell(position, 'MOMENTUM', tokenState);
    }
  }

  private async enterPosition(token: TokenState, sizeSol: number, pRug: number) {
    const position: Position = {
      tokenMint: token.tokenMint,
      poolAddress: token.poolAddress,
      entryPrice: token.price,
      entryTime: Date.now(),
      sizeSol,
      sizeTokens: sizeSol / Math.max(token.price, EPS),
      autoMode: this.config.autoTrading,
      lastPnl: 0,
    };

    if (this.config.autoTrading && !this.config.paperTrading) {
      try {
        const tx = await this.jupiterClient.buildSwapTxSolToToken({
          ownerPublicKey: this.solanaClient.getPublicKey(),
          fromMint: 'So11111111111111111111111111111111111111112',
          toMint: token.tokenMint,
          amount: Math.floor(sizeSol * 1e9),
          slippageBps: this.config.slippageBps,
        });
        const sig = await this.solanaClient.sendTransaction(tx);
        logger.trade(`Swap SOL->token ${token.tokenMint} sig=${sig}`);
      } catch (e) {
        logger.error('Failed to execute buy', e);
        return;
      }
    }

    this.positionManager.openPosition(position);
    this.telegram?.notifyEntry(position, pRug);
  }

  private async executeSell(position: Position, reason: string, tokenState: TokenState) {
    const exitPrice = tokenState.price;
    const pnl = (exitPrice - position.entryPrice) / position.entryPrice;
    const pnlSol = pnl * position.sizeSol;

    if (this.config.autoTrading && !this.config.paperTrading) {
      try {
        const tx = await this.jupiterClient.buildSwapTxTokenToSol({
          ownerPublicKey: this.solanaClient.getPublicKey(),
          fromMint: position.tokenMint,
          toMint: 'So11111111111111111111111111111111111111112',
          amount: Math.floor(position.sizeTokens * 10 ** 6),
          slippageBps: this.config.slippageBps,
        });
        const sig = await this.solanaClient.sendTransaction(tx);
        logger.trade(`Swap token->SOL ${position.tokenMint} sig=${sig}`);
      } catch (e) {
        logger.error('Failed to execute sell', e);
      }
    }

    this.dailyPnlSol += pnlSol;
    this.positionManager.closePosition(position.tokenMint);
    await this.logManager.logTrade({
      tokenMint: position.tokenMint,
      timestampEntry: position.entryTime,
      timestampExit: Date.now(),
      entryPrice: position.entryPrice,
      exitPrice,
      pnlPercent: pnl * 100,
      pnlSol,
      reasonExit: reason,
      featuresEntry: { ...tokenState, p_rug_entry: computeRugProbability(tokenState, this.config) },
    });
    this.telegram?.notifyExit(position, exitPrice, reason, pnl);
  }
}
