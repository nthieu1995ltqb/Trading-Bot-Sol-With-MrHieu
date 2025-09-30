import { TradingBot, TradingRule, DexScreenerTokenData } from "@shared/schema";
import { apiRequest } from "./queryClient";

export class TradingEngine {
  private bots = new Map<string, TradingBot>();
  private tokenData = new Map<string, DexScreenerTokenData>();
  private wsConnection: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  constructor() {
    this.connectWebSocket();
  }

  // WebSocket connection for real-time updates
  private connectWebSocket() {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    this.wsConnection = new WebSocket(wsUrl);
    
    this.wsConnection.onopen = () => {
      console.log("Trading engine WebSocket connected");
      this.reconnectAttempts = 0;
      
      // Subscribe to bot updates
      this.wsConnection?.send(JSON.stringify({
        type: "SUBSCRIBE",
        channels: ["BOT_UPDATES", "TOKEN_UPDATES"]
      }));
    };
    
    this.wsConnection.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        this.handleWebSocketMessage(message);
      } catch (error) {
        console.error("Error parsing WebSocket message:", error);
      }
    };
    
    this.wsConnection.onclose = () => {
      console.log("Trading engine WebSocket disconnected");
      this.handleReconnect();
    };
    
    this.wsConnection.onerror = (error) => {
      console.error("Trading engine WebSocket error:", error);
    };
  }

  private handleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      
      console.log(`Attempting to reconnect WebSocket in ${delay}ms (attempt ${this.reconnectAttempts})`);
      
      setTimeout(() => {
        this.connectWebSocket();
      }, delay);
    } else {
      console.error("Max reconnection attempts reached");
    }
  }

  private handleWebSocketMessage(message: any) {
    switch (message.type) {
      case "BOT_CREATED":
      case "BOT_UPDATED":
        if (message.data) {
          this.bots.set(message.data.id, message.data);
        }
        break;
        
      case "BOT_DELETED":
        if (message.data?.id) {
          this.bots.delete(message.data.id);
        }
        break;
        
      case "TOKEN_UPDATE":
        if (message.data) {
          const key = `${message.data.chainId}:${message.data.pairAddress}`;
          this.tokenData.set(key, message.data);
        }
        break;
        
      case "TRADE_EVENT":
        this.handleTradeEvent(message.data);
        break;
    }
  }

  // Create a new trading bot
  async createBot(botConfig: any): Promise<TradingBot> {
    try {
      const response = await apiRequest("POST", "/api/bots", botConfig);
      const bot = await response.json();
      
      this.bots.set(bot.id, bot);
      return bot;
    } catch (error) {
      console.error("Error creating bot:", error);
      throw error;
    }
  }

  // Start a bot
  async startBot(botId: string): Promise<void> {
    try {
      await apiRequest("POST", `/api/bots/${botId}/start`);
      
      const bot = this.bots.get(botId);
      if (bot) {
        bot.isActive = true;
        this.bots.set(botId, bot);
      }
    } catch (error) {
      console.error("Error starting bot:", error);
      throw error;
    }
  }

  // Stop a bot
  async stopBot(botId: string): Promise<void> {
    try {
      await apiRequest("POST", `/api/bots/${botId}/stop`);
      
      const bot = this.bots.get(botId);
      if (bot) {
        bot.isActive = false;
        this.bots.set(botId, bot);
      }
    } catch (error) {
      console.error("Error stopping bot:", error);
      throw error;
    }
  }

  // Delete a bot
  async deleteBot(botId: string): Promise<void> {
    try {
      await apiRequest("DELETE", `/api/bots/${botId}`);
      this.bots.delete(botId);
    } catch (error) {
      console.error("Error deleting bot:", error);
      throw error;
    }
  }

  // Get bot by ID
  getBot(botId: string): TradingBot | undefined {
    return this.bots.get(botId);
  }

  // Get all bots
  getAllBots(): TradingBot[] {
    return Array.from(this.bots.values());
  }

  // Get active bots
  getActiveBots(): TradingBot[] {
    return this.getAllBots().filter(bot => bot.isActive);
  }

  // Get token data
  getTokenData(chainId: string, pairId: string): DexScreenerTokenData | undefined {
    const key = `${chainId}:${pairId}`;
    return this.tokenData.get(key);
  }

  // Evaluate trading rules
  evaluateRules(rules: TradingRule[], tokenData: DexScreenerTokenData): boolean {
    if (!rules || rules.length === 0) return false;

    let result = true;
    let currentOperator = "AND";

    for (const rule of rules) {
      const ruleResult = this.evaluateRule(rule, tokenData);
      
      if (currentOperator === "AND") {
        result = result && ruleResult;
      } else {
        result = result || ruleResult;
      }
      
      currentOperator = rule.logicalOperator || "AND";
    }

    return result;
  }

  private evaluateRule(rule: TradingRule, tokenData: DexScreenerTokenData): boolean {
    const value = this.getMetricValue(rule.metric, tokenData);
    
    switch (rule.operator) {
      case ">":
        return value > rule.value;
      case "<":
        return value < rule.value;
      case ">=":
        return value >= rule.value;
      case "<=":
        return value <= rule.value;
      case "=":
        return value === rule.value;
      default:
        return false;
    }
  }

  private getMetricValue(metric: string, tokenData: DexScreenerTokenData): number {
    switch (metric) {
      case "txns_m5_buys":
        return tokenData.txns.m5.buys;
      case "txns_m5_sells":
        return tokenData.txns.m5.sells;
      case "txns_h1_buys":
        return tokenData.txns.h1.buys;
      case "txns_h1_sells":
        return tokenData.txns.h1.sells;
      case "txns_h6_buys":
        return tokenData.txns.h6.buys;
      case "txns_h6_sells":
        return tokenData.txns.h6.sells;
      case "txns_h24_buys":
        return tokenData.txns.h24.buys;
      case "txns_h24_sells":
        return tokenData.txns.h24.sells;
      case "volume_m5":
        return tokenData.volume.m5;
      case "volume_h1":
        return tokenData.volume.h1;
      case "volume_h6":
        return tokenData.volume.h6;
      case "volume_h24":
        return tokenData.volume.h24;
      case "priceChange_m5":
        return tokenData.priceChange.m5;
      case "priceChange_h1":
        return tokenData.priceChange.h1;
      case "priceChange_h6":
        return tokenData.priceChange.h6;
      case "priceChange_h24":
        return tokenData.priceChange.h24;
      case "liquidity_usd":
        return tokenData.liquidity.usd;
      case "marketCap":
        return tokenData.marketCap;
      case "priceUsd":
        return parseFloat(tokenData.priceUsd);
      default:
        return 0;
    }
  }

  // Calculate bot performance metrics
  calculateBotPerformance(bot: TradingBot): {
    unrealizedPnl: number;
    unrealizedPnlPercent: number;
    totalInvested: number;
    currentValue: number;
  } {
    // This would need trade history to calculate properly
    // For now, return mock data based on bot status
    const totalInvested = parseFloat(bot.initialInvestment);
    const mockCurrentValue = totalInvested * (1 + (Math.random() * 0.4 - 0.2)); // ±20% random
    
    return {
      unrealizedPnl: mockCurrentValue - totalInvested,
      unrealizedPnlPercent: ((mockCurrentValue - totalInvested) / totalInvested) * 100,
      totalInvested,
      currentValue: mockCurrentValue,
    };
  }

  // Handle trade events from WebSocket
  private handleTradeEvent(tradeData: any) {
    console.log("Trade event received:", tradeData);
    
    // Update bot status based on trade event
    const bot = this.bots.get(tradeData.botId);
    if (bot) {
      // Update bot based on trade type
      switch (tradeData.eventType) {
        case "BUY":
          bot.status = "ENTERED";
          break;
        case "DCA":
          // Update DCA status
          break;
        case "SELL":
          bot.status = "CLOSED";
          bot.isActive = false;
          break;
      }
      
      this.bots.set(bot.id, bot);
    }
  }

  // Get bot status summary
  getBotStatusSummary(): {
    total: number;
    active: number;
    waiting: number;
    entered: number;
    dca: number;
    closed: number;
  } {
    const bots = this.getAllBots();
    
    return {
      total: bots.length,
      active: bots.filter(b => b.isActive).length,
      waiting: bots.filter(b => b.status === "WAITING_FOR_ENTRY").length,
      entered: bots.filter(b => b.status === "ENTERED").length,
      dca: bots.filter(b => b.status.startsWith("DCA_")).length,
      closed: bots.filter(b => b.status === "CLOSED").length,
    };
  }

  // Simulate trading for demo mode
  simulateDemoTrade(botId: string, tokenData: DexScreenerTokenData): {
    canBuy: boolean;
    canDca: boolean;
    shouldSell: boolean;
    reason: string;
  } {
    const bot = this.getBot(botId);
    if (!bot) {
      return { canBuy: false, canDca: false, shouldSell: false, reason: "Bot not found" };
    }

    if (!bot.isDemo) {
      return { canBuy: false, canDca: false, shouldSell: false, reason: "Not in demo mode" };
    }

    // Evaluate buy rules
    const canBuy = bot.status === "WAITING_FOR_ENTRY" && 
                   this.evaluateRules(bot.buyRules as TradingRule[], tokenData);

    // Evaluate DCA rules
    const dcaCount = this.getCurrentDcaCount(bot.status);
    const maxDca = bot.maxDcaCount || 3;
    const canDca = dcaCount < maxDca && 
                   this.evaluateRules(bot.dcaRules as TradingRule[], tokenData);

    // Check exit conditions (simplified)
    const currentPrice = parseFloat(tokenData.priceUsd);
    const shouldSell = false; // Would need average price calculation

    return {
      canBuy,
      canDca,
      shouldSell,
      reason: canBuy ? "Buy conditions met" : 
              canDca ? "DCA conditions met" :
              shouldSell ? "Exit conditions met" : "No action"
    };
  }

  private getCurrentDcaCount(status: string): number {
    if (status === "DCA_1") return 1;
    if (status === "DCA_2") return 2;
    if (status === "DCA_3") return 3;
    return 0;
  }

  // Clean up resources
  disconnect() {
    if (this.wsConnection && this.wsConnection.readyState === WebSocket.OPEN) {
      this.wsConnection.close();
    }
    this.bots.clear();
    this.tokenData.clear();
  }
}

