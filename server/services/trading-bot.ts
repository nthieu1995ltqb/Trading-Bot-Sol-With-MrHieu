import { storage } from "../storage";
import { dexScreenerService } from "./dexscreener";
import { TradingBot, TradingRule, DexScreenerTokenData } from "@shared/schema";

export class TradingBotService {
  private pollingIntervals = new Map<string, NodeJS.Timeout>();
  private previousPrices = new Map<string, number>(); // Track previous prices for price drop calculation

  async startBot(botId: string): Promise<boolean> {
    const bot = await storage.getBot(botId);
    if (!bot || !bot.isActive) {
      return false;
    }

    // Check if already running (idempotency)
    if (this.pollingIntervals.has(botId)) {
      console.log(`Bot ${botId} already running`);
      return true;
    }

    // Clear any previous price tracking state for fresh start
    this.previousPrices.delete(botId);

    // Start polling for this bot
    const interval = setInterval(async () => {
      await this.processBotCycle(bot);
    }, 5000); // Poll every 5 seconds

    this.pollingIntervals.set(botId, interval);
    console.log(`Started trading bot ${botId} for pair ${bot.chainId}:${bot.pairId}`);
    return true;
  }

  async stopBot(botId: string): Promise<boolean> {
    const bot = await storage.getBot(botId);
    if (!bot) {
      return false;
    }

    // Clear interval if exists
    const interval = this.pollingIntervals.get(botId);
    if (interval) {
      clearInterval(interval);
      this.pollingIntervals.delete(botId);
    }
    
    // Cleanup price tracking state
    this.previousPrices.delete(botId);
    
    // Always update isActive to false (idempotent)
    await storage.updateBot(botId, { isActive: false });
    console.log(`Stopped trading bot ${botId}`);
    return true;
  }

  async processBotCycle(bot: TradingBot): Promise<void> {
    try {
      // Refetch latest bot state from database to avoid stale data
      const latestBot = await storage.getBot(bot.id);
      if (!latestBot || !latestBot.isActive) {
        console.log(`Bot ${bot.id} is no longer active, stopping cycle`);
        this.stopBot(bot.id);
        return;
      }

      // Get current token data
      const tokenData = await dexScreenerService.getTokenPair(latestBot.chainId, latestBot.pairId);
      if (!tokenData) {
        console.error(`No token data available for bot ${latestBot.id}`);
        return;
      }

      const currentPrice = parseFloat(tokenData.priceUsd);
      
      switch (latestBot.status) {
        case "WAITING_FOR_ENTRY":
          await this.checkEntryConditions(latestBot, tokenData);
          break;
          
        case "ENTERED":
        case "DCA_1":
        case "DCA_2":
        case "DCA_3":
          await this.checkDcaConditions(latestBot, tokenData);
          await this.checkExitConditions(latestBot, tokenData);
          break;
      }
    } catch (error) {
      console.error(`Error processing bot cycle for ${bot.id}:`, error);
    }
  }

  private async checkEntryConditions(bot: TradingBot, tokenData: DexScreenerTokenData): Promise<void> {
    const currentPrice = parseFloat(tokenData.priceUsd);
    const buyRules = bot.buyRules as TradingRule[];
    
    // Điều kiện 1: Kiểm tra % giảm giá (nếu được thiết lập)
    if (bot.priceDropTriggerPercent) {
      const previousPrice = this.previousPrices.get(bot.id);
      
      // Chu kỳ đầu tiên: lưu giá làm baseline và return (không kiểm tra điều kiện 2)
      if (previousPrice === undefined) {
        this.previousPrices.set(bot.id, currentPrice);
        console.log(`Bot ${bot.id} initialized baseline price at $${currentPrice}`);
        return;
      }
      
      const priceDropPercent = ((previousPrice - currentPrice) / previousPrice) * 100;
      
      // Nếu giá chưa giảm đủ % được thiết lập, cập nhật giá và return
      if (priceDropPercent < parseFloat(bot.priceDropTriggerPercent)) {
        this.previousPrices.set(bot.id, currentPrice);
        return;
      }
      
      // Giá đã giảm đủ %, tiếp tục kiểm tra điều kiện 2
      console.log(`Bot ${bot.id} price dropped ${priceDropPercent.toFixed(2)}% (required: ${bot.priceDropTriggerPercent}%), checking other conditions...`);
      
      // Cập nhật giá hiện tại để so sánh chu kỳ tiếp theo
      this.previousPrices.set(bot.id, currentPrice);
    }
    
    // Điều kiện 2: Kiểm tra các điều kiện khác (volume, txns, etc.)
    if (this.evaluateRules(buyRules, tokenData)) {
      await this.executeBuy(bot, tokenData, "BUY");
      await storage.updateBot(bot.id, { status: "ENTERED" });
      console.log(`Bot ${bot.id} entered position at $${tokenData.priceUsd}`);
      
      // Reset previous price sau khi mua
      this.previousPrices.delete(bot.id);
    }
  }

