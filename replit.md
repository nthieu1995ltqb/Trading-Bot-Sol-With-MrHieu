# Trade Bot SOL with Mr. Hieu

## Overview

This is a Solana trading bot application that monitors token pairs on decentralized exchanges (DEX) and executes automated trades based on user-defined rules. The application provides both demo and live trading modes, allowing users to test strategies with virtual funds before committing real capital.

The bot fetches real-time token data from DexScreener API, evaluates custom trading rules (buy conditions, DCA triggers, take profit, stop loss), and can execute trades automatically. It features a Vietnamese language interface and focuses on Solana blockchain tokens, though other chains can be added.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React with TypeScript for type-safe UI development
- Vite as the build tool and development server
- Wouter for lightweight client-side routing
- TanStack Query (React Query) for server state management and caching
- Shadcn/ui component library built on Radix UI primitives
- Tailwind CSS for styling with CSS variables for theming

**Key Design Decisions:**
- Component-based architecture with reusable UI components in `client/src/components/ui/`
- Custom hooks for domain logic (`use-dexscreener`, `use-phantom-wallet`, `use-toast`)
- Path aliases configured for clean imports (`@/` for client src, `@shared/` for shared code)
- Dark theme by default with a sophisticated color palette for trading interfaces

### Backend Architecture

**Technology Stack:**
- Express.js for the REST API server
- WebSocket (ws library) for real-time bidirectional communication
- TypeScript throughout for type safety
- Drizzle ORM for database operations with PostgreSQL dialect
- In-memory storage fallback (MemStorage class) for development

**API Design:**
- RESTful endpoints for CRUD operations on bots, users, wallets, and trade history
- WebSocket server on `/ws` path for real-time token price updates and bot status broadcasts
- Proxy pattern: server fetches from DexScreener API and caches results to avoid rate limits
- Middleware for request logging and JSON body parsing with raw body preservation

**Trading Engine:**
- `TradingBotService` manages bot lifecycle (start/stop) and executes trading logic
- Polling-based architecture: bots check conditions every 5 seconds
- State machine for bot status: WAITING_FOR_ENTRY → ENTERED → DCA_1/2/3 → CLOSED
- Two-tier condition system:
  - **Condition 1 (Price Drop Trigger):** Bot tracks price changes every 5 seconds and compares against baseline. Only proceeds to condition 2 if price drops by user-specified percentage (priceDropTriggerPercent)
  - **Condition 2 (Volume/Transaction Rules):** Traditional rule evaluation (buyRules) checks volume, transaction counts, etc.
  - Both conditions must pass for entry execution
- Critical implementation details:
  - First cycle establishes baseline price (no condition checking)
  - Bot refetches latest state from database each cycle to prevent stale object bugs
  - Price tracking state (previousPrices Map) cleaned up on bot stop and after buy
  - Server-side validation prevents NaN bypass in both POST and PUT routes (0 < priceDropTriggerPercent <= 100)
- Rule evaluation engine that checks user-defined conditions against live token metrics
- Demo mode simulates trades without blockchain interaction

### Data Storage

**Database Schema (PostgreSQL via Drizzle ORM):**
- `users` table: Authentication (username/password, UUID primary keys)
- `trading_bots` table: Bot configuration including chain/pair, rules, investment amounts, status
  - Added `isCompleted` boolean flag to track bot completion state
- `trade_history` table: Audit log of all trading events (BUY, DCA, SELL, STOP)
  - Supports nullable priceUsd, tokenQuantity, usdtSpent for STOP events
  - Added "note" field for event details (e.g., reason for manual stop)
- `demo_wallets` table: Virtual balances for demo trading (USDT, SOL, USDC)
- `demo_wallet_balances` table: Custom token balances for demo wallets
  - Stores tokenAddress, tokenSymbol, tokenName, and balance
  - Unique constraint on (userId, tokenAddress) for data integrity
  - Indexed on userId for performance
- `bot_completion_history` table: Historical record of completed bots
  - Tracks botName, tokenSymbol, profitLossPercent, totalInvested, finalValue
  - Indexed on userId and completedAt for efficient queries
  - CASCADE deletes when bot or user is removed

**Design Rationale:**
- Drizzle chosen for type-safe queries and schema-first approach
- JSONB columns for flexible rule storage (buy_rules, dca_rules)
- Decimal types for precise financial calculations
- Timestamps for trade history and bot lifecycle tracking

**Storage Abstraction:**
- `IStorage` interface allows swapping between implementations
- `MemStorage` class for development/testing without database
- Default demo user created on initialization for quick testing

### External Dependencies

**DexScreener API:**
- Public REST API: `https://api.dexscreener.com/latest/dex/pairs/{chainId}/{pairId}`
- Provides real-time token pair data: price, volume, transactions, liquidity
- Client-side caching (5-second TTL) to minimize requests
- Response structure includes base/quote tokens, price changes, transaction counts

**Solana Web3.js:**
- `@solana/web3.js` library for blockchain interaction
- PublicKey handling for wallet addresses
- Prepared for future integration with actual trade execution

**Phantom Wallet:**
- Browser extension wallet for Solana
- `usePhantomWallet` hook manages connection state, signing, and transaction execution
- `executeSwap()` method orchestrates complete swap flow: quote → transaction → sign → broadcast → confirm
- Browser-safe transaction deserialization using Uint8Array
- Configurable RPC endpoint via VITE_SOLANA_RPC_URL environment variable
- Client-side signing only - private keys never leave the browser
- Live trading requires user presence to approve transactions in Phantom popup

