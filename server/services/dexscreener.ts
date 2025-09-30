import { DexScreenerTokenData } from "@shared/schema";

export class DexScreenerService {
  private readonly baseUrl = "https://api.dexscreener.com";
  private cache = new Map<string, { data: DexScreenerTokenData; timestamp: number }>();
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

  clearCache(): void {
    this.cache.clear();
  }
}

export const dexScreenerService = new DexScreenerService();
