import fetch from 'node-fetch';
import { PublicKey, Transaction } from '@solana/web3.js';
import { logger } from '../utils/logger.js';

const JUPITER_API = 'https://quote-api.jup.ag/v6';

interface SwapParams {
  ownerPublicKey: PublicKey;
  fromMint: string;
  toMint: string;
  amount: number;
  slippageBps: number;
}

export class JupiterClient {
  async buildSwapTxSolToToken(params: SwapParams): Promise<Transaction> {
    return this.buildSwapTransaction(params);
  }

  async buildSwapTxTokenToSol(params: SwapParams): Promise<Transaction> {
    return this.buildSwapTransaction(params);
  }

  private async buildSwapTransaction(params: SwapParams): Promise<Transaction> {
    const quoteUrl = `${JUPITER_API}/quote?inputMint=${params.fromMint}&outputMint=${params.toMint}&amount=${params.amount}&slippageBps=${params.slippageBps}`;
    const quote = await fetch(quoteUrl).then((r) => r.json());

    if (!quote || !quote.data || quote.data.length === 0) {
      throw new Error('No Jupiter routes available');
    }

    const bestRoute = quote.data[0];
    const swapUrl = `${JUPITER_API}/swap`; 
    const body = {
      route: bestRoute,
      userPublicKey: params.ownerPublicKey.toBase58(),
      wrapUnwrapSOL: true,
    };

    const swapResponse = await fetch(swapUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then((r) => r.json());

    if (!swapResponse.swapTransaction) {
      logger.error('Failed to get swap transaction from Jupiter', swapResponse);
      throw new Error('Missing swap transaction');
    }

    const txBuffer = Buffer.from(swapResponse.swapTransaction, 'base64');
    const transaction = Transaction.from(txBuffer);
    return transaction;
  }
}
