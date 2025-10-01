# Trade Bot SOL with Mr. Hieu

## Overview

This project is a Solana trading bot application designed to monitor token pairs on decentralized exchanges (DEX) and execute automated trades based on user-defined rules. It supports both demo and live trading modes, enabling strategy testing with virtual funds before real capital deployment. The bot integrates with the DexScreener API for real-time token data, evaluates custom trading rules (buy conditions, DCA, take profit, stop loss), and can automate trade execution. The application features a Vietnamese language interface and focuses on Solana blockchain tokens, with potential for expansion to other chains. Its purpose is to provide an efficient and automated trading solution for Solana-based assets.

**Trade Studio Redesign (October 2025):** The application has been completely redesigned with a single-page layout featuring a real-time token information dashboard powered by DexScreener API, auto DCA-only mode (manual mode removed), and timeframe selection (5s/1m/5m) for bot polling intervals. The new Trade Studio interface is now the default landing page, replacing the previous multi-step wizard and chart visualization system.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with React, TypeScript, and Vite, utilizing Wouter for routing and TanStack Query for state management. Shadcn/ui and Tailwind CSS are used for UI components and styling, with a default dark theme. The architecture emphasizes reusable components, custom hooks for logic, and path aliases for clean imports.

### Backend Architecture
The backend is an Express.js server with TypeScript, providing a REST API and a WebSocket server for real-time communication. Drizzle ORM is used for PostgreSQL database operations, with an in-memory fallback for development. The API supports CRUD operations for bots, users, wallets, and trade history. The trading engine, managed by `TradingBotService`, operates with dynamic polling intervals based on timeframe (5s→5000ms, 1m→60000ms, 5m→300000ms) and employs a state machine for bot lifecycle management. It features auto DCA-only mode with cumulative multipliers for progressive entry conditions. Demo mode simulates trades without blockchain interaction. The DexScreener service includes development-mode mock data fallback for testing resilience.

### Data Storage
The project uses PostgreSQL, managed by Drizzle ORM, for persistent data storage. The schema includes tables for `users`, `trading_bots` (with `isCompleted` flag and JSONB for rules), `trade_history` (detailed audit log), `demo_wallets`, `demo_wallet_balances` (for custom token balances), and `bot_completion_history` (for completed bot performance). This design prioritizes type safety, precise financial calculations, and efficient querying with appropriate indexing and CASCADE deletes.

### System Design Choices
- **UI/UX:** Dark theme with sophisticated color palette, collapsible trade history for improved readability, and real-time updates via WebSockets.
- **Trading Logic:** State-machine driven bot lifecycle, two-tier entry conditions (price drop + rules), and a sophisticated auto-DCA feature based on **cumulative multipliers** for progressive price drops and order amounts. Each DCA level requires a cumulatively increasing total price drop from the initial BUY price, ensuring proper sequencing regardless of multiplier value (< 1, = 1, or > 1). Trading cycle management allows single-run, unlimited, or custom cycle counts with automatic bot completion after reaching target cycles.
- **Scalability:** WebSocket for real-time updates, server-side caching of DexScreener data, and efficient database indexing.
- **Internationalization:** Vietnamese language interface.

## Key Features

### Real-Time Token Dashboard (October 1, 2025)
Replaces the previous chart visualization system with a comprehensive real-time token information dashboard:

**Features:**
- **Configurable Update Intervals:** User can select refresh rate from 1s, 5s, 10s, 30s, 1m, 5m, 30m, 1h, 4h, to 1d
- **Live Metrics Display:** Comprehensive grid showing price, 24h change, volume (m5/h1/h24), liquidity (USD/base/quote), transactions (m5/h1/h24), market data (FDV, Market Cap), and pool information
- **Real-time Updates:** Data automatically refreshes based on selected interval with visual loading indicator
- **DexScreener Integration:** Links to external DexScreener page for detailed chart analysis
- **Persistent Settings:** User's preferred update interval saved to localStorage

**Technical Implementation:**
- Component: `TokenDashboard` in `client/src/components/token-dashboard.tsx`
- API Endpoint: `GET /api/token/:chainId/:pairId?ttl={milliseconds}` with optional TTL parameter for cache control
- Backend Cache: Server-side caching with configurable TTL (minimum 1000ms) to respect sub-5s refresh intervals
- Query Management: TanStack Query with custom queryFn passing `ttl` parameter to honor aggressive polling intervals
- Replaced Components: Deprecated and removed `CandlesChart`, `DexToolsChart`, `DexScreenerChart` components

