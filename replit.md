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

## External Dependencies

- **DexScreener API:** Used for fetching real-time token pair data (price, volume, transactions, liquidity). Development mode includes mock data fallback.
- **Solana Web3.js:** Library for interacting with the Solana blockchain, particularly for PublicKey handling.
- **Phantom Wallet:** Browser extension wallet for Solana, integrated via a custom hook for connection, signing, and transaction execution.
- **Neon Database:** Serverless PostgreSQL-compatible database for production data persistence.
- **Jupiter Aggregator API (v6):** Utilized for token swap aggregation on Solana, providing best swap routes and transaction generation.
- **WebSocket (ws library):** Employed for real-time bidirectional communication between the server and clients, broadcasting token updates and bot status changes.
- **TradingView Lightweight Charts (v5):** High-performance candlestick charting library for visualizing price data with timeframe support (5s/1m/5m).