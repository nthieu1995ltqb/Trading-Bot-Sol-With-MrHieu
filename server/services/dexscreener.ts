import { DexScreenerTokenData, CandleData } from "@shared/schema";

export class DexScreenerService {
  private readonly baseUrl = "https://api.dexscreener.com";
  private cache = new Map<string, { data: DexScreenerTokenData; timestamp: number }>();
  private candleCache = new Map<string, { data: CandleData[]; timestamp: number }>();
  private readonly cacheTimeout = 5000; // 5 seconds

  async getTokenPair(chainId: string, pairId: string): Promise<DexScreenerTokenData | null> {
    const cacheKey = `${chainId}:${pairId}`;
    const cached = this.cache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }

    try {
      const response = await fetch(`${this.baseUrl}/latest/dex/pairs/${chainId}/${pairId}`);
      
      if (!response.ok) {
        console.error(`DexScreener API error: ${response.status} ${response.statusText}`);
        return null;
      }

      const result = await response.json();
      
      if (!result.pair) {
        console.error(`No pair data found for ${chainId}:${pairId}`);
        return null;
      }

      const tokenData: DexScreenerTokenData = result.pair;
      
      // Cache the result
      this.cache.set(cacheKey, {
        data: tokenData,
        timestamp: Date.now()
      });

      return tokenData;
    } catch (error) {
      console.error("Error fetching token data from DexScreener:", error);
      return null;
    }
  }

  async searchTokens(chainId: string, query: string): Promise<DexScreenerTokenData[]> {
    try {
      const response = await fetch(`${this.baseUrl}/latest/dex/search/?q=${encodeURIComponent(query)}`);
      
      if (!response.ok) {
        return [];
      }

      const result = await response.json();
      return result.pairs?.filter((pair: DexScreenerTokenData) => pair.chainId === chainId) || [];
    } catch (error) {
      console.error("Error searching tokens:", error);
      return [];
    }
  }

  async getCandles(chainId: string, pairId: string, timeframe: '5s' | '1m' | '5m' = '5s'): Promise<CandleData[]> {
    const cacheKey = `${chainId}:${pairId}:${timeframe}`;
    const cached = this.candleCache.get(cacheKey);
    
    // Cache timeout based on timeframe
    const cacheTimeout = timeframe === '5s' ? 5000 : timeframe === '1m' ? 60000 : 300000;
    
    if (cached && Date.now() - cached.timestamp < cacheTimeout) {
      return cached.data;
    }

    try {
      // Get current token data
      const tokenData = await this.getTokenPair(chainId, pairId);
      if (!tokenData) {
        return [];
      }

      const currentPrice = parseFloat(tokenData.priceUsd);
      if (isNaN(currentPrice) || currentPrice <= 0) {
        return [];
      }

      // Generate simulated candles based on timeframe
      const candles = this.generateSimulatedCandles(currentPrice, tokenData.volume.h1, timeframe);
      
      // Cache the result
      this.candleCache.set(cacheKey, {
        data: candles,
        timestamp: Date.now()
      });

      return candles;
    } catch (error) {
      console.error("Error fetching candles from DexScreener:", error);
      return [];
    }
  }

  private generateSimulatedCandles(currentPrice: number, volume: number, timeframe: '5s' | '1m' | '5m'): CandleData[] {
    const candles: CandleData[] = [];
    const now = Date.now();
    
    // Number of candles and interval based on timeframe
    const config = {
      '5s': { count: 100, interval: 5000 },      // 100 candles, 5 second intervals
      '1m': { count: 60, interval: 60000 },      // 60 candles, 1 minute intervals
      '5m': { count: 48, interval: 300000 }      // 48 candles, 5 minute intervals
    };
    
    const { count, interval } = config[timeframe];
    const volatility = 0.02; // 2% price volatility
    
    // Start from past and move to present
    for (let i = count - 1; i >= 0; i--) {
      const time = now - (i * interval);
      
      // Generate realistic OHLC values with some randomness
      const variation = (Math.random() - 0.5) * volatility * currentPrice;
      const open = i === count - 1 ? currentPrice * 0.98 : candles[candles.length - 1]?.close || currentPrice;
      const close = i === 0 ? currentPrice : open + variation;
      
      const high = Math.max(open, close) * (1 + Math.random() * 0.01);
      const low = Math.min(open, close) * (1 - Math.random() * 0.01);
      
      const candleVolume = (volume / count) * (0.5 + Math.random());
      
      candles.push({
        time: Math.floor(time / 1000), // Convert to seconds for TradingView
        open: parseFloat(open.toFixed(8)),
        high: parseFloat(high.toFixed(8)),
        low: parseFloat(low.toFixed(8)),
        close: parseFloat(close.toFixed(8)),
        volume: parseFloat(candleVolume.toFixed(2))
      });
    }
    
    return candles;
  }

  clearCache(): void {
    this.cache.clear();
    this.candleCache.clear();
  }
}

export const dexScreenerService = new DexScreenerService();