**Design Rationale:**
- Shift from chart visualization to comprehensive metric display provides more actionable data
- Configurable intervals (1s-1d) allow users to balance real-time updates with API rate limits
- TTL parameter ensures backend cache respects frontend refresh requirements

### Trading Conditions Panel (October 1, 2025)
Centralized rule configuration system integrated into the Token Dashboard for defining buy/entry conditions (Condition 2):

**Features:**
- **Default Conditions:** Pre-configured with proven trading rules including transaction volume thresholds, buy/sell pressure analysis, positive price momentum checks, volume requirements, liquidity minimums, and market cap filters
- **Advanced Rule Types:** Supports three rule comparison modes:
  - **Value Comparison:** Traditional metric vs static value (e.g., `volume_m5 > 5000`)
  - **Field Comparison:** Metric vs another metric (e.g., `txns_m5_buys > txns_m5_sells`)
  - **Sum Operations:** Sum of two metrics vs value (e.g., `txns_m5_buys + txns_m5_sells > 10`)
- **LocalStorage Persistence:** Conditions automatically saved and restored across sessions
- **Bot Integration:** BotCreator automatically inherits conditions from panel, eliminating manual rule configuration
- **Metric Catalog:** Comprehensive metric selection including transactions (buys/sells by timeframe), volume, price changes, liquidity, and market data

**Default Trading Rules:**
1. Total M5 transactions (buy+sell) > 10
2. M5 buys > M5 sells
3. H1 buys > H1 sells
4. H6 buys > H6 sells
5. H24 buys > H24 sells
6. M5 price change > 0%
7. H1 price change > 0% AND < 60%
8. H6 price change > 0%
9. H24 price change > 0%
10. M5 volume > $5,000
11. Liquidity > $10,000
12. Market Cap > $100,000

**Technical Implementation:**
- Component: `TradingConditionsPanel` in `client/src/components/trading-conditions-panel.tsx`
- Schema: Extended `TradingRuleSchema` with `compareToMetric` and `sumWithMetric` optional fields
- Backend: `evaluateRule` function in `TradingBotService` handles all three rule types with proper metric resolution
- Validation: Frontend ensures mutual exclusivity between value/compareToMetric/sumWithMetric modes
- Storage: Rules stored as JSON in localStorage key `tradingConditions`, parsed with fallback to defaults

**Design Rationale:**
- Centralizes condition management on dashboard where users monitor real-time metrics
- Advanced rule types enable sophisticated strategies (e.g., buy pressure analysis, momentum confirmation)
- Default values provide battle-tested starting point for new traders
- Auto-inheritance eliminates repetitive configuration in bot creation wizard

### Trading Cycle Management
The bot supports flexible cycle configuration in the risk management section (Step 4):
- **Single Cycle:** Bot runs once and stops after hitting take profit or stop loss
- **Unlimited Cycles:** Bot continuously restarts after each TP/SL, running indefinitely until manually stopped
- **Custom Cycles:** User defines specific number of cycles (e.g., 3, 5, 10) before automatic completion

**How it works:**
- One cycle = from bot start until take profit OR stop loss is triggered
- Backend automatically tracks `currentCycle` and compares with `maxRestartCycles`
- When TP/SL hits: bot saves completion history, checks cycle count, then either restarts or completes
- Fields: `autoRestart` (boolean), `maxRestartCycles` (integer, 999999 = unlimited), `currentCycle` (tracks progress)

### Bot Detail Modal (September 30, 2025)
Comprehensive real-time bot analytics modal accessible from both dashboard and sidebar, providing detailed performance metrics and cycle history with automatic updates:

