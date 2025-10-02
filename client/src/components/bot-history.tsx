import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BotCompletionHistory } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Info, Copy, Share2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { BotDetailModal } from "./bot-detail-modal";

export function BotHistory() {
  const { toast } = useToast();
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  
  const { data: history, isLoading } = useQuery<BotCompletionHistory[]>({
    queryKey: ['/api/bots/completion-history'],
  });

  const handleCopyBotId = (botId: string) => {
    navigator.clipboard.writeText(botId);
    toast({
      title: "Đã sao chép",
      description: "Bot ID đã được sao chép vào clipboard",
    });
  };

  const handleShare = (bot: BotCompletionHistory) => {
    const text = `Bot ${bot.botName} - PNL: ${bot.profitLossPercent}% - Đầu tư: $${parseFloat(bot.totalInvested).toFixed(2)}`;
    navigator.clipboard.writeText(text);
    toast({
      title: "Đã sao chép",
      description: "Thông tin bot đã được sao chép để chia sẻ",
    });
  };

  const getCompletionReasonText = (reason: string) => {
    switch (reason) {
      case 'manual_stop':
        return 'Dừng thủ công';
      case 'cycle_completed':
        return 'Hoàn tất chu kỳ';
      default:
        return 'Đã hoàn thành';
    }
  };

  const getCompletionReasonColor = (reason: string) => {
    switch (reason) {
      case 'manual_stop':
        return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      case 'cycle_completed':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      default:
        return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
    }
  };

  if (isLoading) {
    return (
      <Card className="p-6 bg-slate-950 border-slate-800">
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-slate-900 animate-pulse rounded-lg" />
          ))}
        </div>
      </Card>
    );
  }

  if (!history || history.length === 0) {
    return (
      <Card className="p-8 bg-slate-950 border-slate-800">
        <div className="text-center text-slate-500">
          <p className="text-lg">Chưa có lịch sử bot nào</p>
          <p className="text-sm mt-2">Các bot đã hoàn thành sẽ hiển thị tại đây</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-slate-200 px-1">Lịch sử Bot</h2>
      
      <Card className="bg-slate-950 border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800">
                <th className="text-left py-4 px-6 text-sm font-medium text-slate-400">Tên bot</th>
                <th className="text-left py-4 px-4 text-sm font-medium text-slate-400">Số tiền đầu tư</th>
                <th className="text-left py-4 px-4 text-sm font-medium text-slate-400">Tổng PNL</th>
                <th className="text-left py-4 px-4 text-sm font-medium text-slate-400">Tỷ lệ PNL</th>
                <th className="text-left py-4 px-4 text-sm font-medium text-slate-400">PNL từ chênh lệch giá</th>
                <th className="text-left py-4 px-4 text-sm font-medium text-slate-400">Chu kỳ đã hoàn tất</th>
                <th className="text-right py-4 px-6 text-sm font-medium text-slate-400">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {history.map((bot) => {
                const totalInvested = parseFloat(bot.totalInvested);
                const finalValue = parseFloat(bot.finalValue);
                const profitLoss = finalValue - totalInvested;
                const profitLossPercent = parseFloat(bot.profitLossPercent);
                const isProfit = profitLoss > 0;

                return (
                  <tr 
                    key={bot.id} 
                    className="border-b border-slate-800 hover:bg-slate-900/50 transition-colors"
                    data-testid={`history-row-${bot.id}`}
                  >
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-semibold">
                          {bot.tokenSymbol.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-slate-200" data-testid={`text-bot-name-${bot.id}`}>
                            {bot.botName}
                          </p>
                          <Badge 
                            variant="outline" 
                            className={`mt-1 text-xs ${getCompletionReasonColor(bot.completionReason)}`}
                            data-testid={`badge-reason-${bot.id}`}
                          >
                            {getCompletionReasonText(bot.completionReason)}
                          </Badge>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-slate-300 font-medium" data-testid={`text-invested-${bot.id}`}>
                        ${totalInvested.toFixed(2)}
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <p 
                        className={`font-semibold ${isProfit ? 'text-green-400' : 'text-red-400'}`}
                        data-testid={`text-pnl-${bot.id}`}
                      >
                        {isProfit ? '+' : ''}{profitLoss.toFixed(2)} USDT
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <p 
                        className={`font-semibold ${isProfit ? 'text-green-400' : 'text-red-400'}`}
                        data-testid={`text-pnl-percent-${bot.id}`}
                      >
                        {isProfit ? '+' : ''}{profitLossPercent.toFixed(2)}%
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-slate-400 text-sm" data-testid={`text-price-diff-${bot.id}`}>
                        {finalValue.toFixed(2)} USDT ({profitLossPercent > 0 ? '+' : ''}{profitLossPercent.toFixed(2)}%)
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-slate-300" data-testid={`text-cycles-${bot.id}`}>
                        {bot.cyclesCompleted || 0}
                      </p>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-300"
                          onClick={() => setSelectedBotId(bot.botId)}
                          data-testid={`button-detail-${bot.id}`}
                        >
                          Chi tiết
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-400 hover:text-slate-200"
                          onClick={() => handleCopyBotId(bot.botId)}
                          data-testid={`button-copy-${bot.id}`}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-400 hover:text-slate-200"
                          onClick={() => handleShare(bot)}
                          data-testid={`button-share-${bot.id}`}
                        >
                          <Share2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <BotDetailModal 
        botId={selectedBotId} 
        onClose={() => setSelectedBotId(null)} 
      />
    </div>
  );
}
