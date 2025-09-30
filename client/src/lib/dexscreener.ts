import { DexScreenerTokenData } from "@shared/schema";

export class DexScreenerClient {
  private readonly baseUrl = "https://api.dexscreener.com";
  private cache = new Map<string, { data: any; timestamp: number }>();
  private readonly cacheTimeout = 5000; // 5 seconds

  // Get token pair data directly from DexScreener API
  async getTokenPair(chainId: string, pairId: string): Promise<DexScreenerTokenData | null> {
    const cacheKey = `${chainId}:${pairId}`;
    const cached = this.cache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }

    try {
      const response = await fetch(`${this.baseUrl}/latest/dex/pairs/${chainId}/${pairId}`);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      
      if (!result.pair) {
        console.warn(`No pair data found for ${chainId}:${pairId}`);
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
      throw error;
    }
  }

  // Search for tokens
  async searchTokens(query: string, chainId?: string): Promise<DexScreenerTokenData[]> {
    try {
      const response = await fetch(`${this.baseUrl}/latest/dex/search/?q=${encodeURIComponent(query)}`);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      let pairs = result.pairs || [];

      // Filter by chain if specified
      if (chainId) {
        pairs = pairs.filter((pair: DexScreenerTokenData) => pair.chainId === chainId);
      }

      return pairs;
    } catch (error) {
      console.error("Error searching tokens:", error);
      throw error;
    }
  }

  // Get trending tokens for a specific chain
  async getTrendingTokens(chainId: string, limit = 20): Promise<DexScreenerTokenData[]> {
    try {
      const response = await fetch(`${this.baseUrl}/latest/dex/tokens/trending`);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      let pairs = result.pairs || [];

      // Filter by chain and limit
      pairs = pairs
        .filter((pair: DexScreenerTokenData) => pair.chainId === chainId)
        .slice(0, limit);

      return pairs;
    } catch (error) {
      console.error("Error getting trending tokens:", error);
      throw error;
    }
  }

  // Get new pairs for a specific chain
  async getNewPairs(chainId: string, limit = 50): Promise<DexScreenerTokenData[]> {
    try {
      const response = await fetch(`${this.baseUrl}/latest/dex/pairs/new`);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      let pairs = result.pairs || [];

      // Filter by chain and limit
      pairs = pairs
        .filter((pair: DexScreenerTokenData) => pair.chainId === chainId)
        .slice(0, limit);

      return pairs;
    } catch (error) {
      console.error("Error getting new pairs:", error);
      throw error;
    }
  }

  // Format price for display
  formatPrice(price: string | number): string {
    const p = typeof price === "string" ? parseFloat(price) : price;
    
    if (isNaN(p)) return "$0.00";
    
    if (p < 0.00001) return `$${p.toFixed(8)}`;
    if (p < 0.001) return `$${p.toFixed(6)}`;
    if (p < 1) return `$${p.toFixed(4)}`;
    if (p < 1000) return `$${p.toFixed(2)}`;
    
    return `$${p.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }

  // Format market cap and volume
  formatNumber(num: number | string): string {
    const n = typeof num === "string" ? parseFloat(num) : num;
    
    if (isNaN(n)) return "$0";
    
    if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
    if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
    
    return `$${n.toFixed(2)}`;
  }

  // Format percentage change
  formatPercent(percent: number): string {
    if (isNaN(percent)) return "0.00%";
    
    const sign = percent >= 0 ? "+" : "";
    return `${sign}${percent.toFixed(2)}%`;
  }

  // Format transaction counts
  formatTxnCount(count: number): string {
    if (count >= 1e6) return `${(count / 1e6).toFixed(1)}M`;
    if (count >= 1e3) return `${(count / 1e3).toFixed(1)}K`;
    return count.toString();
  }

  // Calculate price change direction and magnitude
  getPriceDirection(current: number, previous: number): "up" | "down" | "stable" {
    if (current > previous) return "up";
    if (current < previous) return "down";
    return "stable";
  }

  // Validate token data completeness
  validateTokenData(data: DexScreenerTokenData): boolean {
    return !!(
      data.baseToken?.symbol &&
      data.quoteToken?.symbol &&
      data.priceUsd &&
      data.volume &&
      data.txns
    );
  }

  // Get token safety score based on various factors
  getTokenSafetyScore(data: DexScreenerTokenData): number {
    let score = 0;
    
    // Liquidity score (0-30 points)
    const liquidity = data.liquidity?.usd || 0;
    if (liquidity > 1000000) score += 30;
    else if (liquidity > 100000) score += 20;
    else if (liquidity > 10000) score += 10;
    
    // Volume score (0-25 points)
    const volume24h = data.volume?.h24 || 0;
    if (volume24h > 1000000) score += 25;
    else if (volume24h > 100000) score += 15;
    else if (volume24h > 10000) score += 10;
    
    // Transaction activity score (0-25 points)
    const txns24h = (data.txns?.h24?.buys || 0) + (data.txns?.h24?.sells || 0);
    if (txns24h > 1000) score += 25;
    else if (txns24h > 100) score += 15;
    else if (txns24h > 10) score += 10;
    
    // Market cap score (0-20 points)
    const marketCap = data.marketCap || 0;
    if (marketCap > 10000000) score += 20;
    else if (marketCap > 1000000) score += 15;
    else if (marketCap > 100000) score += 10;
    
    return Math.min(score, 100);
  }

  // Clear cache
  clearCache(): void {
    this.cache.clear();
  }

  // Get cache stats
  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }
}

// Create singleton instance
export const dexScreenerClient = new DexScreenerClient();

// Utility functions for common operations
export const formatters = {
  price: (price: string | number) => dexScreenerClient.formatPrice(price),
  number: (num: number | string) => dexScreenerClient.formatNumber(num),
  percent: (percent: number) => dexScreenerClient.formatPercent(percent),
  txnCount: (count: number) => dexScreenerClient.formatTxnCount(count),
};

// Constants for token validation
export const TOKEN_VALIDATION = {
  MIN_LIQUIDITY: 10000,
  MIN_VOLUME_24H: 1000,
  MIN_TXN_COUNT_24H: 10,
  MIN_MARKET_CAP: 50000,
};

// Helper to check if token meets minimum criteria
export function isTokenTradeable(data: DexScreenerTokenData): boolean {
  return (
    (data.liquidity?.usd || 0) >= TOKEN_VALIDATION.MIN_LIQUIDITY &&
    (data.volume?.h24 || 0) >= TOKEN_VALIDATION.MIN_VOLUME_24H &&
    ((data.txns?.h24?.buys || 0) + (data.txns?.h24?.sells || 0)) >= TOKEN_VALIDATION.MIN_TXN_COUNT_24H &&
    (data.marketCap || 0) >= TOKEN_VALIDATION.MIN_MARKET_CAP
  );
}
