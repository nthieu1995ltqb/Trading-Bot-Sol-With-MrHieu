import { PublicKey } from "@solana/web3.js";

export interface JupiterQuoteParams {
  inputMint: string;
  outputMint: string;
  amount: number;
  slippageBps?: number;
  onlyDirectRoutes?: boolean;
}

export interface JupiterQuoteResponse {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  platformFee?: {
    amount: string;
    feeBps: number;
  };
  priceImpactPct: string;
  routePlan: Array<{
    swapInfo: {
      ammKey: string;
      label: string;
      inputMint: string;
      outputMint: string;
      inAmount: string;
      outAmount: string;
      feeAmount: string;
      feeMint: string;
    };
    percent: number;
  }>;
  contextSlot: number;
  timeTaken: number;
}

export interface JupiterSwapParams {
  quoteResponse: JupiterQuoteResponse;
  userPublicKey: string;
  wrapAndUnwrapSol?: boolean;
  dynamicComputeUnitLimit?: boolean;
  prioritizationFeeLamports?: {
    priorityLevelWithMaxLamports?: {
      maxLamports: number;
      priorityLevel: "min" | "low" | "medium" | "high" | "veryHigh";
    };
  };
}

export interface JupiterSwapResponse {
  swapTransaction: string;
  lastValidBlockHeight: number;
  prioritizationFeeLamports: number;
  computeUnitLimit: number;
  prioritizationType: {
    computeBudget: {
      microLamports: number;
      estimatedMicroLamports: number;
    };
  };
}

export class JupiterService {
  private baseUrl = "https://quote-api.jup.ag/v6";
  private cache = new Map<string, { data: JupiterQuoteResponse; timestamp: number }>();
  private cacheTTL = 5000; // 5 seconds

  async getQuote(params: JupiterQuoteParams): Promise<JupiterQuoteResponse | null> {
    try {
      const cacheKey = `${params.inputMint}-${params.outputMint}-${params.amount}-${params.slippageBps || 50}-${params.onlyDirectRoutes || false}`;
      const cached = this.cache.get(cacheKey);
      
      if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
        return cached.data;
      }

      const queryParams = new URLSearchParams({
        inputMint: params.inputMint,
        outputMint: params.outputMint,
        amount: params.amount.toString(),
        slippageBps: (params.slippageBps || 50).toString(),
      });

      if (params.onlyDirectRoutes) {
        queryParams.append("onlyDirectRoutes", "true");
      }

      const response = await fetch(`${this.baseUrl}/quote?${queryParams.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.error(`Jupiter quote API error: ${response.status} ${response.statusText}`);
        return null;
      }

      const data = await response.json();
      this.cache.set(cacheKey, { data, timestamp: Date.now() });
      
      return data;
    } catch (error) {
      console.error('Error fetching Jupiter quote:', error);
      return null;
    }
  }

  async getSwapTransaction(params: JupiterSwapParams): Promise<JupiterSwapResponse | null> {
    try {
      const response = await fetch(`${this.baseUrl}/swap`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          quoteResponse: params.quoteResponse,
          userPublicKey: params.userPublicKey,
          wrapAndUnwrapSol: params.wrapAndUnwrapSol ?? true,
          dynamicComputeUnitLimit: params.dynamicComputeUnitLimit ?? true,
          prioritizationFeeLamports: params.prioritizationFeeLamports || {
            priorityLevelWithMaxLamports: {
              maxLamports: 10000000,
              priorityLevel: "high"
            }
          }
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Jupiter swap API error: ${response.status} ${response.statusText}`, errorText);
        return null;
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error getting Jupiter swap transaction:', error);
      return null;
    }
  }

  async getSwapInstructions(params: JupiterSwapParams): Promise<any | null> {
    try {
      const response = await fetch(`${this.baseUrl}/swap-instructions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          quoteResponse: params.quoteResponse,
          userPublicKey: params.userPublicKey,
        }),
      });

      if (!response.ok) {
        console.error(`Jupiter swap-instructions API error: ${response.status}`);
        return null;
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting Jupiter swap instructions:', error);
      return null;
    }
  }

  // Helper to convert token amount to smallest unit
  convertToSmallestUnit(amount: number, decimals: number): number {
    return Math.floor(amount * Math.pow(10, decimals));
  }

  // Helper to convert from smallest unit to token amount
  convertFromSmallestUnit(amount: string, decimals: number): number {
    return parseInt(amount) / Math.pow(10, decimals);
  }

  // Get token info (you'll need to extend this with actual token registry)
  getTokenDecimals(tokenSymbol: string): number {
    const tokenDecimals: Record<string, number> = {
      'SOL': 9,
      'USDC': 6,
      'USDT': 6,
      'BTC': 8,
    };
    return tokenDecimals[tokenSymbol] || 9;
  }

  // Common Solana token addresses
  getTokenMintAddress(tokenSymbol: string): string | null {
    const tokenMints: Record<string, string> = {
      'SOL': 'So11111111111111111111111111111111111111112', // Wrapped SOL
      'USDC': 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      'USDT': 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    };
    return tokenMints[tokenSymbol] || null;
  }
}

export const jupiterService = new JupiterService();