  private async checkDcaConditions(bot: TradingBot, tokenData: DexScreenerTokenData): Promise<void> {
    const currentDcaCount = this.getCurrentDcaCount(bot.status);
    const maxDca = bot.maxDcaCount || 3;
    
    if (currentDcaCount >= maxDca) {
      return; // Max DCA reached
    }
    
    // Check DCA mode
    const dcaMode = bot.dcaMode || "manual";
    
    if (dcaMode === "auto") {
      await this.checkAutoDcaConditions(bot, tokenData, currentDcaCount);
    } else {
      // Manual mode: use dcaRules
      const dcaRules = bot.dcaRules as TradingRule[];
      if (this.evaluateRules(dcaRules, tokenData)) {
        await this.executeBuy(bot, tokenData, "DCA");
        const newStatus = `DCA_${currentDcaCount + 1}` as any;
        await storage.updateBot(bot.id, { status: newStatus });
        console.log(`Bot ${bot.id} executed DCA ${currentDcaCount + 1} at $${tokenData.priceUsd}`);
      }
    }
  }

  private async checkAutoDcaConditions(bot: TradingBot, tokenData: DexScreenerTokenData, currentDcaCount: number): Promise<void> {
    // Get auto DCA parameters
    const baseDropPercent = parseFloat(bot.dcaBaseDropPercent || "0");
    const priceStepMultiplier = parseFloat(bot.dcaPriceStepMultiplier || "1");
    const moneyMultiplier = parseFloat(bot.dcaMoneyMultiplier || "1");
    
    if (baseDropPercent === 0 || priceStepMultiplier === 0 || moneyMultiplier === 0) {
      console.log(`Bot ${bot.id} auto DCA missing parameters, skipping`);
      return;
    }
    
    // Calculate CUMULATIVE required drop for this DCA level
    // This ensures each DCA requires progressively more total drop from initial BUY price
    // DCA 1: baseDropPercent × (M^0) = baseDropPercent
    // DCA 2: baseDropPercent × (M^0 + M^1) 
    // DCA 3: baseDropPercent × (M^0 + M^1 + M^2)
    // This works correctly for M < 1, M = 1, and M > 1
    let cumulativeMultiplier = 0;
    for (let i = 0; i <= currentDcaCount; i++) {
      cumulativeMultiplier += Math.pow(priceStepMultiplier, i);
    }
    const requiredDrop = baseDropPercent * cumulativeMultiplier;
    
    // Get INITIAL BUY price from current cycle (not last DCA)
    const trades = await storage.getTradeHistory(bot.id);
    const currentCycle = bot.currentCycle ?? 1;
    const currentCycleTrades = trades.filter(t => t.cycleNumber === currentCycle);
    const buyTrades = currentCycleTrades.filter(t => 
      (t.eventType === "BUY" || t.eventType === "DCA") && t.priceUsd
    );
    
    if (buyTrades.length === 0) {
      console.log(`Bot ${bot.id} no buy trades found for auto DCA calculation`);
      return;
    }
    
    // Get the INITIAL BUY price (first BUY event in current cycle)
    const initialBuyTrade = buyTrades.find(t => t.eventType === "BUY");
    if (!initialBuyTrade) {
      console.log(`Bot ${bot.id} no initial BUY trade found for auto DCA calculation`);
      return;
    }
    
    const initialBuyPrice = parseFloat(initialBuyTrade.priceUsd!);
    const currentPrice = parseFloat(tokenData.priceUsd);
    
    // Calculate actual drop from INITIAL BUY price
    const actualDropPercent = ((initialBuyPrice - currentPrice) / initialBuyPrice) * 100;
    
    // Check if price dropped enough for this DCA level
    if (actualDropPercent >= requiredDrop) {
      // Calculate order amount for this DCA level
      const baseAmount = parseFloat(bot.dcaAmount);
      let orderAmount = baseAmount;
      for (let i = 0; i < currentDcaCount; i++) {
        orderAmount = orderAmount * moneyMultiplier;
      }
      
      console.log(`Bot ${bot.id} auto DCA ${currentDcaCount + 1} triggered: price dropped ${actualDropPercent.toFixed(2)}% (required: ${requiredDrop.toFixed(2)}%), order amount: $${orderAmount.toFixed(2)}`);
      
      // Execute DCA with calculated amount
      await this.executeBuy(bot, tokenData, "DCA", orderAmount.toString());
      const newStatus = `DCA_${currentDcaCount + 1}` as any;
      await storage.updateBot(bot.id, { status: newStatus });
    }
  }

