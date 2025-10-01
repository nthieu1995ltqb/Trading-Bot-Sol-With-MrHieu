import type { Express } from "express";
import { createServer, type Server } from "http";
import WebSocket, { WebSocketServer } from "ws";
import { storage } from "./storage";
import { dexScreenerService } from "./services/dexscreener";
import { tradingBotService } from "./services/trading-bot";
import { jupiterService } from "./services/jupiter";
import { insertBotSchema, TradingRulesSchema, insertDemoWalletBalanceSchema, insertBotCompletionSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // Ensure database is initialized before handling requests
  if ('ensureInitialized' in storage) {
    await (storage as any).ensureInitialized();
  }

  // Helper function to get demo user ID
  const getDemoUserId = async (): Promise<string> => {
    const demoUser = await storage.getUserByUsername("demo");
    if (!demoUser) {
      throw new Error("Demo user not found");
    }
    return demoUser.id;
  };

  // WebSocket server for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  const clients = new Set<WebSocket>();
  
  wss.on('connection', (ws) => {
    clients.add(ws);
    console.log('Client connected to WebSocket');
    
    ws.on('close', () => {
      clients.delete(ws);
      console.log('Client disconnected from WebSocket');
    });
  });

  // Broadcast function
  const broadcast = (data: any) => {
    clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
      }
    });
  };

  // DexScreener API routes
  app.get('/api/token/:chainId/:pairId', async (req, res) => {
    try {
      const { chainId, pairId } = req.params;
      const tokenData = await dexScreenerService.getTokenPair(chainId, pairId);
      
      if (!tokenData) {
        return res.status(404).json({ error: 'Token pair not found' });
      }
      
      // Broadcast real-time data to connected clients
      broadcast({
        type: 'TOKEN_UPDATE',
        data: tokenData
      });
      
      res.json(tokenData);
    } catch (error) {
      console.error('Error fetching token data:', error);
      res.status(500).json({ error: 'Failed to fetch token data' });
    }
  });

  app.get('/api/search/:chainId/:query', async (req, res) => {
    try {
      const { chainId, query } = req.params;
      const results = await dexScreenerService.searchTokens(chainId, query);
      res.json(results);
    } catch (error) {
      console.error('Error searching tokens:', error);
      res.status(500).json({ error: 'Failed to search tokens' });
    }
  });

  // Jupiter API routes
  app.get('/api/jupiter/quote', async (req, res) => {
    try {
      const { inputMint, outputMint, amount, slippageBps, onlyDirectRoutes } = req.query;
      
      if (!inputMint || !outputMint || !amount) {
        return res.status(400).json({ 
          error: 'Missing required parameters: inputMint, outputMint, amount' 
        });
      }

      const quote = await jupiterService.getQuote({
        inputMint: inputMint as string,
        outputMint: outputMint as string,
        amount: parseInt(amount as string),
        slippageBps: slippageBps ? parseInt(slippageBps as string) : 50,
        onlyDirectRoutes: onlyDirectRoutes === 'true',
      });

      if (!quote) {
        return res.status(404).json({ error: 'Failed to get quote from Jupiter' });
      }

      res.json(quote);
    } catch (error) {
      console.error('Error getting Jupiter quote:', error);
      res.status(500).json({ error: 'Failed to get Jupiter quote' });
    }
  });

  app.post('/api/jupiter/swap', async (req, res) => {
    try {
      const { quoteResponse, userPublicKey, wrapAndUnwrapSol, dynamicComputeUnitLimit, prioritizationFeeLamports } = req.body;
      
      if (!quoteResponse || !userPublicKey) {
        return res.status(400).json({ 
          error: 'Missing required parameters: quoteResponse, userPublicKey' 
        });
      }

      const swapTx = await jupiterService.getSwapTransaction({
        quoteResponse,
        userPublicKey,
        wrapAndUnwrapSol,
        dynamicComputeUnitLimit,
        prioritizationFeeLamports,
      });

      if (!swapTx) {
        return res.status(404).json({ error: 'Failed to get swap transaction from Jupiter' });
      }

      res.json(swapTx);
    } catch (error) {
      console.error('Error getting Jupiter swap transaction:', error);
      res.status(500).json({ error: 'Failed to get swap transaction' });
    }
  });

  // Trading bot routes
  app.post('/api/bots', async (req, res) => {
    try {
      console.log('[DEBUG] POST /api/bots received payload:', JSON.stringify(req.body, null, 2));
      const botData = insertBotSchema.parse(req.body);
      console.log('[DEBUG] Parsed bot data:', JSON.stringify(botData, null, 2));
      
      // Validate trading rules
      TradingRulesSchema.parse(botData.buyRules);
      TradingRulesSchema.parse(botData.dcaRules);
      
      // Validate and coerce priceDropTriggerPercent
      if (botData.priceDropTriggerPercent !== undefined && botData.priceDropTriggerPercent !== null && botData.priceDropTriggerPercent !== "") {
        const dropPercent = parseFloat(botData.priceDropTriggerPercent as string);
        if (isNaN(dropPercent) || dropPercent <= 0 || dropPercent > 100) {
          return res.status(400).json({ 
            error: 'priceDropTriggerPercent must be a number between 0.1 and 100' 
          });
        }
        // Coerce to string with proper format
        botData.priceDropTriggerPercent = dropPercent.toString();
      } else {
        // Treat empty string or null as undefined
        botData.priceDropTriggerPercent = undefined;
      }
      
      // Validate autoRestart and maxRestartCycles
      if (botData.autoRestart && (!botData.maxRestartCycles || botData.maxRestartCycles < 1)) {
        return res.status(400).json({ 
          error: 'maxRestartCycles must be at least 1 when autoRestart is enabled' 
        });
      }
      
      // Set currentCycle to 1 for new bots
      botData.currentCycle = 1;
      
      // Use demo user for now
      const userId = await getDemoUserId();
      
      const bot = await storage.createBot({
        ...botData,
        userId
      });
      
      // Start the bot if it's active
      if (bot.isActive) {
        await tradingBotService.startBot(bot.id);
      }
      
      broadcast({
        type: 'BOT_CREATED',
        data: bot
      });
      
      res.json(bot);
    } catch (error) {
      console.error('Error creating bot:', error);
      res.status(400).json({ error: 'Failed to create bot' });
    }
  });

  app.get('/api/bots', async (req, res) => {
    try {
      const userId = await getDemoUserId(); // Use demo user
      const bots = await storage.getBotsByUser(userId);
      res.json(bots);
    } catch (error) {
      console.error('Error fetching bots:', error);
      res.status(500).json({ error: 'Failed to fetch bots' });
    }
  });

  app.get('/api/bots/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const bot = await storage.getBot(id);
      
      if (!bot) {
        return res.status(404).json({ error: 'Bot not found' });
      }
      
      res.json(bot);
    } catch (error) {
      console.error('Error fetching bot:', error);
      res.status(500).json({ error: 'Failed to fetch bot' });
    }
  });

  app.put('/api/bots/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      // Validate and coerce priceDropTriggerPercent if present in updates
      if ('priceDropTriggerPercent' in updates) {
        if (updates.priceDropTriggerPercent !== undefined && updates.priceDropTriggerPercent !== null && updates.priceDropTriggerPercent !== "") {
          const dropPercent = parseFloat(updates.priceDropTriggerPercent as string);
          if (isNaN(dropPercent) || dropPercent <= 0 || dropPercent > 100) {
            return res.status(400).json({ 
              error: 'priceDropTriggerPercent must be a number between 0.1 and 100' 
            });
          }
          updates.priceDropTriggerPercent = dropPercent.toString();
        } else {
          updates.priceDropTriggerPercent = undefined;
        }
      }
      
      const bot = await storage.updateBot(id, updates);
      
      if (!bot) {
        return res.status(404).json({ error: 'Bot not found' });
      }
      
      broadcast({
        type: 'BOT_UPDATED',
        data: bot
      });
      
      res.json(bot);
    } catch (error) {
      console.error('Error updating bot:', error);
      res.status(500).json({ error: 'Failed to update bot' });
    }
  });

  app.delete('/api/bots/:id', async (req, res) => {
    try {
      const { id } = req.params;
      
      // Stop the bot first
      await tradingBotService.stopBot(id);
      
      const deleted = await storage.deleteBot(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Bot not found' });
      }
      
      broadcast({
        type: 'BOT_DELETED',
        data: { id }
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting bot:', error);
      res.status(500).json({ error: 'Failed to delete bot' });
    }
  });

  app.post('/api/bots/:id/start', async (req, res) => {
    try {
      const { id } = req.params;
      
      // Update bot to active first
      await storage.updateBot(id, { isActive: true });
      
      const success = await tradingBotService.startBot(id);
      
      if (!success) {
        return res.status(400).json({ error: 'Failed to start bot' });
      }
      
      broadcast({
        type: 'BOT_UPDATED',
        data: await storage.getBot(id)
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error starting bot:', error);
      res.status(500).json({ error: 'Failed to start bot' });
    }
  });

  app.post('/api/bots/:id/stop', async (req, res) => {
    try {
      const { id } = req.params;
      
      const success = await tradingBotService.stopBot(id);
      
      if (!success) {
        return res.status(400).json({ error: 'Failed to stop bot' });
      }
      
      broadcast({
        type: 'BOT_UPDATED',
        data: await storage.getBot(id)
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error stopping bot:', error);
      res.status(500).json({ error: 'Failed to stop bot' });
    }
  });

  app.post('/api/bots/:id/complete', async (req, res) => {
    try {
      const { id } = req.params;
      
      // Stop bot first (stops polling)
      await tradingBotService.stopBot(id);
      
      // Mark bot as completed
      const completedBot = await storage.completeBot(id);
      
      if (!completedBot) {
        return res.status(404).json({ error: 'Bot not found' });
      }
      
      // Create COMPLETE event in trade history
      await storage.createTradeEvent({
        botId: id,
        cycleNumber: completedBot.currentCycle ?? 1,
        eventType: 'COMPLETE',
        note: 'Bot đã hoàn tất bởi người dùng'
      });
      
      broadcast({
        type: 'BOT_UPDATED',
        data: completedBot
      });
      
      res.json({ success: true, bot: completedBot });
    } catch (error) {
      console.error('Error completing bot:', error);
      res.status(500).json({ error: 'Failed to complete bot' });
    }
  });

  // Trade history routes
  app.get('/api/bots/:id/trades', async (req, res) => {
    try {
      const { id } = req.params;
      const trades = await storage.getTradeHistory(id);
      res.json(trades);
    } catch (error) {
      console.error('Error fetching trade history:', error);
      res.status(500).json({ error: 'Failed to fetch trade history' });
    }
  });

  // Bot details with cycle summary
  app.get('/api/bots/:id/details', async (req, res) => {
    try {
      const { id } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = 10;
      
      const bot = await storage.getBot(id);
      if (!bot) {
        return res.status(404).json({ error: 'Bot not found' });
      }

      const trades = await storage.getTradeHistory(id);
      
      // Calculate current cycle stats
      const currentCycle = bot.currentCycle ?? 1;
      const currentCycleTrades = trades.filter(t => t.cycleNumber === currentCycle);
      const buyTrades = currentCycleTrades.filter(t => t.eventType === 'BUY' || t.eventType === 'DCA');
      const dcaCount = currentCycleTrades.filter(t => t.eventType === 'DCA').length;
      
      // Calculate invested amount in current cycle
      const currentCycleInvested = buyTrades.reduce((sum, t) => 
        sum + parseFloat(t.usdtSpent || '0'), 0
      );
      
      // Calculate total tokens in current cycle
      const totalTokens = buyTrades.reduce((sum, t) => 
        sum + parseFloat(t.tokenQuantity || '0'), 0
      );
      
      // Calculate average price for current cycle
      const avgPrice = totalTokens > 0 ? currentCycleInvested / totalTokens : 0;
      
      // Get current price from DexScreener
      const tokenData = await dexScreenerService.getTokenPair(bot.chainId, bot.pairId);
      const currentPrice = tokenData ? parseFloat(tokenData.priceUsd) : 0;
      
      // Calculate TOTAL PNL% across ALL cycles (completed + current)
      // Group trades by cycle
      const cycleMap = new Map<number, typeof trades>();
      trades.forEach(trade => {
        const cycleNum = trade.cycleNumber ?? 1;
        if (!cycleMap.has(cycleNum)) {
          cycleMap.set(cycleNum, []);
        }
        cycleMap.get(cycleNum)!.push(trade);
      });
      
      let totalInvestedAllCycles = 0;
      let totalValueAllCycles = 0;
      
      cycleMap.forEach((cycleTrades, cycleNum) => {
        const cycleBuyTrades = cycleTrades.filter(t => t.eventType === 'BUY' || t.eventType === 'DCA');
        const cycleSellEvent = cycleTrades.find(t => t.eventType === 'SELL');
        
        const cycleInvested = cycleBuyTrades.reduce((sum, t) => 
          sum + parseFloat(t.usdtSpent || '0'), 0
        );
        
        totalInvestedAllCycles += cycleInvested;
        
        if (cycleSellEvent) {
          // Completed cycle: use SELL value
          totalValueAllCycles += Math.abs(parseFloat(cycleSellEvent.usdtSpent || '0'));
        } else if (cycleNum === currentCycle) {
          // Current running cycle: use current market value
          const cycleTokens = cycleBuyTrades.reduce((sum, t) => 
            sum + parseFloat(t.tokenQuantity || '0'), 0
          );
          totalValueAllCycles += cycleTokens * currentPrice;
        }
        // If cycle has no SELL and is not current, it's abandoned - skip value
      });
      
      const pnlPercent = totalInvestedAllCycles > 0 
        ? ((totalValueAllCycles - totalInvestedAllCycles) / totalInvestedAllCycles) * 100 
        : 0;
      
      // Build cycle history (reuse cycleMap from above)
      const cycleHistory = Array.from(cycleMap.entries())
        .map(([cycleNum, cycleTrades]) => {
          const buyEvents = cycleTrades.filter(t => t.eventType === 'BUY' || t.eventType === 'DCA');
          const sellEvent = cycleTrades.find(t => t.eventType === 'SELL');
          
          // Get detailed DCA orders instead of just prices
          const dcaOrders = buyEvents.filter(t => t.eventType === 'DCA').map(t => ({
            usdtSpent: t.usdtSpent || '0',
            priceUsd: t.priceUsd || null,
            timestamp: t.timestamp || null,
            tokenQuantity: t.tokenQuantity || '0',
          }));
          
          const totalInvested = buyEvents.reduce((sum, t) => 
            sum + parseFloat(t.usdtSpent || '0'), 0
          );
          const totalTokensBought = buyEvents.reduce((sum, t) => 
            sum + parseFloat(t.tokenQuantity || '0'), 0
          );
          
          // Calculate average price for this cycle (giá trung bình tất cả BUY + DCA)
          const avgPrice = totalTokensBought > 0 ? totalInvested / totalTokensBought : 0;
          
          let cyclePnl = 0;
          let sellPrice = null;
          if (sellEvent && totalInvested > 0) {
            sellPrice = sellEvent.priceUsd || null;
            const sellValue = Math.abs(parseFloat(sellEvent.usdtSpent || '0'));
            cyclePnl = ((sellValue - totalInvested) / totalInvested) * 100;
          }
          
          // Check if this is the current running cycle
          const isCurrentCycle = cycleNum === currentCycle;
          const hasCompleteEvent = cycleTrades.some(t => t.eventType === 'COMPLETE');
          const hasSellEvent = !!sellEvent;
          
          return {
            cycleNumber: cycleNum,
            entryPrice: avgPrice > 0 ? avgPrice.toString() : null,
            sellPrice: sellPrice,
            dcaOrders: dcaOrders,
            dcaCount: dcaOrders.length,
            totalInvested,
            pnlPercent: cyclePnl,
            isCompleted: hasCompleteEvent,
            isCurrentCycle,
            hasSell: hasSellEvent,
            status: isCurrentCycle && !hasCompleteEvent ? 'running' : 'completed',
            timestamp: buyEvents[0]?.timestamp || null,
          };
        })
        .sort((a, b) => b.cycleNumber - a.cycleNumber);
      
      // Paginate cycle history
      const totalCycles = cycleHistory.length;
      const totalPages = Math.ceil(totalCycles / pageSize);
      const startIndex = (page - 1) * pageSize;
      const paginatedHistory = cycleHistory.slice(startIndex, startIndex + pageSize);
      
      res.json({
        bot,
        currentStats: {
          pnlPercent: pnlPercent.toFixed(2),
          investedAmount: totalInvestedAllCycles.toFixed(2),
          currentCycle: `${currentCycle}/${bot.maxRestartCycles === 999999 ? '∞' : bot.maxRestartCycles}`,
          dcaCount: `${dcaCount}/${bot.maxDcaCount || 3}`,
          currentPrice: currentPrice.toFixed(8),
          avgPrice: avgPrice.toFixed(8),
          totalTokens: totalTokens.toFixed(8),
        },
        cycleHistory: paginatedHistory,
        pagination: {
          currentPage: page,
          totalPages,
          totalCycles,
          pageSize,
        },
      });
    } catch (error) {
      console.error('Error fetching bot details:', error);
      res.status(500).json({ error: 'Failed to fetch bot details' });
    }
  });

  // Demo wallet routes
  app.get('/api/wallet/demo', async (req, res) => {
    try {
      const userId = await getDemoUserId(); // Use demo user
      const wallet = await storage.getDemoWallet(userId);
      
      if (!wallet) {
        return res.status(404).json({ error: 'Demo wallet not found' });
      }
      
      res.json(wallet);
    } catch (error) {
      console.error('Error fetching demo wallet:', error);
      res.status(500).json({ error: 'Failed to fetch demo wallet' });
    }
  });

  app.put('/api/wallet/demo', async (req, res) => {
    try {
      const userId = await getDemoUserId(); // Use demo user
      const updates = req.body;
      
      const wallet = await storage.updateDemoWallet(userId, updates);
      
      if (!wallet) {
        return res.status(404).json({ error: 'Demo wallet not found' });
      }
      
      res.json(wallet);
    } catch (error) {
      console.error('Error updating demo wallet:', error);
      res.status(500).json({ error: 'Failed to update demo wallet' });
    }
  });

  // Demo wallet balances (custom tokens)
  app.get('/api/wallet/demo/balances', async (req, res) => {
    try {
      const userId = await getDemoUserId();
      const balances = await storage.getDemoWalletBalances(userId);
      res.json(balances);
    } catch (error) {
      console.error('Error fetching demo wallet balances:', error);
      res.status(500).json({ error: 'Failed to fetch demo wallet balances' });
    }
  });

  app.post('/api/wallet/demo/balances', async (req, res) => {
    try {
      const userId = await getDemoUserId();
      const balanceData = insertDemoWalletBalanceSchema.parse({
        ...req.body,
        userId
      });
      
      const balance = await storage.createOrUpdateDemoWalletBalance(balanceData);
      
      broadcast({
        type: 'WALLET_BALANCE_UPDATED',
        data: balance
      });
      
      res.json(balance);
    } catch (error) {
      console.error('Error creating/updating demo wallet balance:', error);
      res.status(400).json({ error: 'Failed to create/update demo wallet balance' });
    }
  });

  // Bot completion history
  app.get('/api/bots/completion-history', async (req, res) => {
    try {
      const userId = await getDemoUserId();
      const history = await storage.getBotCompletionHistory(userId);
      res.json(history);
    } catch (error) {
      console.error('Error fetching bot completion history:', error);
      res.status(500).json({ error: 'Failed to fetch bot completion history' });
    }
  });

  // Start all active bots on server startup
  tradingBotService.startAllActiveBots();

  return httpServer;
}
