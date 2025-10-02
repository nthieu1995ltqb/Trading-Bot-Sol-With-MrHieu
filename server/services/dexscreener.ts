import { DexScreenerTokenData, CandleData } from "@shared/schema";

export class DexScreenerService {
  private readonly baseUrl = "https://api.dexscreener.com";
  private cache = new Map<string, { data: DexScreenerTokenData; timestamp: number; isMock?: boolean }>();
  private candleCache = new Map<string, { data: CandleData[]; timestamp: number }>();
  private readonly cacheTimeout = 5000; // 5 seconds
  
  // Development mode configuration
  private readonly isDev = process.env.NODE_ENV === 'development';
  private readonly useMocks = process.env.USE_DEXS_MOCKS === 'true' || process.env.NODE_ENV === 'development';

  private getMockPair(chainId: string, pairId: string, lastKnownPrice?: string, lastKnownSymbol?: string, lastKnownName?: string): DexScreenerTokenData {
    // Known token prices for testing
    const knownTokens: Record<string, { price: string; symbol: string; name: string }> = {
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v': { price: '1.00', symbol: 'USDC', name: 'USD Coin' },
      'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB': { price: '1.00', symbol: 'USDT', name: 'Tether USD' },
      'So11111111111111111111111111111111111111112': { price: '100.00', symbol: 'SOL', name: 'Solana' },
    };

    const known = knownTokens[pairId];
    
    // PRIORITY: Use last known real price if available (preserves price continuity when API fails)
    // This prevents sudden price jumps when falling back to mock data
    let basePrice = lastKnownPrice || known?.price || '1.00';
    if (!lastKnownPrice && !known) {
      // Only generate hash-based price if we have no prior data
      let hash = 0;
      for (let i = 0; i < pairId.length; i++) {
        hash = ((hash << 5) - hash) + pairId.charCodeAt(i);
        hash = hash & hash;
      }
      const normalizedHash = Math.abs(hash) / 2147483647;
      basePrice = (0.0001 + normalizedHash * 0.0009).toFixed(8);
    }
    
    // Add realistic time-based price fluctuation (±3% per minute)
    // This simulates market movements while keeping prices within reasonable range
    const now = Date.now();
    const minutesSinceEpoch = Math.floor(now / 60000); // Changes every minute
    const fluctuationSeed = minutesSinceEpoch + pairId.charCodeAt(0);
    const fluctuationPercent = (Math.sin(fluctuationSeed) * 3) / 100; // ±3%
    const currentPrice = parseFloat(basePrice) * (1 + fluctuationPercent);
    const price = currentPrice.toFixed(8);
    
    const symbol = lastKnownSymbol || known?.symbol || 'TOKEN';
    const name = lastKnownName || known?.name || 'Test Token';

    return {
      chainId,
      dexId: 'raydium',
      url: `https://dexscreener.com/${chainId}/${pairId}`,
      pairAddress: pairId,
      baseToken: {
        address: pairId,
        name: name,
        symbol: symbol,
      },
      quoteToken: {
        address: 'So11111111111111111111111111111111111111112',
        name: 'Solana',
        symbol: 'SOL',
      },
      priceNative: price,
      priceUsd: price,
      txns: {
        m5: { buys: 10, sells: 8 },
        h1: { buys: 120, sells: 100 },
        h6: { buys: 720, sells: 600 },
        h24: { buys: 2880, sells: 2400 },
      },
      volume: {
        m5: 5000,
        h1: 60000,
        h6: 360000,
        h24: 1440000,
      },
      priceChange: {
        m5: 0.5,
        h1: 1.2,
        h6: -0.8,
        h24: 2.3,
      },
      liquidity: {
        usd: 500000,
        base: 250000,
        quote: 250000,
      },
      fdv: 1000000,
      marketCap: 800000,
      pairCreatedAt: Date.now() - 86400000, // 1 day ago
    };
  }

  async getTokenPair(chainId: string, pairId: string, ttl?: number): Promise<DexScreenerTokenData | null> {
    const cacheKey = `${chainId}:${pairId}`;
    const cached = this.cache.get(cacheKey);
    
    // Use custom ttl if provided, otherwise use default cacheTimeout
    const effectiveTtl = ttl !== undefined ? ttl : this.cacheTimeout;
    
    if (cached && Date.now() - cached.timestamp < effectiveTtl) {
      return cached.data;
    }

    try {
      const response = await fetch(`${this.baseUrl}/latest/dex/pairs/${chainId}/${pairId}`);
      
      if (!response.ok) {
        console.error(`DexScreener API error: ${response.status} ${response.statusText}`);
        
        // Return mock data in development mode
        if (this.useMocks) {
          // CRITICAL: Preserve last known price to prevent sudden jumps when API fails
          const lastPrice = cached?.data?.priceUsd;
          const lastSymbol = cached?.data?.baseToken?.symbol;
          const lastName = cached?.data?.baseToken?.name;
          console.warn(`[DEV] Using mock data for ${chainId}:${pairId}${lastPrice ? ` (preserving price: ${lastPrice})` : ''}`);
          const mockData = this.getMockPair(chainId, pairId, lastPrice, lastSymbol, lastName);
          this.cache.set(cacheKey, {
            data: mockData,
            timestamp: Date.now(),
            isMock: true
          });
          return mockData;
        }
        
        return null;
      }

      const result = await response.json();
      
      if (!result.pair) {
        console.error(`No pair data found for ${chainId}:${pairId}`);
        
        // Return mock data in development mode
        if (this.useMocks) {
          // CRITICAL: Preserve last known price to prevent sudden jumps when API fails
          const lastPrice = cached?.data?.priceUsd;
          const lastSymbol = cached?.data?.baseToken?.symbol;
          const lastName = cached?.data?.baseToken?.name;
          console.warn(`[DEV] Using mock data for ${chainId}:${pairId}${lastPrice ? ` (preserving price: ${lastPrice})` : ''}`);
          const mockData = this.getMockPair(chainId, pairId, lastPrice, lastSymbol, lastName);
          this.cache.set(cacheKey, {
            data: mockData,
            timestamp: Date.now(),
            isMock: true
          });
          return mockData;
        }
        
        return null;
      }

      const tokenData: DexScreenerTokenData = result.pair;
      
      // Cache the result
      this.cache.set(cacheKey, {
        data: tokenData,
        timestamp: Date.now(),
        isMock: false
      });

      return tokenData;
    } catch (error) {
      console.error("Error fetching token data from DexScreener:", error);
      
      // Return mock data in development mode
      if (this.useMocks) {
        // CRITICAL: Preserve last known price to prevent sudden jumps when API fails
        const lastPrice = cached?.data?.priceUsd;
        const lastSymbol = cached?.data?.baseToken?.symbol;
        const lastName = cached?.data?.baseToken?.name;
        console.warn(`[DEV] Using mock data for ${chainId}:${pairId} due to fetch error${lastPrice ? ` (preserving price: ${lastPrice})` : ''}`);
        const mockData = this.getMockPair(chainId, pairId, lastPrice, lastSymbol, lastName);
        this.cache.set(cacheKey, {
          data: mockData,
          timestamp: Date.now(),
          isMock: true
        });
        return mockData;
      }
      
      return null;
    }
  }
  
  isMockData(chainId: string, pairId: string): boolean {
    const cacheKey = `${chainId}:${pairId}`;
    const cached = this.cache.get(cacheKey);
    return cached?.isMock === true;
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
