# Trade Bot SOL with Mr. Hieu

## Overview

This project is a Solana trading bot application designed to monitor token pairs on decentralized exchanges (DEX) and execute automated trades based on user-defined rules. It supports both demo and live trading modes, enabling strategy testing with virtual funds before real capital deployment. The bot integrates with the DexScreener API for real-time token data, evaluates custom trading rules (buy conditions, DCA, take profit, stop loss), and can automate trade execution. The application features a Vietnamese language interface and focuses on Solana blockchain tokens, with potential for expansion to other chains. Its purpose is to provide an efficient and automated trading solution for Solana-based assets, with a focus on a single-page layout featuring a real-time token information dashboard and auto DCA-only mode.

## Recent Changes

**October 2, 2025 (Latest):** Implemented price anomaly detection system in executeSell() to enhance trading safety. System monitors price deviations during sell execution and logs warnings when current price deviates beyond expected threshold (stop-loss% + 5%). Key features: (1) Logs detailed warnings including current vs average price, deviation percentage, and possible causes (extreme market crash, corrupted price feed, API glitch), (2) DOES NOT block sell execution - ensures stop-loss always works even in extreme conditions, (3) Maintains data integrity by always storing actual market price in trade history. Example: If bot has 30% stop-loss and price crashes 60%, warning logs but sell proceeds to prevent bot being stuck in deepening loss. Architect verified implementation prevents false protection that could disable emergency liquidation.

**October 2, 2025 (Earlier):** Added realtime PNL and profit tracking for active trading cycles. Bot detail modal now displays live PNL% and profit (USDT) for running cycles based on current market price vs average entry price. Calculations update every 3 seconds using existing refetch interval. Formula: `((currentPrice - entryPrice) / entryPrice) * 100` for PNL%, with profit as `(PNL% / 100) * totalInvested`. Color-coded display (green=profit, red=loss) replaces previous "-" placeholder for active cycles. Completed cycles continue showing final PNL as before. All changes verified via architect review.

**October 2, 2025 (Earlier):** Streamlined UI in Trade Studio for cleaner UX. Removed "Lịch sử giao dịch" tab (now only 2 tabs: Trạng thái Bot and Lịch sử Bot). Implemented automatic bot naming using token symbol from DexScreener API with three-tier fallback (symbol > Bot-{pairId} > "Trading Bot") - removed manual name input field from settings sidebar. Auto-naming persists correctly across form resets via explicit name restoration in onSuccess callback. Made all form inputs compact and professional (h-9 height, descriptive placeholders, hidden number spinners via CSS). Changed demo wallet "Nạp USDT" to "Thiết lập USDT" (set balance), allowing direct balance control. Schema validation updated with default name value. All changes verified via architect review and E2E testing.

**October 2, 2025 (Earlier):** Redesigned bot list and bot history with compact card layout. Replaced traditional table layout with professional 2-row cards: Row 1 displays avatar, name, badges, and action buttons; Row 2 shows icon-based metrics in responsive grids (grid-cols-2 sm:grid-cols-3 md:grid-cols-5/6). Applied compact spacing (p-3, gap-2), smaller typography (text-xs, text-sm), and reduced button sizes (h-7) for improved space efficiency. Added responsive breakpoints for mobile support and aria-labels to all icon-only buttons for accessibility. All existing functionality preserved (sorting, pagination, modal details, bot actions). Verified via E2E testing (13 steps passed).

**October 2, 2025 (Earlier):** Enhanced bot history with start and completion timestamps. Added `startedAt` column to `bot_completion_history` schema, tracking earliest trade timestamp per cycle (with fallback to bot creation time). Backend calculates start time using `Math.min()` across all cycle trades to ensure accuracy. Frontend displays both "Thời gian bắt đầu" and "Thời gian hoàn thành" columns with format dd/MM/yyyy HH:mm or "N/A". Added comprehensive sorting (6 options) and pagination (10 bots/page) with auto-clamping to prevent empty table views when data shrinks. All features verified via E2E testing (14 steps passed).

**October 2, 2025 (Earlier):** Implemented comprehensive bot history tracking system with manual stop and automatic cycle completion tracking. Fixed critical route ordering bug by moving `/api/bots/completion-history` before parameterized routes to prevent 404 errors. Added "Dừng Bot" button to active bot list for manual stop functionality. Created dedicated "Lịch sử Bot" tab displaying completed bots with completion reason (manual stop vs cycle completed), investment amounts, PNL, and cycle counts. Added "Chi tiết" button in bot history that opens the same detailed modal as in active bot list, showing full statistics, cycle history with DCA details, and pagination. All changes verified via E2E testing (17 steps passed).

**October 1, 2025:** Fixed critical lastCheckedPrice update logic - now updates once per cycle at end of processBotCycle, ensuring accurate 5-second price tracking and correct % change calculations. Added guard to preserve null lastCheckedPrice during bot restart to properly skip first cycle entry check. Entry conditions monitor now only displays % change when bot is WAITING_FOR_ENTRY.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with React, TypeScript, and Vite, utilizing Wouter for routing and TanStack Query for state management. Shadcn/ui and Tailwind CSS are used for UI components and styling, with a default dark theme. The architecture emphasizes reusable components, custom hooks for logic, and path aliases for clean imports. The default landing page is the Trade Studio interface, featuring a real-time token information dashboard.

### Backend Architecture
The backend is an Express.js server with TypeScript, providing a REST API and a WebSocket server for real-time communication. Drizzle ORM is used for PostgreSQL database operations, with an in-memory fallback for development. The API supports CRUD operations for bots, users, wallets, and trade history. The trading engine, managed by `TradingBotService`, operates with dynamic polling intervals based on timeframe (5s, 1m, 5m) and employs a state machine for bot lifecycle management. It features auto DCA-only mode with cumulative multipliers for progressive entry conditions and supports demo mode for simulated trades. The DexScreener service includes development-mode mock data fallback.

### Data Storage
The project uses PostgreSQL, managed by Drizzle ORM, for persistent data storage. The schema includes tables for `users`, `trading_bots`, `trade_history`, `demo_wallets`, `demo_wallet_balances`, and `bot_completion_history`. This design prioritizes type safety, precise financial calculations, and efficient querying.

### System Design Choices
- **UI/UX:** Dark theme with a sophisticated color palette, collapsible trade history, and real-time updates via WebSockets. The UI includes a comprehensive real-time token dashboard with configurable update intervals (1s to 1d) and a centralized trading conditions panel with default rules and advanced rule types.
- **Trading Logic:** State-machine driven bot lifecycle, two-tier entry conditions (price drop + rules), and an auto-DCA feature based on cumulative multipliers for progressive price drops and order amounts. Trading cycle management allows single-run, unlimited, or custom cycle counts with automatic bot completion.
- **Scalability:** WebSocket for real-time updates, server-side caching of DexScreener data, and efficient database indexing.
- **Internationalization:** Vietnamese language interface.
- **Key Features:** Real-time token dashboard with configurable update intervals and live metrics, a trading conditions panel with default and advanced rule types, flexible trading cycle management, a bot detail modal with real-time analytics and cycle history, and bot monitoring for entry conditions directly on the dashboard.

## External Dependencies

- **DexScreener API:** Used for fetching real-time token pair data.
- **Solana Web3.js:** Library for interacting with the Solana blockchain.
- **Phantom Wallet:** Browser extension wallet for Solana integration.
- **Neon Database:** Serverless PostgreSQL-compatible database.
- **Jupiter Aggregator API (v6):** Utilized for token swap aggregation on Solana.
- **WebSocket (ws library):** Employed for real-time bidirectional communication.