**Features:**
- **Current Statistics:** PNL% to current time (calculated from current price vs average entry price), total invested USDT, current cycle progress (X/Y or X/∞), DCA count in current cycle (X/Y)
- **Price Information:** Current token price from DexScreener, average entry price (calculated from all BUY+DCA orders), total tokens held
- **Time Tracking:** Creation timestamp (dd-MM-yyyy HH:mm:ss format), multi-unit running time ("X ngày Y giờ Z phút")
- **Cycle History:** Paginated table (10 cycles per page) showing per-cycle performance with entry price, collapsible DCA section, total invested, completion PNL%, and status badge
- **Collapsible DCA Details:** Each cycle with DCA orders displays a collapsible button showing count (e.g., "2 DCA"). When expanded, reveals detailed table with: DCA number, amount spent (USDT), price, tokens acquired, and timestamp. Multiple cycles can be expanded simultaneously.
- **Real-time Updates:** Modal automatically refreshes every 3 seconds to show live data

**Calculation Logic:**
- **Average Entry Price:** Sum(USDT spent on all BUY+DCA) / Sum(tokens received)
- **PNL%:** ((totalTokens × currentPrice - investedAmount) / investedAmount) × 100
- **Cycle Status:** "Đang chạy" (blue badge) for current active cycle, "Hoàn tất" (default badge) for completed cycles

**Technical Implementation:**
- API Endpoint: `GET /api/bots/:id/details?page={page}` aggregates trade data by `cycleNumber`, includes cycle status (running/completed) and detailed dcaOrders array with full order information
- Database: `trade_history.cycleNumber` field (default: 1) automatically populated from `bot.currentCycle`
- Frontend: BotDetailModal component with TanStack Query (refetchInterval: 3000ms), expandable DCA rows managed via `expandedCycles` state, automatic page reset on bot change
- Integration: Opens from dashboard "Chi tiết" buttons or sidebar bot card clicks

### Bot Monitoring & Entry Conditions (October 1, 2025)
Real-time monitoring feature allowing users to track specific bot's entry conditions directly on the main dashboard:

**Features:**
- **Monitor Button:** "Theo dõi" button in BotStatus component to start monitoring any active bot
- **Automatic Token Display:** Clicking monitor button automatically loads bot's token pair on TokenDashboard
- **Entry Conditions Panel:** Shows both Condition 1 (price drop) and Condition 2 (trading rules) with visual feedback
- **Condition 1 Display:** Maps bot timeframe to appropriate price change metric (5s→m5, 1m→h1, 5m→h6), highlights green when price drop detected (negative change)
- **Condition 2 Display:** Evaluates all trading rules from TradingConditionsPanel, highlights when all rules satisfied
- **Overall Status:** Shows "Sẵn sàng vào lệnh" (Ready to enter) only when BOTH conditions are met
- **Real-time Updates:** Conditions re-evaluate automatically with each token data refresh

**Technical Implementation:**
- Component: `EntryConditionsMonitor` in `client/src/components/entry-conditions-monitor.tsx`
- State Flow: BotStatus onMonitorClick → sets searchPairId and selectedBotId → TokenDashboard fetches token → EntryConditionsMonitor renders with bot+tokenData
- Condition Evaluation: Reuses existing `evaluateAllRules` from ruleEvaluator.ts for Condition 2
- Visual Design: Category-specific gradient highlights (green for Condition 1, blue for Condition 2) with check/X icons
- Integration: Displayed between TokenDashboard and bot status tabs when bot is monitored

**Design Rationale:**
- Enables users to focus on specific bot's entry readiness without switching views
- Timeframe-to-metric mapping ensures Condition 1 aligns with bot's polling interval
- Gradient highlights provide instant visual feedback for condition status
- Combines both entry conditions in single unified display for easy monitoring

## External Dependencies

- **DexScreener API:** Used for fetching real-time token pair data (price, volume, transactions, liquidity). Development mode includes mock data fallback.
- **Solana Web3.js:** Library for interacting with the Solana blockchain, particularly for PublicKey handling.
- **Phantom Wallet:** Browser extension wallet for Solana, integrated via a custom hook for connection, signing, and transaction execution.
- **Neon Database:** Serverless PostgreSQL-compatible database for production data persistence.
- **Jupiter Aggregator API (v6):** Utilized for token swap aggregation on Solana, providing best swap routes and transaction generation.
- **WebSocket (ws library):** Employed for real-time bidirectional communication between the server and clients, broadcasting token updates and bot status changes.
- **TradingView Lightweight Charts (v5):** High-performance candlestick charting library for visualizing price data with timeframe support (5s/1m/5m).