// Create singleton instance
export const tradingEngine = new TradingEngine();

// Utility functions for common trading operations
export const tradingUtils = {
  formatStatus: (status: string): string => {
    switch (status) {
      case "WAITING_FOR_ENTRY":
        return "Đang chờ mua";
      case "ENTERED":
        return "Đã vào lệnh";
      case "DCA_1":
        return "DCA lần 1";
      case "DCA_2":
        return "DCA lần 2";
      case "DCA_3":
        return "DCA lần 3";
      case "CLOSED":
        return "Hoàn tất chu kỳ";
      default:
        return status;
    }
  },

  getStatusColor: (status: string): string => {
    switch (status) {
      case "WAITING_FOR_ENTRY":
        return "status-waiting";
      case "ENTERED":
        return "status-entered";
      case "DCA_1":
      case "DCA_2":
      case "DCA_3":
        return "status-dca";
      case "CLOSED":
        return "status-completed";
      default:
        return "bg-muted";
    }
  },

  getStatusProgress: (status: string): number => {
    switch (status) {
      case "WAITING_FOR_ENTRY":
        return 10;
      case "ENTERED":
        return 30;
      case "DCA_1":
        return 50;
      case "DCA_2":
        return 70;
      case "DCA_3":
        return 90;
      case "CLOSED":
        return 100;
      default:
        return 0;
    }
  },

  calculatePnl: (entryPrice: number, currentPrice: number, quantity: number): {
    absolute: number;
    percentage: number;
  } => {
    const absolute = (currentPrice - entryPrice) * quantity;
    const percentage = ((currentPrice - entryPrice) / entryPrice) * 100;
    
    return { absolute, percentage };
  },

  formatPnl: (pnl: number, isPercentage = false): string => {
    const sign = pnl >= 0 ? "+" : "";
    const suffix = isPercentage ? "%" : "";
    return `${sign}${pnl.toFixed(2)}${suffix}`;
  },
};
