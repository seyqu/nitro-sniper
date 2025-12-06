import fs from 'fs';
import path from 'path';
import { createObjectCsvWriter } from 'csv-writer';
import { TradeLogEntry } from '../utils/types.js';

const LOG_PATH = path.resolve('trades_log.csv');

export class LogManager {
  private csvWriter = createObjectCsvWriter({
    path: LOG_PATH,
    append: true,
    header: [
      { id: 'tokenMint', title: 'tokenMint' },
      { id: 'timestampEntry', title: 'timestamp_entry' },
      { id: 'timestampExit', title: 'timestamp_exit' },
      { id: 'entryPrice', title: 'entryPrice' },
      { id: 'exitPrice', title: 'exitPrice' },
      { id: 'pnlPercent', title: 'pnlPercent' },
      { id: 'pnlSol', title: 'pnlSol' },
      { id: 'reasonExit', title: 'reasonExit' },
      { id: 'featuresEntry', title: 'featuresEntry' },
      { id: 'featuresExit', title: 'featuresExit' },
    ],
  });

  async logTrade(entry: TradeLogEntry) {
    await this.csvWriter.writeRecords([
      {
        tokenMint: entry.tokenMint,
        timestampEntry: entry.timestampEntry,
        timestampExit: entry.timestampExit,
        entryPrice: entry.entryPrice,
        exitPrice: entry.exitPrice,
        pnlPercent: entry.pnlPercent,
        pnlSol: entry.pnlSol,
        reasonExit: entry.reasonExit,
        featuresEntry: JSON.stringify(entry.featuresEntry),
        featuresExit: JSON.stringify(entry.featuresExit ?? {}),
      },
    ]);
  }

  getDailySummary() {
    if (!fs.existsSync(LOG_PATH)) return { count: 0, pnlSol: 0, avgPnlPercent: 0 };
    const lines = fs.readFileSync(LOG_PATH, 'utf-8').split(/\n/).slice(1).filter(Boolean);
    const today = new Date().toISOString().slice(0, 10);
    const records = lines
      .map((line) => line.split(','))
      .filter((cols) => new Date(Number(cols[1])).toISOString().startsWith(today));
    const pnlSol = records.reduce((acc, cols) => acc + Number(cols[6] || 0), 0);
    const pnlPercent = records.map((cols) => Number(cols[5] || 0));
    const avgPnlPercent = pnlPercent.length ? pnlPercent.reduce((a, b) => a + b, 0) / pnlPercent.length : 0;
    return { count: records.length, pnlSol, avgPnlPercent };
  }
}
