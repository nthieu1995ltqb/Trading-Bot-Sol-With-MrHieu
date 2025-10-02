import { sql } from "drizzle-orm";
import { pgTable, text, varchar, decimal, integer, boolean, timestamp, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const tradingBots = pgTable("trading_bots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  chainId: text("chain_id").notNull(),
  pairId: text("pair_id").notNull(),
  tokenSymbol: text("token_symbol"),
  tokenName: text("token_name"),
  isDemo: boolean("is_demo").default(true),
  status: text("status").notNull().default("WAITING_FOR_ENTRY"), // WAITING_FOR_ENTRY, ENTERED, CLOSED
  initialInvestment: decimal("initial_investment", { precision: 18, scale: 8 }).notNull(),
  dcaAmount: decimal("dca_amount", { precision: 18, scale: 8 }).notNull(),
  maxDcaCount: integer("max_dca_count").default(3),
  takeProfitPercent: decimal("take_profit_percent", { precision: 5, scale: 2 }).notNull(),
  stopLossPercent: decimal("stop_loss_percent", { precision: 5, scale: 2 }).notNull(),
  timeframe: text("timeframe").notNull().default("5s"),
  buyRules: jsonb("buy_rules").notNull(),
  dcaRules: jsonb("dca_rules").notNull(),
  dcaMode: text("dca_mode").notNull().default("auto"),
  dcaBaseDropPercent: decimal("dca_base_drop_percent", { precision: 5, scale: 2 }),
  dcaPriceStepMultiplier: decimal("dca_price_step_multiplier", { precision: 6, scale: 4 }),
  dcaMoneyMultiplier: decimal("dca_money_multiplier", { precision: 6, scale: 4 }),
  minPriceDropPercent: decimal("min_price_drop_percent", { precision: 5, scale: 2 }),
  lastCheckedPrice: decimal("last_checked_price", { precision: 18, scale: 8 }),
  isActive: boolean("is_active").default(true),
  isCompleted: boolean("is_completed").default(false),
  autoRestart: boolean("auto_restart").default(false),
  maxRestartCycles: integer("max_restart_cycles").default(1),
  currentCycle: integer("current_cycle").default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  userIdIdx: index("trading_bots_user_id_idx").on(table.userId),
  isActiveIdx: index("trading_bots_is_active_idx").on(table.isActive),
  isCompletedIdx: index("trading_bots_is_completed_idx").on(table.isCompleted),
}));

export const tradeHistory = pgTable("trade_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  botId: varchar("bot_id").notNull().references(() => tradingBots.id, { onDelete: 'cascade' }),
  cycleNumber: integer("cycle_number").notNull().default(1),
  eventType: text("event_type").notNull(), // BUY, DCA, SELL, COMPLETE
  priceUsd: decimal("price_usd", { precision: 18, scale: 8 }),
  tokenQuantity: decimal("token_quantity", { precision: 18, scale: 8 }),
  usdtSpent: decimal("usdt_spent", { precision: 18, scale: 8 }),
  txHash: text("tx_hash"),
  note: text("note"), // For COMPLETE event: reason for completion
  timestamp: timestamp("timestamp").defaultNow(),
}, (table) => ({
  botIdIdx: index("trade_history_bot_id_idx").on(table.botId),
  timestampIdx: index("trade_history_timestamp_idx").on(table.timestamp),
  cycleIdx: index("trade_history_cycle_idx").on(table.botId, table.cycleNumber),
}));

export const demoWallets = pgTable("demo_wallets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  usdtBalance: decimal("usdt_balance", { precision: 18, scale: 8 }).default("10000"),
  solBalance: decimal("sol_balance", { precision: 18, scale: 8 }).default("100"),
  usdcBalance: decimal("usdc_balance", { precision: 18, scale: 8 }).default("5000"),
  btcBalance: decimal("btc_balance", { precision: 18, scale: 8 }).default("0.1"),
});

export const demoWalletBalances = pgTable("demo_wallet_balances", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenAddress: text("token_address").notNull(),
  tokenSymbol: text("token_symbol").notNull(),
  tokenName: text("token_name"),
  balance: decimal("balance", { precision: 18, scale: 8 }).notNull().default("0"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userIdIdx: index("demo_wallet_balances_user_id_idx").on(table.userId),
  uniqueUserToken: uniqueIndex("demo_wallet_balances_user_token_unique").on(table.userId, table.tokenAddress),
}));

export const botCompletionHistory = pgTable("bot_completion_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  botId: varchar("bot_id").notNull().references(() => tradingBots.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  botName: text("bot_name").notNull(),
  tokenSymbol: text("token_symbol").notNull(),
  tokenName: text("token_name"),
  profitLossPercent: decimal("profit_loss_percent", { precision: 10, scale: 2 }).notNull(),
  totalInvested: decimal("total_invested", { precision: 18, scale: 8 }).notNull(),
  finalValue: decimal("final_value", { precision: 18, scale: 8 }).notNull(),
  cyclesCompleted: integer("cycles_completed").default(0),
  completionReason: text("completion_reason").notNull().default("cycle_completed"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at").defaultNow(),
}, (table) => ({
  userIdIdx: index("bot_completion_history_user_id_idx").on(table.userId),
  completedAtIdx: index("bot_completion_history_completed_at_idx").on(table.completedAt),
}));

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertBotSchema = createInsertSchema(tradingBots).omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  maxRestartCycles: z.number().int().min(1).optional(),
  currentCycle: z.number().int().min(1).optional(),
  timeframe: z.enum(["5s", "1m", "5m"]).default("5s"),
  dcaMode: z.literal("auto").default("auto"),
  dcaBaseDropPercent: z.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0.5 && num <= 90;
  }, { message: "DCA base drop must be between 0.5 and 90" }),
  dcaPriceStepMultiplier: z.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0.1 && num <= 2;
  }, { message: "Price step multiplier must be between 0.1 and 2" }),
  dcaMoneyMultiplier: z.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 1 && num <= 10;
  }, { message: "Money multiplier must be between 1 and 10" }),
  minPriceDropPercent: z.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0.1 && num <= 50;
  }, { message: "Min price drop must be between 0.1 and 50" }),
});

