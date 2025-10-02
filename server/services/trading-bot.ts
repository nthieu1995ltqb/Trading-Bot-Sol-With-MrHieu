import { storage } from "../storage";
import { dexScreenerService } from "./dexscreener";
import { TradingBot, TradingRule, DexScreenerTokenData } from "@shared/schema";

export class TradingBotService {
  private pollingIntervals = new Map<string, NodeJS.Timeout>();
  private botProcessingLocks = new Map<string, boolean>();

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

    // Determine polling interval based on timeframe
    const timeframe = bot.timeframe || '5s';
    const pollingMs = this.getPollingInterval(timeframe);

    // Start polling for this bot
    const interval = setInterval(async () => {
      await this.processBotCycle(bot);
    }, pollingMs);

    this.pollingIntervals.set(botId, interval);
    console.log(`Started trading bot ${botId} for pair ${bot.chainId}:${bot.pairId} with ${timeframe} timeframe (polling every ${pollingMs}ms)`);
    return true;
  }

  private getPollingInterval(timeframe: string): number {
    switch (timeframe) {
      case '5s': return 5000;
      case '1m': return 60000;
      case '5m': return 300000;
      default: return 5000;
    }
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
    
    // Always update isActive to false (idempotent)
    await storage.updateBot(botId, { isActive: false });
    console.log(`Stopped trading bot ${botId}`);
    return true;
  }

  async processBotCycle(bot: TradingBot): Promise<void> {
    // Check if bot is already being processed (prevent race condition)
    if (this.botProcessingLocks.get(bot.id)) {
      console.log(`Bot ${bot.id} cycle already in progress, skipping...`);
      return;
    }
    
    // Acquire lock
    this.botProcessingLocks.set(bot.id, true);
    
    try {
      // Refetch latest bot state from database to avoid stale data
      const latestBot = await storage.getBot(bot.id);
      if (!latestBot || !latestBot.isActive) {
        console.log(`Bot ${bot.id} is no longer active, stopping cycle`);
        this.stopBot(bot.id);
        return;
      }

      // Normalize legacy DCA status to ENTERED
      if (latestBot.status.startsWith("DCA_")) {
        console.log(`Bot ${latestBot.id} normalizing legacy status ${latestBot.status} to ENTERED`);
        await storage.updateBot(latestBot.id, { status: "ENTERED" });
        latestBot.status = "ENTERED";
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
          await this.checkDcaConditions(latestBot, tokenData);
          await this.checkExitConditions(latestBot, tokenData);
          break;
      }
      
      // Update lastCheckedPrice once per cycle for next cycle's comparison
      // This ensures consistent 5-second (or timeframe) price tracking
      const postCheckBot = await storage.getBot(latestBot.id);
      if (postCheckBot && postCheckBot.isActive) {
        await storage.updateBot(latestBot.id, { lastCheckedPrice: currentPrice.toString() });
      }
    } catch (error) {
      console.error(`Error processing bot cycle for ${bot.id}:`, error);
    } finally {
      // Always release lock
      this.botProcessingLocks.delete(bot.id);
    }
  }

  private async checkEntryConditions(bot: TradingBot, tokenData: DexScreenerTokenData): Promise<void> {
    const currentPrice = parseFloat(tokenData.priceUsd);
    const lastPrice = bot.lastCheckedPrice ? parseFloat(bot.lastCheckedPrice) : null;
    const minDropPercent = bot.minPriceDropPercent ? parseFloat(bot.minPriceDropPercent) : 0;
    
    // Validate minDropPercent parameter
    if (!Number.isFinite(minDropPercent)) {
      console.log(`Bot ${bot.id} minPriceDropPercent is invalid, skipping entry check`);
      return;
    }
    
    // If this is first check (no lastPrice), skip entry check this cycle
    if (lastPrice === null) {
      console.log(`Bot ${bot.id} first check - storing price $${currentPrice}, will check entry next cycle`);
      return;
    }
    
    // Calculate price drop percentage (based on price from previous cycle)
    const priceDropPercent = ((lastPrice - currentPrice) / lastPrice) * 100;
    
    // CONDITION 1: Check if price dropped enough
    if (priceDropPercent < minDropPercent) {
      console.log(`Bot ${bot.id} Condition 1 FAIL - price change: ${priceDropPercent.toFixed(2)}% (required: ${minDropPercent}%)`);
      return;
    }
    
    console.log(`Bot ${bot.id} Condition 1 PASS - price dropped ${priceDropPercent.toFixed(2)}% (required: ${minDropPercent}%)`);
    
    // CONDITION 2: Check buy rules
    // Handle both legacy format (object) and new format (array)
    let buyRules: TradingRule[] = [];
    if (Array.isArray(bot.buyRules)) {
      buyRules = bot.buyRules as TradingRule[];
    } else if (bot.buyRules && typeof bot.buyRules === 'object') {
      // Legacy format - skip rules check for backward compatibility
      console.log(`Bot ${bot.id} using legacy buyRules format, skipping rules evaluation`);
      buyRules = [];
    }
    
    if (!this.evaluateRules(buyRules, tokenData)) {
      console.log(`Bot ${bot.id} Condition 2 FAIL - trading rules not satisfied`);
      return;
    }
    
    console.log(`Bot ${bot.id} Condition 2 PASS - all trading rules satisfied`);
    
    // Both conditions passed - execute buy
    await this.executeBuy(bot, tokenData, "BUY");
    await storage.updateBot(bot.id, { status: "ENTERED" });
    console.log(`Bot ${bot.id} entered position at $${tokenData.priceUsd}`);
  }

  private async checkDcaConditions(bot: TradingBot, tokenData: DexScreenerTokenData): Promise<void> {
    const currentDcaCount = await this.getCurrentDcaCount(bot.id, bot.currentCycle ?? 1);
    const maxDca = bot.maxDcaCount || 3;
    
    if (currentDcaCount >= maxDca) {
      return; // Max DCA reached
    }
    
    // Auto DCA only mode
    await this.checkAutoDcaConditions(bot, tokenData, currentDcaCount);
  }

  private async checkAutoDcaConditions(bot: TradingBot, tokenData: DexScreenerTokenData, currentDcaCount: number): Promise<void> {
    // Get auto DCA parameters with robust validation
    const baseDropPercent = parseFloat(bot.dcaBaseDropPercent || "0");
    const priceStepMultiplier = parseFloat(bot.dcaPriceStepMultiplier || "1");
    const moneyMultiplier = parseFloat(bot.dcaMoneyMultiplier || "1");
    
    // Validate all parameters are finite numbers
    if (!Number.isFinite(baseDropPercent) || !Number.isFinite(priceStepMultiplier) || !Number.isFinite(moneyMultiplier)) {
      console.log(`Bot ${bot.id} auto DCA parameters are not valid numbers, skipping`);
      return;
    }
    
    if (baseDropPercent === 0 || priceStepMultiplier === 0 || moneyMultiplier === 0) {
      console.log(`Bot ${bot.id} auto DCA parameters cannot be zero, skipping`);
      return;
    }
    
    const currentPrice = parseFloat(tokenData.priceUsd);
    const lastObservedPrice = bot.lastCheckedPrice ? parseFloat(bot.lastCheckedPrice) : null;
    
    // Get current average price (recalculated after each DCA)
    const avgPrice = await this.calculateAveragePrice(bot.id, bot.currentCycle ?? 1);
    
    if (avgPrice === 0) {
      console.log(`Bot ${bot.id} no average price found for DCA calculation`);
      return;
    }
    
    // Calculate CUMULATIVE required drop for this DCA level
    let cumulativeMultiplier = 0;
    for (let i = 0; i <= currentDcaCount; i++) {
      cumulativeMultiplier += Math.pow(priceStepMultiplier, i);
    }
    const requiredDropPercent = baseDropPercent * cumulativeMultiplier;
    
    // Calculate threshold price from current average price
    const threshold = avgPrice * (1 - requiredDropPercent / 100);
    
    // Edge-triggered DCA: only trigger on first downward cross
    // lastObservedPrice >= threshold && currentPrice < threshold
    if (lastObservedPrice !== null && lastObservedPrice >= threshold && currentPrice < threshold) {
      // Calculate order amount for this DCA level
      const baseAmount = parseFloat(bot.dcaAmount);
      let orderAmount = baseAmount;
      for (let i = 0; i < currentDcaCount; i++) {
        orderAmount = orderAmount * moneyMultiplier;
      }
      
      console.log(`Bot ${bot.id} auto DCA ${currentDcaCount + 1} triggered: price crossed below $${threshold.toFixed(8)} (avg: $${avgPrice.toFixed(8)}, drop: ${requiredDropPercent.toFixed(2)}%), order: $${orderAmount.toFixed(2)}`);
      
      // Execute DCA with calculated amount
      await this.executeBuy(bot, tokenData, "DCA", orderAmount.toString());
    }
  }

  private async checkExitConditions(bot: TradingBot, tokenData: DexScreenerTokenData): Promise<void> {
    const currentPrice = parseFloat(tokenData.priceUsd);
    const avgPrice = await this.calculateAveragePrice(bot.id, bot.currentCycle ?? 1);
    
    if (avgPrice === 0) return;
    
    // Validate TP/SL parameters
    const takeProfitPercent = parseFloat(bot.takeProfitPercent);
    const stopLossPercent = parseFloat(bot.stopLossPercent);
    
    if (!Number.isFinite(takeProfitPercent) || !Number.isFinite(stopLossPercent)) {
      console.log(`Bot ${bot.id} TP/SL parameters are invalid, skipping exit checks`);
      return;
    }
    
    const profitPercent = ((currentPrice - avgPrice) / avgPrice) * 100;
    
    // Check take profit
    if (profitPercent >= takeProfitPercent) {
      await this.executeSell(bot, tokenData, "SELL");
      await this.handleBotExitOrRestart(bot, tokenData, profitPercent, "take profit");
      return;
    }
    
    // Check stop loss
    if (profitPercent <= -stopLossPercent) {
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
    // Lưu vào lịch sử với lý do: hoàn tất chu kỳ
    try {
      const tokenData = await dexScreenerService.getTokenPair(bot.chainId, bot.pairId);
      if (tokenData) {
        const avgPrice = await this.calculateAveragePrice(bot.id, bot.currentCycle ?? 1);
        const currentPrice = parseFloat(tokenData.priceUsd);
        const profitPercent = avgPrice > 0 ? ((currentPrice - avgPrice) / avgPrice) * 100 : 0;
        
        await this.saveBotCompletion(bot, tokenData, profitPercent, 'cycle_completed');
      }
    } catch (error) {
      console.error(`Error saving completion history for bot ${bot.id}:`, error);
    }
    
    await storage.updateBot(bot.id, { 
      status: "CLOSED", 
      isActive: false, 
      isCompleted: true 
    });
    console.log(`Bot ${bot.id} completed: ${reason}`);
    this.stopBot(bot.id);
  }
  
  async stopBotManually(botId: string): Promise<boolean> {
    const bot = await storage.getBot(botId);
    if (!bot) {
      return false;
    }

    // Lưu vào lịch sử với lý do: dừng thủ công
    try {
      const tokenData = await dexScreenerService.getTokenPair(bot.chainId, bot.pairId);
      if (tokenData) {
        const avgPrice = await this.calculateAveragePrice(bot.id, bot.currentCycle ?? 1);
        const currentPrice = parseFloat(tokenData.priceUsd);
        const profitPercent = avgPrice > 0 ? ((currentPrice - avgPrice) / avgPrice) * 100 : 0;
        
        await this.saveBotCompletion(bot, tokenData, profitPercent, 'manual_stop');
      }
    } catch (error) {
      console.error(`Error saving completion history for manually stopped bot ${botId}:`, error);
    }

    // Cập nhật trạng thái bot
    await storage.updateBot(botId, { 
      status: "CLOSED", 
      isActive: false, 
      isCompleted: true 
    });
    
    // Dừng polling
    const interval = this.pollingIntervals.get(botId);
    if (interval) {
      clearInterval(interval);
      this.pollingIntervals.delete(botId);
    }
    
    console.log(`Bot ${botId} stopped manually by user`);
    return true;
  }

  private async restartBotForNextCycle(bot: TradingBot, currentCycle: number): Promise<void> {
    const nextCycle = currentCycle + 1;
    
    // Reset bot to WAITING_FOR_ENTRY state for next cycle
    // Reset lastCheckedPrice to null so entry condition 1 can work correctly
    await storage.updateBot(bot.id, {
      status: "WAITING_FOR_ENTRY",
      currentCycle: nextCycle,
      lastCheckedPrice: null,
      isActive: true,
      isCompleted: false
    });
    
    console.log(`Bot ${bot.id} restarted for cycle ${nextCycle}/${bot.maxRestartCycles}`);
  }

  private async saveBotCompletion(
    bot: TradingBot, 
    tokenData: DexScreenerTokenData, 
    profitLossPercent: number,
    completionReason: 'cycle_completed' | 'manual_stop' = 'cycle_completed'
  ): Promise<void> {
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
      
      // Get start time from EARLIEST trade in current cycle (trades are sorted newest-first)
      let cycleStartTime: Date | null = null;
      if (buyTrades.length > 0) {
        const timestamps = buyTrades
          .map(t => t.timestamp)
          .filter((ts): ts is Date => ts !== null && ts !== undefined);
        
        if (timestamps.length > 0) {
          cycleStartTime = new Date(Math.min(...timestamps.map(t => t.getTime())));
        }
      }
      
      // Fallback to bot creation time if no trades exist
      if (!cycleStartTime && bot.createdAt) {
        cycleStartTime = bot.createdAt;
      }
      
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
        cyclesCompleted: currentCycle,
        completionReason,
        startedAt: cycleStartTime,
      });
      
      console.log(`Saved completion history for bot ${bot.id}: ${profitLossPercent > 0 ? 'Profit' : 'Loss'} ${Math.abs(profitLossPercent).toFixed(2)}% (${completionReason})`);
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
    let leftValue = this.getMetricValue(rule.metric, tokenData);
    
    // If sumWithMetric is provided, add the values
    if (rule.sumWithMetric) {
      const sumValue = this.getMetricValue(rule.sumWithMetric, tokenData);
      leftValue += sumValue;
    }
    
    // Determine the comparison value (either a static value or another metric)
    const rightValue = rule.compareToMetric 
      ? this.getMetricValue(rule.compareToMetric, tokenData)
      : (rule.value ?? 0);
    
    switch (rule.operator) {
      case ">":
        return leftValue > rightValue;
      case "<":
        return leftValue < rightValue;
      case ">=":
        return leftValue >= rightValue;
      case "<=":
        return leftValue <= rightValue;
      case "=":
        return leftValue === rightValue;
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
    const avgPrice = await this.calculateAveragePrice(bot.id, bot.currentCycle ?? 1);
    
    // PRICE ANOMALY DETECTION: Log warning for abnormal price deviations
    // Note: We still allow the sell to proceed for legitimate stop-loss execution
    if (avgPrice > 0) {
      const priceDeviationPercent = ((price - avgPrice) / avgPrice) * 100;
      const stopLossPercent = parseFloat(bot.stopLossPercent);
      const expectedMaxDeviation = -(stopLossPercent + 5); // Expected deviation threshold
      
      if (priceDeviationPercent < expectedMaxDeviation) {
        console.warn(`⚠️  PRICE ANOMALY DETECTED for Bot ${bot.id}:`);
        console.warn(`   Current price: $${price.toFixed(8)} | Average price: $${avgPrice.toFixed(8)}`);
        console.warn(`   Deviation: ${priceDeviationPercent.toFixed(2)}% | Expected max: ${expectedMaxDeviation.toFixed(2)}%`);
        console.warn(`   Possible causes: Extreme market crash, corrupted price feed, or API glitch`);
        console.warn(`   SELL PROCEEDING - Monitor this transaction carefully`);
      }
    }
    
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

  private async getCurrentDcaCount(botId: string, currentCycle: number): Promise<number> {
    const trades = await storage.getTradeHistory(botId);
    const dcaTrades = trades.filter(t => 
      t.cycleNumber === currentCycle && t.eventType === "DCA"
    );
    return dcaTrades.length;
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
