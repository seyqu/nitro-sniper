import { clusterApiUrl, ComputeBudgetProgram, Connection, Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { logger } from '../utils/logger.js';
import { Config } from '../utils/types.js';

export class SolanaClient {
  private connection: Connection;
  private wsConnection: Connection;
  private keypair: Keypair;

  constructor(private config: Config) {
    this.connection = new Connection(config.rpcUrl || clusterApiUrl('mainnet-beta'), {
      commitment: 'confirmed',
    });
    this.wsConnection = new Connection(config.wsUrl || config.rpcUrl, {
      commitment: 'confirmed',
    });
    this.keypair = this.loadKeypair(config.privateKey);
  }

  private loadKeypair(secret: string): Keypair {
    try {
      const secretKey = Uint8Array.from(JSON.parse(secret));
      return Keypair.fromSecretKey(secretKey);
    } catch (e) {
      logger.warn('Falling back to base58 secret parsing for keypair.');
      return Keypair.fromSecretKey(Buffer.from(secret, 'base64'));
    }
  }

  getPublicKey(): PublicKey {
    return this.keypair.publicKey;
  }

  getConnection(): Connection {
    return this.connection;
  }

  getWsConnection(): Connection {
    return this.wsConnection;
  }

  async getTokenInfo(mint: string) {
    try {
      const supply = await this.connection.getTokenSupply(new PublicKey(mint));
      return { decimals: supply.value.decimals, supply: Number(supply.value.amount) };
    } catch (e) {
      logger.error('Error fetching token info', e);
      return null;
    }
  }

  async getPoolInfo(_poolAddress: string) {
    // Placeholder: would call on-chain program or AMM-specific endpoint
    return { liquidity: 0, price: 0 };
  }

  async getWalletTokenBalance(wallet: string, mint: string) {
    try {
      const balance = await this.connection.getTokenAccountsByOwner(new PublicKey(wallet), { mint: new PublicKey(mint) });
      return balance.value.length;
    } catch (e) {
      logger.error('Error fetching wallet token balance', e);
      return 0;
    }
  }

  async sendTransaction(tx: Transaction): Promise<string> {
    try {
      const priorityIx = ComputeBudgetProgram.setComputeUnitPrice({
        microLamports: this.config.priorityFeeMicroLamports,
      });
      tx.feePayer = this.keypair.publicKey;
      tx.recentBlockhash = (await this.connection.getLatestBlockhash()).blockhash;
      tx.add(priorityIx);
      tx.sign(this.keypair);
      const signature = await this.connection.sendRawTransaction(tx.serialize());
      return signature;
    } catch (e) {
      logger.error('Failed to send transaction', e);
      throw e;
    }
  }
}