export const updateBotSchema = insertBotSchema.partial().strict();

export const insertTradeSchema = createInsertSchema(tradeHistory).omit({
  id: true,
  timestamp: true,
});

export const insertDemoWalletSchema = createInsertSchema(demoWallets).omit({
  id: true,
  userId: true,
});

export const insertDemoWalletBalanceSchema = createInsertSchema(demoWalletBalances).omit({
  id: true,
  createdAt: true,
});

export const insertBotCompletionSchema = createInsertSchema(botCompletionHistory).omit({
  id: true,
  completedAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type TradingBot = typeof tradingBots.$inferSelect;
export type InsertBot = z.infer<typeof insertBotSchema>;
export type UpdateBot = z.infer<typeof updateBotSchema>;
export type TradeEvent = typeof tradeHistory.$inferSelect;
export type InsertTrade = z.infer<typeof insertTradeSchema>;
export type DemoWallet = typeof demoWallets.$inferSelect;
export type InsertDemoWallet = z.infer<typeof insertDemoWalletSchema>;
export type DemoWalletBalance = typeof demoWalletBalances.$inferSelect;
export type InsertDemoWalletBalance = z.infer<typeof insertDemoWalletBalanceSchema>;
export type BotCompletionHistory = typeof botCompletionHistory.$inferSelect;
export type InsertBotCompletion = z.infer<typeof insertBotCompletionSchema>;

// Trading rule types
export const TradingRuleSchema = z.object({
  metric: z.enum([
    "txns_m5_buys", "txns_m5_sells", "txns_h1_buys", "txns_h1_sells",
    "txns_h6_buys", "txns_h6_sells", "txns_h24_buys", "txns_h24_sells",
    "volume_m5", "volume_h1", "volume_h6", "volume_h24",
    "priceChange_m5", "priceChange_h1", "priceChange_h6", "priceChange_h24",
    "liquidity_usd", "marketCap", "priceUsd"
  ]),
  operator: z.enum([">", "<", ">=", "<=", "="]),
  value: z.number().optional(),
  compareToMetric: z.enum([
    "txns_m5_buys", "txns_m5_sells", "txns_h1_buys", "txns_h1_sells",
    "txns_h6_buys", "txns_h6_sells", "txns_h24_buys", "txns_h24_sells",
    "volume_m5", "volume_h1", "volume_h6", "volume_h24",
    "priceChange_m5", "priceChange_h1", "priceChange_h6", "priceChange_h24",
    "liquidity_usd", "marketCap", "priceUsd"
  ]).optional(),
  sumWithMetric: z.enum([
    "txns_m5_buys", "txns_m5_sells", "txns_h1_buys", "txns_h1_sells",
    "txns_h6_buys", "txns_h6_sells", "txns_h24_buys", "txns_h24_sells",
    "volume_m5", "volume_h1", "volume_h6", "volume_h24",
    "priceChange_m5", "priceChange_h1", "priceChange_h6", "priceChange_h24",
    "liquidity_usd", "marketCap", "priceUsd"
  ]).optional(),
  logicalOperator: z.enum(["AND", "OR"]).optional(),
}).refine((data) => {
  // Must have either value or compareToMetric (but not both)
  const hasValue = data.value !== undefined;
  const hasCompareToMetric = data.compareToMetric !== undefined;
  return hasValue !== hasCompareToMetric; // XOR: exactly one must be true
}, {
  message: "Rule must have either 'value' or 'compareToMetric', but not both"
});

export const TradingRulesSchema = z.array(TradingRuleSchema);

export type TradingRule = z.infer<typeof TradingRuleSchema>;
export type TradingRules = z.infer<typeof TradingRulesSchema>;

// Candle/OHLC data types
export interface CandleData {
  time: number; // Unix timestamp
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

// DexScreener API types
export interface DexScreenerTokenData {
  chainId: string;
  dexId: string;
  url: string;
  pairAddress: string;
  baseToken: {
    address: string;
    name: string;
    symbol: string;
  };
  quoteToken: {
    address: string;
    name: string;
    symbol: string;
  };
  priceNative: string;
  priceUsd: string;
  txns: {
    m5: { buys: number; sells: number };
    h1: { buys: number; sells: number };
    h6: { buys: number; sells: number };
    h24: { buys: number; sells: number };
  };
  volume: {
    h24: number;
    h6: number;
    h1: number;
    m5: number;
  };
  priceChange: {
    m5: number;
    h1: number;
    h6: number;
    h24: number;
  };
  liquidity: {
    usd: number;
    base: number;
    quote: number;
  };
  fdv: number;
  marketCap: number;
  pairCreatedAt: number;
  info?: {
    imageUrl?: string;
    websites?: Array<{ label: string; url: string }>;
    socials?: Array<{ type: string; url: string }>;
  };
}
