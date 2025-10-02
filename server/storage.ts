import { type User, type InsertUser, type TradingBot, type InsertBot, type TradeEvent, type InsertTrade, type DemoWallet, type InsertDemoWallet, type DemoWalletBalance, type InsertDemoWalletBalance, type BotCompletionHistory, type InsertBotCompletion, users, tradingBots, tradeHistory, demoWallets, demoWalletBalances, botCompletionHistory } from "@shared/schema";
import { randomUUID } from "crypto";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { eq, and } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  createBot(bot: InsertBot & { userId: string }): Promise<TradingBot>;
  getBotsByUser(userId: string): Promise<TradingBot[]>;
  getBot(id: string): Promise<TradingBot | undefined>;
  updateBot(id: string, updates: Partial<TradingBot>): Promise<TradingBot | undefined>;
  deleteBot(id: string): Promise<boolean>;
  getActiveBots(): Promise<TradingBot[]>;
  completeBot(id: string): Promise<TradingBot | undefined>;
  getCompletedBots(userId: string): Promise<TradingBot[]>;
  
  createTradeEvent(trade: InsertTrade): Promise<TradeEvent>;
  getTradeHistory(botId: string): Promise<TradeEvent[]>;
  
  getDemoWallet(userId: string): Promise<DemoWallet | undefined>;
  createDemoWallet(wallet: InsertDemoWallet & { userId: string }): Promise<DemoWallet>;
  updateDemoWallet(userId: string, updates: Partial<DemoWallet>): Promise<DemoWallet | undefined>;
  
  getDemoWalletBalances(userId: string): Promise<DemoWalletBalance[]>;
  getDemoWalletBalance(userId: string, tokenAddress: string): Promise<DemoWalletBalance | undefined>;
  createOrUpdateDemoWalletBalance(balance: InsertDemoWalletBalance): Promise<DemoWalletBalance>;
  
  createBotCompletion(completion: InsertBotCompletion): Promise<BotCompletionHistory>;
  getBotCompletionHistory(userId: string): Promise<BotCompletionHistory[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private bots: Map<string, TradingBot>;
  private trades: Map<string, TradeEvent>;
  private demoWallets: Map<string, DemoWallet>;
  private demoWalletBalances: Map<string, DemoWalletBalance>;
  private botCompletions: Map<string, BotCompletionHistory>;

  constructor() {
    this.users = new Map();
    this.bots = new Map();
    this.trades = new Map();
    this.demoWallets = new Map();
    this.demoWalletBalances = new Map();
    this.botCompletions = new Map();
    
    // Create default demo user
    this.createDefaultDemoUser();
  }

  private async createDefaultDemoUser() {
    const demoUser: User = {
      id: "demo-user-1",
      username: "demo",
      password: "demo123",
    };
    this.users.set(demoUser.id, demoUser);
    
    // Create demo wallet
    const demoWallet: DemoWallet = {
      id: randomUUID(),
      userId: demoUser.id,
      usdtBalance: "10000",
      solBalance: "100",
      usdcBalance: "5000",
      btcBalance: "0.1",
    };
    this.demoWallets.set(demoUser.id, demoWallet);
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async createBot(botData: InsertBot & { userId: string }): Promise<TradingBot> {
    const id = randomUUID();
    const now = new Date();
    const bot: TradingBot = {
      ...botData,
      id,
      status: botData.status || "WAITING_FOR_ENTRY",
      tokenSymbol: botData.tokenSymbol ?? null,
      tokenName: botData.tokenName ?? null,
      isDemo: botData.isDemo ?? null,
      maxDcaCount: botData.maxDcaCount ?? null,
      timeframe: botData.timeframe || "5s",
      dcaMode: botData.dcaMode || "auto",
      dcaBaseDropPercent: botData.dcaBaseDropPercent ?? null,
      dcaPriceStepMultiplier: botData.dcaPriceStepMultiplier ?? null,
      dcaMoneyMultiplier: botData.dcaMoneyMultiplier ?? null,
      isActive: botData.isActive ?? true,
      isCompleted: botData.isCompleted ?? false,
      autoRestart: botData.autoRestart ?? null,
      maxRestartCycles: botData.maxRestartCycles ?? null,
      currentCycle: botData.currentCycle ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.bots.set(id, bot);
    return bot;
  }

  async getBotsByUser(userId: string): Promise<TradingBot[]> {
    return Array.from(this.bots.values()).filter(bot => bot.userId === userId);
  }

  async getBot(id: string): Promise<TradingBot | undefined> {
    return this.bots.get(id);
  }

  async updateBot(id: string, updates: Partial<TradingBot>): Promise<TradingBot | undefined> {
    const bot = this.bots.get(id);
    if (!bot) return undefined;
    
    const updatedBot = { ...bot, ...updates, updatedAt: new Date() };
    this.bots.set(id, updatedBot);
    return updatedBot;
  }

  async deleteBot(id: string): Promise<boolean> {
    return this.bots.delete(id);
  }

  async getActiveBots(): Promise<TradingBot[]> {
    return Array.from(this.bots.values()).filter(bot => bot.isActive);
  }

  async completeBot(id: string): Promise<TradingBot | undefined> {
    const bot = this.bots.get(id);
    if (!bot) return undefined;
    
    const completedBot = { 
      ...bot, 
      isActive: false, 
      isCompleted: true, 
      updatedAt: new Date() 
    };
    this.bots.set(id, completedBot);
    return completedBot;
  }

  async getCompletedBots(userId: string): Promise<TradingBot[]> {
    return Array.from(this.bots.values())
      .filter(bot => bot.userId === userId && bot.isCompleted);
  }

  async createTradeEvent(trade: InsertTrade): Promise<TradeEvent> {
    const id = randomUUID();
    if (!trade.botId) {
      throw new Error("botId is required for trade event");
    }
    const tradeEvent: TradeEvent = {
      ...trade,
      id,
      botId: trade.botId,
      cycleNumber: trade.cycleNumber ?? 1,
      priceUsd: trade.priceUsd ?? null,
      tokenQuantity: trade.tokenQuantity ?? null,
      usdtSpent: trade.usdtSpent ?? null,
      txHash: trade.txHash ?? null,
      note: trade.note ?? null,
      timestamp: new Date(),
    };
    this.trades.set(id, tradeEvent);
    return tradeEvent;
  }

  async getTradeHistory(botId: string): Promise<TradeEvent[]> {
    return Array.from(this.trades.values())
      .filter(trade => trade.botId === botId)
      .sort((a, b) => (b.timestamp?.getTime() || 0) - (a.timestamp?.getTime() || 0));
  }

  async getDemoWallet(userId: string): Promise<DemoWallet | undefined> {
    return this.demoWallets.get(userId);
  }

  async createDemoWallet(walletData: InsertDemoWallet & { userId: string }): Promise<DemoWallet> {
    const id = randomUUID();
    const wallet: DemoWallet = { 
      ...walletData, 
      id,
      usdtBalance: walletData.usdtBalance || null,
      solBalance: walletData.solBalance || null,
      usdcBalance: walletData.usdcBalance || null,
      btcBalance: walletData.btcBalance || null,
    };
    this.demoWallets.set(walletData.userId, wallet);
    return wallet;
  }

  async updateDemoWallet(userId: string, updates: Partial<DemoWallet>): Promise<DemoWallet | undefined> {
    const wallet = this.demoWallets.get(userId);
    if (!wallet) return undefined;
    
    const updatedWallet = { ...wallet, ...updates };
    this.demoWallets.set(userId, updatedWallet);
    return updatedWallet;
  }

  async getDemoWalletBalances(userId: string): Promise<DemoWalletBalance[]> {
    return Array.from(this.demoWalletBalances.values()).filter(
      balance => balance.userId === userId
    );
  }

  async getDemoWalletBalance(userId: string, tokenAddress: string): Promise<DemoWalletBalance | undefined> {
    return Array.from(this.demoWalletBalances.values()).find(
      balance => balance.userId === userId && balance.tokenAddress === tokenAddress
    );
  }

  async createOrUpdateDemoWalletBalance(balanceData: InsertDemoWalletBalance): Promise<DemoWalletBalance> {
    const existing = await this.getDemoWalletBalance(balanceData.userId, balanceData.tokenAddress);
    
    if (existing) {
      const updated: DemoWalletBalance = { 
        ...existing, 
        balance: balanceData.balance ?? "0"
      };
      this.demoWalletBalances.set(existing.id, updated);
      return updated;
    }
    
    const id = randomUUID();
    const newBalance: DemoWalletBalance = {
      id,
      userId: balanceData.userId,
      tokenAddress: balanceData.tokenAddress,
      tokenSymbol: balanceData.tokenSymbol,
      tokenName: balanceData.tokenName ?? null,
      balance: balanceData.balance ?? "0",
      createdAt: new Date(),
    };
    this.demoWalletBalances.set(id, newBalance);
    return newBalance;
  }

  async createBotCompletion(completionData: InsertBotCompletion): Promise<BotCompletionHistory> {
    const id = randomUUID();
    const completion: BotCompletionHistory = {
      ...completionData,
      id,
      tokenName: completionData.tokenName ?? null,
      cyclesCompleted: completionData.cyclesCompleted ?? null,
      startedAt: completionData.startedAt ?? null,
      completedAt: new Date(),
    };
    this.botCompletions.set(id, completion);
    return completion;
  }

  async getBotCompletionHistory(userId: string): Promise<BotCompletionHistory[]> {
    return Array.from(this.botCompletions.values())
      .filter(completion => completion.userId === userId)
      .sort((a, b) => (b.completedAt?.getTime() || 0) - (a.completedAt?.getTime() || 0));
  }
}

// PostgreSQL Database Storage Implementation
export class DbStorage implements IStorage {
  private db;
  private initPromise: Promise<void>;

  constructor() {
    const sql = neon(process.env.DATABASE_URL!);
    this.db = drizzle(sql);
    this.initPromise = this.initializeDefaultUser();
  }

  private async initializeDefaultUser(): Promise<void> {
    // Only create demo user in development environment
    if (process.env.NODE_ENV === 'production') {
      return;
    }
    
    try {
      const existing = await this.getUserByUsername("demo");
      if (!existing) {
        const demoUser = await this.createUser({
          username: "demo",
          password: "demo123",
        });
        
        // Create demo wallet for demo user
        await this.createDemoWallet({
          userId: demoUser.id,
          usdtBalance: "10000",
          solBalance: "100",
          usdcBalance: "5000",
          btcBalance: "0.1",
        });
        console.log("Created default demo user and wallet (development only)");
      }
    } catch (error) {
      console.error("Error initializing default user:", error);
    }
  }

  async ensureInitialized(): Promise<void> {
    await this.initPromise;
  }

  async getUser(id: string): Promise<User | undefined> {
    const result = await this.db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await this.db.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await this.db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async createBot(botData: InsertBot & { userId: string }): Promise<TradingBot> {
    const result = await this.db.insert(tradingBots).values({
      ...botData,
      isActive: botData.isActive ?? true,
    }).returning();
    return result[0];
  }

  async getBotsByUser(userId: string): Promise<TradingBot[]> {
    return await this.db.select().from(tradingBots).where(eq(tradingBots.userId, userId));
  }

  async getBot(id: string): Promise<TradingBot | undefined> {
    const result = await this.db.select().from(tradingBots).where(eq(tradingBots.id, id));
    return result[0];
  }

  async updateBot(id: string, updates: Partial<TradingBot>): Promise<TradingBot | undefined> {
    const result = await this.db
      .update(tradingBots)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(tradingBots.id, id))
      .returning();
    return result[0];
  }

  async deleteBot(id: string): Promise<boolean> {
    const result = await this.db.delete(tradingBots).where(eq(tradingBots.id, id)).returning();
    return result.length > 0;
  }

  async getActiveBots(): Promise<TradingBot[]> {
    return await this.db.select().from(tradingBots).where(eq(tradingBots.isActive, true));
  }

  async completeBot(id: string): Promise<TradingBot | undefined> {
    const result = await this.db
      .update(tradingBots)
      .set({ 
        isActive: false, 
        isCompleted: true, 
        updatedAt: new Date() 
      })
      .where(eq(tradingBots.id, id))
      .returning();
    return result[0];
  }

  async getCompletedBots(userId: string): Promise<TradingBot[]> {
    return await this.db
      .select()
      .from(tradingBots)
      .where(and(eq(tradingBots.userId, userId), eq(tradingBots.isCompleted, true)));
  }

  async createTradeEvent(trade: InsertTrade): Promise<TradeEvent> {
    const result = await this.db.insert(tradeHistory).values(trade).returning();
    return result[0];
  }

  async getTradeHistory(botId: string): Promise<TradeEvent[]> {
    const { desc } = await import('drizzle-orm');
    return await this.db
      .select()
      .from(tradeHistory)
      .where(eq(tradeHistory.botId, botId))
      .orderBy(desc(tradeHistory.timestamp));
  }

  async getDemoWallet(userId: string): Promise<DemoWallet | undefined> {
    const result = await this.db.select().from(demoWallets).where(eq(demoWallets.userId, userId));
    return result[0];
  }

  async createDemoWallet(walletData: InsertDemoWallet & { userId: string }): Promise<DemoWallet> {
    const result = await this.db.insert(demoWallets).values(walletData).returning();
    return result[0];
  }

  async updateDemoWallet(userId: string, updates: Partial<DemoWallet>): Promise<DemoWallet | undefined> {
    const result = await this.db
      .update(demoWallets)
      .set(updates)
      .where(eq(demoWallets.userId, userId))
      .returning();
    return result[0];
  }

  async getDemoWalletBalances(userId: string): Promise<DemoWalletBalance[]> {
    return await this.db
      .select()
      .from(demoWalletBalances)
      .where(eq(demoWalletBalances.userId, userId));
  }

  async getDemoWalletBalance(userId: string, tokenAddress: string): Promise<DemoWalletBalance | undefined> {
    const result = await this.db
      .select()
      .from(demoWalletBalances)
      .where(and(
        eq(demoWalletBalances.userId, userId),
        eq(demoWalletBalances.tokenAddress, tokenAddress)
      ));
    return result[0];
  }

  async createOrUpdateDemoWalletBalance(balanceData: InsertDemoWalletBalance): Promise<DemoWalletBalance> {
    const { sql: rawSql } = await import('drizzle-orm');
    const result = await this.db
      .insert(demoWalletBalances)
      .values(balanceData)
      .onConflictDoUpdate({
        target: [demoWalletBalances.userId, demoWalletBalances.tokenAddress],
        set: {
          balance: rawSql`excluded.balance`,
          tokenSymbol: rawSql`excluded.token_symbol`,
          tokenName: rawSql`excluded.token_name`,
        },
      })
      .returning();
    return result[0];
  }

  async createBotCompletion(completionData: InsertBotCompletion): Promise<BotCompletionHistory> {
    const result = await this.db
      .insert(botCompletionHistory)
      .values(completionData)
      .returning();
    return result[0];
  }

  async getBotCompletionHistory(userId: string): Promise<BotCompletionHistory[]> {
    const { desc } = await import('drizzle-orm');
    return await this.db
      .select()
      .from(botCompletionHistory)
      .where(eq(botCompletionHistory.userId, userId))
      .orderBy(desc(botCompletionHistory.completedAt));
  }
}

// Use DbStorage instead of MemStorage for production
export const storage = process.env.NODE_ENV === 'production' || process.env.DATABASE_URL 
  ? new DbStorage()
  : new MemStorage();