**Neon Database:**
- PostgreSQL-compatible serverless database (`@neondatabase/serverless`)
- Configured via `DATABASE_URL` environment variable
- Connection pooling handled by the driver
- Database persistence with NOT NULL foreign keys and CASCADE deletes
- Indexes on user_id, bot_id, is_active, and timestamp fields for performance

**Jupiter Aggregator API (v6):**
- Token swap aggregator for Solana: `https://quote-api.jup.ag/v6`
- Provides best swap routes across all Solana DEXes
- Quote API for price discovery and route optimization
- Swap transaction generation with priority fees and compute unit limits
- 5-second caching for quote requests to minimize API calls
- Supports wrapped SOL automatic handling and dynamic compute limits

**WebSocket Infrastructure:**
- Server broadcasts token updates and bot status changes to all connected clients
- Client reconnection logic with exponential backoff
- Enables real-time UI updates without polling

### State Management

**Client-Side:**
- TanStack Query for server state with aggressive caching (5-second refetch intervals)
- React hooks (useState, useEffect) for component-local state
- No global state management library; server state is source of truth

**Server-Side:**
- In-memory Maps for active bot polling intervals
- Cache layer in DexScreenerService for API responses
- WebSocket client set for broadcast management

### Build and Deployment

**Development:**
- `npm run dev`: Runs tsx server with Vite middleware for HMR
- Vite dev server proxies API requests to Express backend
- TypeScript type checking with `npm run check`

**Production:**
- `npm run build`: Vite builds client to `dist/public`, esbuild bundles server to `dist/`
- `npm start`: Runs compiled server bundle
- Database migrations via `npm run db:push` (Drizzle Kit)

**Configuration:**
- Environment-based behavior (NODE_ENV)
- Replit-specific plugins for development experience
- Path resolution configured for both client and server code

## Recent Fixes (September 30, 2025)

### Bot Creation Form - Step Navigation Fix
**Issue:** Form would automatically submit and create bot with default TP/SL values (20%, 30%) when advancing from Step 3 to Step 4, preventing users from customizing take profit and stop loss percentages.

**Root Cause:** HTML form auto-submit behavior triggered by:
1. Enter key press in any input field causing premature form submission
2. Browser default behavior when button type changes from "button" → "submit" during React re-render
3. Form validation potentially triggering submission during step transitions

**Solution Implemented:**
- Changed all buttons to `type="button"` to eliminate browser auto-submit behavior
- Form `onSubmit` handler always calls `preventDefault()` to block any accidental submissions
- Step 4 submit button manually triggers `form.handleSubmit(onSubmit)()` via onClick
- No type="submit" buttons anywhere in the form, giving complete control over submission timing

**Result:** Users can now successfully navigate through all 4 steps and customize TP/SL values before bot creation.

### Demo Mode Enhancements - Custom Token Balances & Completion History

**New Features Added:**

1. **Custom Token Balances for Demo Wallet:**
   - Users can now add any Solana token to their demo wallet by entering the token address
   - DexScreener integration auto-populates token symbol and name when available
   - Manual entry option if token is not found on DexScreener
   - Numeric validation ensures positive balance values
   - Unique constraint prevents duplicate tokens per user
   - UI shows USDT balance + count of custom tokens

2. **Bot Completion History Tracking:**
   - Automatic completion history saved when bots hit take profit or stop loss targets
   - Historical records include: bot name, token symbol, profit/loss %, total invested, final value
   - New completion history table in history view displays all completed bot performance
   - Color-coded badges: green for profits, red for losses
   - Date formatting in Vietnamese locale (dd/MM/yyyy HH:mm)
   - Cache invalidation ensures real-time updates when bots complete

**Implementation Details:**
- Added `demo_wallet_balances` table with proper indexing and unique constraints
- Added `bot_completion_history` table with CASCADE deletes
- Trading bot service automatically saves completion data on TP/SL triggers
- API routes: POST /api/wallet/demo/balances, GET /api/bots/completion-history
- Frontend uses shared TypeScript types from @shared/schema for type safety
- All components include data-testid attributes for automated testing

### Collapsible Trade History UI Enhancement

**Feature:** Trade history entries now display in a collapsible format for improved UX and cleaner interface.

**Implementation:**
- Each trade event shows in collapsed state by default with: event type, timestamp, price (if available), and truncated note
- Click to expand reveals full details: Giá (Price), Số lượng token (Quantity), USDT chi tiêu (Spent), TX Hash, Ghi chú (Note)
- Color-coded backgrounds per event type: BUY (green), DCA (blue), SELL (orange), STOP/COMPLETE (gray)
- Chevron icon (ChevronDown/ChevronUp) indicates expand/collapse state
- For events without trade data (STOP/COMPLETE), displays "Không có dữ liệu giao dịch" message
- Uses shadcn/ui Collapsible component with controlled state
- Null-safe checks (`!= null`) prevent misclassifying valid zero values
- Data-testid attributes added for all detail fields to enable precise UI testing

**UX Improvements:**
- Reduced visual clutter with collapsed entries
- Quick scan of event types and timestamps
- Expand only when detailed information is needed
- Hover state on collapsible triggers for better interactivity