import TelegramBot from 'node-telegram-bot-api';
import { logger } from '../utils/logger.js';
import { Position, TokenState, Config } from '../utils/types.js';
import { TradeEngine } from '../core/tradeEngine.js';
import { PositionManager } from '../core/positionManager.js';
import { LogManager } from '../core/logManager.js';

export class TelegramNotifier {
  private bot: TelegramBot;

  constructor(
    private config: Config,
    private tradeEngine: TradeEngine,
    private positionManager: PositionManager,
    private logManager: LogManager
  ) {
    this.bot = new TelegramBot(config.telegramBotToken, { polling: true });
    this.registerHandlers();
  }

  notify(message: string) {
    logger.info(`Telegram notify: ${message}`);
    this.bot.sendMessage(this.config.telegramChatId, message, { parse_mode: 'Markdown' }).catch((e) => {
      logger.error('Failed to send Telegram message', e);
    });
  }

  private registerHandlers() {
    this.bot.onText(/\/start/, () => {
      const positions = this.positionManager.getOpenPositions();
      this.notify(`Axiom Rug Surfer prêt. Auto: ${this.tradeEngine.isAutoTrading()} Paper: ${this.tradeEngine.isPaperTrading()} Positions: ${positions.length}`);
    });

    this.bot.onText(/\/status/, () => {
      const positions = this.positionManager.getOpenPositions();
      const lines = positions.map((p) => `${p.tokenMint} | entry ${p.entryPrice} | size ${p.sizeSol} SOL`);
      this.notify(lines.length ? lines.join('\n') : 'Aucune position ouverte.');
    });

    this.bot.onText(/\/auto_on/, () => this.tradeEngine.setAutoTrading(true));
    this.bot.onText(/\/auto_off/, () => this.tradeEngine.setAutoTrading(false));
    this.bot.onText(/\/paper_on/, () => this.tradeEngine.setPaperTrading(true));
    this.bot.onText(/\/paper_off/, () => this.tradeEngine.setPaperTrading(false));

    this.bot.onText(/\/settings/, () => {
      this.notify(`G=${this.config.profitTarget}, L=${this.config.lossEstimate}, size=${this.config.tradeSizeNormal} SOL, micro=${this.config.tradeSizeMicro} SOL, slippage=${this.config.slippageBps}bps`);
    });

    this.bot.onText(/\/close (.+)/, (_msg, match) => {
      const token = match?.[1];
      if (token) {
        this.tradeEngine.forceClose(token, 'MANUAL_CLOSE');
      }
    });

    this.bot.onText(/\/daily/, () => {
      const summary = this.logManager.getDailySummary();
      this.notify(`Trades du jour: ${summary.count}, PnL SOL: ${summary.pnlSol.toFixed(4)}, PnL% moyen: ${(summary.avgPnlPercent ?? 0).toFixed(2)}%`);
    });
  }

  sendEntrySignal(token: TokenState, pRug: number) {
    const msg = `Signal Axiom:\nToken: ${token.tokenMint}\nLiq: ${token.liquidity.toFixed(2)} SOL, MC: ${token.marketCap.toFixed(0)}\np_rug=${pRug.toFixed(3)} momentum=${(token.buyVolume / Math.max(token.sellVolume, 1e-6)).toFixed(2)}\nProposition: BUY ${this.config.tradeSizeNormal} SOL`;
    this.notify(msg);
  }

  notifyEntry(position: Position, pRug: number) {
    this.notify(`Entrée sur ${position.tokenMint} à ${position.entryPrice.toFixed(6)} | taille ${position.sizeSol} SOL | p_rug=${pRug.toFixed(3)}`);
  }

  notifyExit(position: Position, exitPrice: number, reason: string, pnl: number) {
    const label = reason === 'TP' ? 'TP' : reason === 'RUG_RISK' ? 'Sortie d\'urgence' : 'Momentum cassé';
    this.notify(`${label} sur ${position.tokenMint} | pnl=${(pnl * 100).toFixed(2)}% | prix sortie ${exitPrice.toFixed(6)}`);
  }
}