  private async checkExitConditions(bot: TradingBot, tokenData: DexScreenerTokenData): Promise<void> {
    const currentPrice = parseFloat(tokenData.priceUsd);
    const avgPrice = await this.calculateAveragePrice(bot.id, bot.currentCycle ?? 1);
    
    if (avgPrice === 0) return;
    
    const profitPercent = ((currentPrice - avgPrice) / avgPrice) * 100;
    
    // Check take profit
    if (profitPercent >= parseFloat(bot.takeProfitPercent)) {
      await this.executeSell(bot, tokenData, "SELL");
      await this.handleBotExitOrRestart(bot, tokenData, profitPercent, "take profit");
      return;
    }
    
    // Check stop loss
    if (profitPercent <= -parseFloat(bot.stopLossPercent)) {
      await this.executeSell(bot, tokenData, "SELL");
      await this.handleBotExitOrRestart(bot, tokenData, profitPercent, "stop loss");
      return;
    }
  }

  private async handleBotExitOrRestart(bot: TradingBot, tokenData: DexScreenerTokenData, profitPercent: number, reason: string): Promise<void> {
    // Save completion history for this cycle
    await this.saveBotCompletion(bot, tokenData, profitPercent);
    
    // If autoRestart is disabled, complete the bot
    if (!bot.autoRestart) {
      await this.completeBotAndStop(bot, reason);
      return;
    }
    
    // If autoRestart is enabled, check if we can restart
    const currentCycle = bot.currentCycle || 1;
    const maxCycles = bot.maxRestartCycles || 1;
    
    if (currentCycle >= maxCycles) {
      console.log(`Bot ${bot.id} reached max restart cycles (${maxCycles}), completing...`);
      await this.completeBotAndStop(bot, `${reason} - max cycles reached`);
      return;
    }
    
    // Restart the bot for next cycle
    await this.restartBotForNextCycle(bot, currentCycle);
  }

  private async completeBotAndStop(bot: TradingBot, reason: string): Promise<void> {
    await storage.updateBot(bot.id, { 
      status: "CLOSED", 
      isActive: false, 
      isCompleted: true 
    });
    console.log(`Bot ${bot.id} completed: ${reason}`);
    this.stopBot(bot.id);
  }

  private async restartBotForNextCycle(bot: TradingBot, currentCycle: number): Promise<void> {
    const nextCycle = currentCycle + 1;
    
    // Reset bot to WAITING_FOR_ENTRY state for next cycle
    await storage.updateBot(bot.id, {
      status: "WAITING_FOR_ENTRY",
      currentCycle: nextCycle,
      isActive: true,
      isCompleted: false
    });
    
    // Clear price tracking for fresh start
    this.previousPrices.delete(bot.id);
    
    console.log(`Bot ${bot.id} restarted for cycle ${nextCycle}/${bot.maxRestartCycles}`);
  }

  private async saveBotCompletion(bot: TradingBot, tokenData: DexScreenerTokenData, profitLossPercent: number): Promise<void> {
    try {
      // Calculate total invested (sum of buy trades in current cycle)
      const currentCycle = bot.currentCycle ?? 1;
      const trades = await storage.getTradeHistory(bot.id);
      const buyTrades = trades.filter(t => 
        t.cycleNumber === currentCycle &&
        (t.eventType === "BUY" || t.eventType === "DCA") && 
        t.usdtSpent
      );
      
      const totalInvested = buyTrades.reduce((sum, trade) => 
        sum + parseFloat(trade.usdtSpent!), 0
      );
      
      // Calculate final value (total tokens in current cycle * current price)
      const totalTokens = await this.calculateTotalTokens(bot.id, currentCycle);
      const currentPrice = parseFloat(tokenData.priceUsd);
      const finalValue = totalTokens * currentPrice;
      
      // Save completion history
      await storage.createBotCompletion({
        botId: bot.id,
        userId: bot.userId,
        botName: bot.name,
        tokenSymbol: bot.tokenSymbol || tokenData.baseToken.symbol,
        tokenName: bot.tokenName || tokenData.baseToken.name,
        profitLossPercent: profitLossPercent.toFixed(2),
        totalInvested: totalInvested.toFixed(8),
        finalValue: finalValue.toFixed(8),
      });
      
      console.log(`Saved completion history for bot ${bot.id}: ${profitLossPercent > 0 ? 'Profit' : 'Loss'} ${Math.abs(profitLossPercent).toFixed(2)}%`);
    } catch (error) {
      console.error(`Error saving bot completion for ${bot.id}:`, error);
    }
  }

