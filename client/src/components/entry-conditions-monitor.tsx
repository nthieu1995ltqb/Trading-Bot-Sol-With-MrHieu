import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { TradingBot, DexScreenerTokenData, TradingRule } from "@shared/schema";
import { CheckCircle2, XCircle, TrendingDown, Shield, RefreshCw } from "lucide-react";
import { evaluateAllRules, evaluateRule } from "@/lib/ruleEvaluator";
import { getTradingConditions } from "@/components/trading-conditions-panel";

interface EntryConditionsMonitorProps {
  botId: string;
}

export function EntryConditionsMonitor({ botId }: EntryConditionsMonitorProps) {
  // Fetch bot data with real-time updates based on timeframe
  const { data: bot } = useQuery<TradingBot>({
    queryKey: ['/api/bots', botId],
    queryFn: async () => {
      const res = await fetch('/api/bots', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch bots');
      const bots = await res.json();
      const foundBot = bots.find((b: TradingBot) => b.id === botId);
      if (!foundBot) throw new Error('Bot not found');
      return foundBot;
    },
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return false;
      const timeframe = data.timeframe;
      switch (timeframe) {
        case '5s': return 5000;
        case '1m': return 60000;
        case '5m': return 300000;
        default: return 5000;
      }
    },
    refetchIntervalInBackground: true,
  });

  // Fetch token data with same interval
  const { data: tokenData, isFetching: isTokenFetching } = useQuery<DexScreenerTokenData>({
    queryKey: ['/api/token', bot?.chainId, bot?.pairId],
    queryFn: async () => {
      if (!bot) throw new Error('No bot data');
      const res = await fetch(`/api/token/${bot.chainId}/${bot.pairId}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch token');
      return res.json();
    },
    enabled: !!bot,
    refetchInterval: bot ? (() => {
      switch (bot.timeframe) {
        case '5s': return 5000;
        case '1m': return 60000;
        case '5m': return 300000;
        default: return 5000;
      }
    })() : false,
    refetchIntervalInBackground: true,
  });

  if (!bot || !tokenData) {
    return (
      <Card className="bg-gray-900/50 border-gray-800">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-400" />
            Điều kiện vào lệnh
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-4 text-gray-500 text-sm">
            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            Đang tải dữ liệu...
          </div>
        </CardContent>
      </Card>
    );
  }

  // Use bot's rules if exists, otherwise use default trading conditions
  const botRules = (bot.buyRules as TradingRule[]) || [];
  const buyRules = botRules.length > 0 ? botRules : getTradingConditions();
  
  const getTimeframeName = (timeframe: string): string => {
    switch (timeframe) {
      case '5s':
        return '5 giây';
      case '1m':
        return '1 phút';
      case '5m':
        return '5 phút';
      default:
        return timeframe;
    }
  };

  const timeframeName = getTimeframeName(bot.timeframe);
  
  // Calculate actual price drop from lastCheckedPrice
  // Only show % change when bot is WAITING_FOR_ENTRY (not after entering position)
  const currentPrice = parseFloat(tokenData.priceUsd);
  const lastPrice = bot.lastCheckedPrice ? parseFloat(bot.lastCheckedPrice) : null;
  const minDropPercent = bot.minPriceDropPercent ? parseFloat(bot.minPriceDropPercent) : 0;
  
  let priceDropPercent: number | null = null;
  let isCondition1Met = false;
  
  // Calculate price change for all active bots (WAITING_FOR_ENTRY or ENTERED)
  // This shows current price movement monitoring in real-time
  if ((bot.status === "WAITING_FOR_ENTRY" || bot.status === "ENTERED") && lastPrice !== null && lastPrice > 0) {
    priceDropPercent = ((lastPrice - currentPrice) / lastPrice) * 100;
    isCondition1Met = priceDropPercent >= minDropPercent;
  }
  
  // Check if all trading rules are satisfied
  const isCondition2Met = buyRules.length > 0 && evaluateAllRules(buyRules, tokenData);
  
  // Count how many rules are satisfied
  const metRulesCount = buyRules.filter(rule => evaluateRule(rule, tokenData)).length;
  const totalRulesCount = buyRules.length;
  const rulesProgress = totalRulesCount > 0 ? (metRulesCount / totalRulesCount) * 100 : 0;

  return (
    <Card className="bg-gray-900/50 border-gray-800">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-400" />
          Điều kiện vào lệnh - {bot.tokenSymbol || bot.name}
          {isTokenFetching && (
            <RefreshCw className="w-3 h-3 text-blue-400 animate-spin ml-auto" />
          )}
          <span className="text-xs text-gray-500 ml-auto">
            Cập nhật: {timeframeName}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Combined Conditions Row */}
        <div className="flex flex-col md:flex-row gap-3">
          {/* Condition 1: Price Drop */}
          <div 
            className={`flex-1 p-3 rounded-lg border transition-all ${
              isCondition1Met 
                ? 'bg-gradient-to-br from-green-900/40 to-green-800/20 border-green-500/50' 
                : 'border-gray-700 bg-gray-800/30'
            }`}
            data-testid="condition-1-card"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <TrendingDown className={`w-4 h-4 ${isCondition1Met ? 'text-green-400' : 'text-gray-400'}`} />
                <span className="text-sm font-medium">Điều kiện 1: Giá giảm</span>
              </div>
              {isCondition1Met ? (
                <CheckCircle2 className="w-4 h-4 text-green-400" data-testid="condition-1-met" />
              ) : (
                <XCircle className="w-4 h-4 text-gray-500" data-testid="condition-1-not-met" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>Yêu cầu giảm:</span>
                <span className="font-medium">{minDropPercent}%</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">Thực tế:</span>
                {priceDropPercent !== null ? (
                  <span className={`font-semibold ${priceDropPercent >= minDropPercent ? 'text-green-400' : 'text-red-400'}`} data-testid="price-change-value">
                    {priceDropPercent.toFixed(2)}%
                  </span>
                ) : (
                  <span className="text-gray-500" data-testid="price-change-value">
                    Đang chờ...
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Condition 2: Trading Rules */}
          <div 
            className={`flex-1 p-3 rounded-lg border transition-all ${
              isCondition2Met 
                ? 'bg-gradient-to-br from-blue-900/40 to-blue-800/20 border-blue-500/50' 
                : 'border-gray-700 bg-gray-800/30'
            }`}
            data-testid="condition-2-card"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Shield className={`w-4 h-4 ${isCondition2Met ? 'text-blue-400' : 'text-gray-400'}`} />
                <span className="text-sm font-medium">Điều kiện 2: Trading Rules</span>
              </div>
              {isCondition2Met ? (
                <CheckCircle2 className="w-4 h-4 text-blue-400" data-testid="condition-2-met" />
              ) : (
                <XCircle className="w-4 h-4 text-gray-500" data-testid="condition-2-not-met" />
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">
                  {botRules.length === 0 ? 'Tiến độ (mặc định):' : 'Tiến độ:'}
                </span>
                <span className={`font-semibold ${isCondition2Met ? 'text-blue-400' : 'text-gray-400'}`}>
                  {metRulesCount}/{totalRulesCount} đạt
                </span>
              </div>
              <Progress 
                value={rulesProgress} 
                className="h-2 bg-gray-700"
                indicatorClassName={isCondition2Met ? "bg-blue-500" : "bg-gray-500"}
                data-testid="condition-2-progress"
              />
            </div>
          </div>
        </div>

        {/* Overall Status */}
        <div className="pt-2 border-t border-gray-700">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">Trạng thái tổng:</span>
            {isCondition1Met && isCondition2Met ? (
              <span className="text-xs text-green-400 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Sẵn sàng vào lệnh
              </span>
            ) : (
              <span className="text-xs text-gray-500 flex items-center gap-1">
                <XCircle className="w-3 h-3" />
                Chưa đủ điều kiện
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
