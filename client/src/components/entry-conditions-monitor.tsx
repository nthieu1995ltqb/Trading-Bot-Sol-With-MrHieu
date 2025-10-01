import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { TradingBot, DexScreenerTokenData, TradingRule } from "@shared/schema";
import { CheckCircle2, XCircle, TrendingDown, Shield } from "lucide-react";
import { evaluateAllRules } from "@/lib/ruleEvaluator";

interface EntryConditionsMonitorProps {
  bot: TradingBot;
  tokenData: DexScreenerTokenData;
}

export function EntryConditionsMonitor({ bot, tokenData }: EntryConditionsMonitorProps) {
  const buyRules = (bot.buyRules as TradingRule[]) || [];
  
  // Map timeframe to priceChange metric
  const getPriceChangeMetric = (timeframe: string): number => {
    switch (timeframe) {
      case '5s':
        return tokenData?.priceChange?.m5 ?? 0;
      case '1m':
        return tokenData?.priceChange?.h1 ?? 0;
      case '5m':
        return tokenData?.priceChange?.h6 ?? 0;
      default:
        return 0;
    }
  };

  const getTimeframeName = (timeframe: string): string => {
    switch (timeframe) {
      case '5s':
        return '5 phút';
      case '1m':
        return '1 giờ';
      case '5m':
        return '6 giờ';
      default:
        return timeframe;
    }
  };

  const priceChange = getPriceChangeMetric(bot.timeframe);
  const timeframeName = getTimeframeName(bot.timeframe);
  const isCondition1Met = priceChange < 0; // Giá giảm (negative change)
  
  // Check if all trading rules are satisfied
  const isCondition2Met = buyRules.length > 0 && evaluateAllRules(buyRules, tokenData);

  return (
    <Card className="bg-gray-900/50 border-gray-800">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-400" />
          Điều kiện vào lệnh - {bot.tokenSymbol || bot.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Condition 1: Price Drop */}
        <div 
          className={`p-3 rounded-lg border transition-all ${
            isCondition1Met 
              ? 'bg-gradient-to-br from-green-900/40 to-green-800/20 border-green-500/50' 
              : 'border-gray-700 bg-gray-800/30'
          }`}
          data-testid="condition-1-card"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <TrendingDown className={`w-4 h-4 ${isCondition1Met ? 'text-green-400' : 'text-gray-400'}`} />
              <span className="text-sm font-medium">Điều kiện 1: Giá giảm ({timeframeName})</span>
            </div>
            {isCondition1Met ? (
              <CheckCircle2 className="w-4 h-4 text-green-400" data-testid="condition-1-met" />
            ) : (
              <XCircle className="w-4 h-4 text-gray-500" data-testid="condition-1-not-met" />
            )}
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-400">Thay đổi giá {timeframeName}:</span>
            <span className={priceChange < 0 ? 'text-red-400 font-semibold' : 'text-green-400'} data-testid="price-change-value">
              {priceChange > 0 ? '+' : ''}{priceChange.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Condition 2: Trading Rules */}
        <div 
          className={`p-3 rounded-lg border transition-all ${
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
          <div className="text-xs text-gray-400">
            {buyRules.length > 0 ? (
              <span>{buyRules.length} điều kiện {isCondition2Met ? 'đã đạt' : 'chưa đạt'}</span>
            ) : (
              <span>Chưa thiết lập điều kiện</span>
            )}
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
