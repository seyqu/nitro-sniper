export interface RiskCoefficients {
  a0: number;
  a1: number;
  a2: number;
  a3: number;
  a4: number;
  a5: number;
  a6: number;
  a7: number;
  a8: number;
  a9: number;
}

export interface Config {
  rpcUrl: string;
  wsUrl: string;
  privateKey: string;
  telegramBotToken: string;
  telegramChatId: string;
  profitTarget: number;
  lossEstimate: number;
  tradeSizeNormal: number;
  tradeSizeMicro: number;
  maxDailyLossPercent: number;
  maxPositions: number;
  refreshIntervalMs: number;
  riskCoefficients: RiskCoefficients;
  minLiquidity: number;
  minMarketCap: number;
  slippageBps: number;
  priorityFeeMicroLamports: number;
  paperTrading: boolean;
  autoTrading: boolean;
  ruggers: string[];
}

export interface TokenEvent {
  type: 'buy' | 'sell' | 'liquidity_add' | 'liquidity_remove' | 'pool_create';
  wallet: string;
  tokenMint: string;
  poolAddress: string;
  amount: number;
  price: number;
  timestamp: number;
}

export interface TokenState {
  tokenMint: string;
  poolAddress: string;
  price: number;
  liquidity: number;
  marketCap: number;
  ageSeconds: number;
  lastUpdated: number;
  rugSupplyShare: number;
  rugSupplyDelta: number;
  concentrationTop3: number;
  liqToMcRatio: number;
  betaRugVolume: number;
  buyVolume: number;
  sellVolume: number;
  buySpeed: number;
  flashPatternScore: number;
  multiWalletScore: number;
}

export interface Position {
  tokenMint: string;
  poolAddress: string;
  entryPrice: number;
  entryTime: number;
  sizeSol: number;
  sizeTokens: number;
  autoMode: boolean;
  lastPnl: number;
}

export interface TradeLogEntry {
  tokenMint: string;
  timestampEntry: number;
  timestampExit: number;
  entryPrice: number;
  exitPrice: number;
  pnlPercent: number;
  pnlSol: number;
  reasonExit: string;
  featuresEntry: TokenState & { p_rug_entry: number };
  featuresExit?: { p_rug_exit?: number; momentum_exit?: number };
}