  private evaluateRules(rules: TradingRule[], tokenData: DexScreenerTokenData): boolean {
    if (!rules || rules.length === 0) return true;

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

  private async executeBuy(bot: TradingBot, tokenData: DexScreenerTokenData, eventType: "BUY" | "DCA", customAmount?: string): Promise<void> {
    const price = parseFloat(tokenData.priceUsd);
    let usdtAmount: number;
    
    if (customAmount) {
      usdtAmount = parseFloat(customAmount);
    } else {
      usdtAmount = eventType === "BUY" ? parseFloat(bot.initialInvestment) : parseFloat(bot.dcaAmount);
    }
    
    const tokenQuantity = usdtAmount / price;

    // For demo mode, just record the trade
    if (bot.isDemo) {
      await storage.createTradeEvent({
        botId: bot.id,
        cycleNumber: bot.currentCycle ?? 1,
        eventType,
        priceUsd: price.toString(),
        tokenQuantity: tokenQuantity.toString(),
        usdtSpent: usdtAmount.toString(),
        txHash: `demo-${Date.now()}`,
      });
      
      // Update demo wallet balance
      if (bot.userId) {
        const wallet = await storage.getDemoWallet(bot.userId);
        if (wallet && wallet.usdtBalance) {
          const newBalance = parseFloat(wallet.usdtBalance) - usdtAmount;
          await storage.updateDemoWallet(bot.userId, {
            usdtBalance: Math.max(0, newBalance).toString()
          });
        }
      }
    } else {
      // TODO: Implement real blockchain transaction
      console.log(`Real trading not implemented yet for bot ${bot.id}`);
    }
  }

  private async executeSell(bot: TradingBot, tokenData: DexScreenerTokenData, eventType: "SELL"): Promise<void> {
    const price = parseFloat(tokenData.priceUsd);
    const totalTokens = await this.calculateTotalTokens(bot.id, bot.currentCycle ?? 1);
    const usdtReceived = totalTokens * price;

    // For demo mode, just record the trade
    if (bot.isDemo) {
      await storage.createTradeEvent({
        botId: bot.id,
        cycleNumber: bot.currentCycle ?? 1,
        eventType,
        priceUsd: price.toString(),
        tokenQuantity: totalTokens.toString(),
        usdtSpent: (-usdtReceived).toString(), // Negative because we're receiving
        txHash: `demo-${Date.now()}`,
      });
      
      // Update demo wallet balance
      if (bot.userId) {
        const wallet = await storage.getDemoWallet(bot.userId);
        if (wallet && wallet.usdtBalance) {
          const newBalance = parseFloat(wallet.usdtBalance) + usdtReceived;
          await storage.updateDemoWallet(bot.userId, {
            usdtBalance: newBalance.toString()
          });
        }
      }
    } else {
      // TODO: Implement real blockchain transaction
      console.log(`Real trading not implemented yet for bot ${bot.id}`);
    }
  }

  private getCurrentDcaCount(status: string): number {
    if (status === "DCA_1") return 1;
    if (status === "DCA_2") return 2;
    if (status === "DCA_3") return 3;
    return 0;
  }

  private async calculateAveragePrice(botId: string, currentCycle?: number): Promise<number> {
    const trades = await storage.getTradeHistory(botId);
    let buyTrades = trades.filter(t => 
      (t.eventType === "BUY" || t.eventType === "DCA") && 
      t.usdtSpent && 
      t.tokenQuantity
    );
    
    if (currentCycle !== undefined) {
      buyTrades = buyTrades.filter(t => t.cycleNumber === currentCycle);
    }
    
    if (buyTrades.length === 0) return 0;
    
    let totalCost = 0;
    let totalTokens = 0;
    
    for (const trade of buyTrades) {
      totalCost += parseFloat(trade.usdtSpent!);
      totalTokens += parseFloat(trade.tokenQuantity!);
    }
    
    return totalTokens > 0 ? totalCost / totalTokens : 0;
  }

  private async calculateTotalTokens(botId: string, currentCycle?: number): Promise<number> {
    const trades = await storage.getTradeHistory(botId);
    let buyTrades = trades.filter(t => 
      (t.eventType === "BUY" || t.eventType === "DCA") && 
      t.tokenQuantity
    );
    
    if (currentCycle !== undefined) {
      buyTrades = buyTrades.filter(t => t.cycleNumber === currentCycle);
    }
    
    return buyTrades.reduce((total, trade) => total + parseFloat(trade.tokenQuantity!), 0);
  }

  async startAllActiveBots(): Promise<void> {
    const activeBots = await storage.getActiveBots();
    for (const bot of activeBots) {
      await this.startBot(bot.id);
    }
  }

  async stopAllBots(): Promise<void> {
    const botIds = Array.from(this.pollingIntervals.keys());
    for (const botId of botIds) {
      await this.stopBot(botId);
    }
  }
}

export const tradingBotService = new TradingBotService();
