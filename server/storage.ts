import { type User, type InsertUser, type TradingBot, type InsertBot, type TradeEvent, type InsertTrade, type DemoWallet, type InsertDemoWallet } from "@shared/schema";
import { randomUUID } from "crypto";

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
  
  createTradeEvent(trade: InsertTrade): Promise<TradeEvent>;
  getTradeHistory(botId: string): Promise<TradeEvent[]>;
  
  getDemoWallet(userId: string): Promise<DemoWallet | undefined>;
  createDemoWallet(wallet: InsertDemoWallet & { userId: string }): Promise<DemoWallet>;
  updateDemoWallet(userId: string, updates: Partial<DemoWallet>): Promise<DemoWallet | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private bots: Map<string, TradingBot>;
  private trades: Map<string, TradeEvent>;
  private demoWallets: Map<string, DemoWallet>;

  constructor() {
    this.users = new Map();
    this.bots = new Map();
    this.trades = new Map();
    this.demoWallets = new Map();
    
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
      tokenSymbol: botData.tokenSymbol || null,
      tokenName: botData.tokenName || null,
      isDemo: botData.isDemo ?? null,
      maxDcaCount: botData.maxDcaCount ?? null,
      isActive: botData.isActive ?? true,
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

  async createTradeEvent(trade: InsertTrade): Promise<TradeEvent> {
    const id = randomUUID();
    const tradeEvent: TradeEvent = {
      ...trade,
      id,
      botId: trade.botId || null,
      txHash: trade.txHash || null,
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
}

export const storage = new MemStorage();
