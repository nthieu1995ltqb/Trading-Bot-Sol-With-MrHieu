import { TradingBot, TradeEvent } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";

interface BotStatusProps {
  bot: TradingBot;
  onBotClick?: () => void;
  onMonitorClick?: () => void;
}

export function BotStatus({ bot, onBotClick, onMonitorClick }: BotStatusProps) {
  const { data: trades = [] } = useQuery<TradeEvent[]>({
    queryKey: ['/api/bots', bot.id, 'trades'],
    refetchInterval: 10000,
  });

  const buyCount = trades.filter(t => t.eventType === 'BUY').length;
  const dcaCount = trades.filter(t => t.eventType === 'DCA').length;
  const getStatusProgress = (status: string) => {
    switch (status) {
      case "WAITING_FOR_ENTRY":
        return 10;
      case "ENTERED":
        return 30;
      case "DCA_1":
        return 50;
      case "DCA_2":
        return 70;
      case "DCA_3":
        return 90;
      case "CLOSED":
        return 100;
      default:
        return 0;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "WAITING_FOR_ENTRY":
        return "status-waiting";
      case "ENTERED":
        return "status-entered";
      case "DCA_1":
      case "DCA_2":
      case "DCA_3":
        return "status-dca";
      case "CLOSED":
        return "status-completed";
      default:
        return "bg-muted";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "WAITING_FOR_ENTRY":
        return "Đang chờ mua";
      case "ENTERED":
        return "Đã vào lệnh";
      case "DCA_1":
        return "DCA lần 1";
      case "DCA_2":
        return "DCA lần 2";
      case "DCA_3":
        return "DCA lần 3";
      case "CLOSED":
        return "Hoàn tất chu kỳ";
      default:
        return status;
    }
  };

  return (
    <div 
      className="bg-secondary rounded-lg p-3 cursor-pointer hover:bg-secondary/80 transition-colors" 
      data-testid={`bot-status-${bot.id}`}
      onClick={onBotClick}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium" data-testid={`bot-token-${bot.id}`}>
          {bot.tokenSymbol || bot.name}
        </span>
        <div className="flex gap-2 text-xs" data-testid={`bot-trades-count-${bot.id}`}>
          {buyCount > 0 && (
            <span className="text-green-600 dark:text-green-400 font-semibold">
              Buy: {buyCount}
            </span>
          )}
          {dcaCount > 0 && (
            <span className="text-blue-600 dark:text-blue-400 font-semibold">
              DCA: {dcaCount}
            </span>
          )}
        </div>
      </div>
      
      <div className="w-full bg-background rounded-full h-2 mb-2">
        <div 
          className={`h-2 rounded-full ${getStatusColor(bot.status)}`}
          style={{ width: `${getStatusProgress(bot.status)}%` }}
        ></div>
      </div>
      
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground" data-testid={`bot-status-text-${bot.id}`}>
          {getStatusText(bot.status)}
        </p>
        <Badge 
          variant={bot.isActive ? "default" : "secondary"}
          className="text-xs"
          data-testid={`bot-active-badge-${bot.id}`}
        >
          {bot.isActive ? "Hoạt động" : "Dừng"}
        </Badge>
      </div>
      
      <div className="mt-2 text-xs text-muted-foreground">
        <div className="flex justify-between">
          <span>Vốn:</span>
          <span>${bot.initialInvestment}</span>
        </div>
        <div className="flex justify-between">
          <span>Chế độ:</span>
          <span>{bot.isDemo ? "DEMO" : "Live"}</span>
        </div>
        <div className="flex justify-between" data-testid={`bot-cycle-info-${bot.id}`}>
          <span>Chu kì:</span>
          <span>
            {bot.currentCycle ?? 1}/{bot.maxRestartCycles === 999999 ? "∞" : (bot.maxRestartCycles ?? 1)}
          </span>
        </div>
      </div>
      
      {onMonitorClick && (
        <Button
          variant="outline"
          size="sm"
          className="w-full mt-3"
          onClick={(e) => {
            e.stopPropagation();
            onMonitorClick();
          }}
          data-testid={`button-monitor-${bot.id}`}
        >
          <Eye className="w-3 h-3 mr-1" />
          Theo dõi
        </Button>
      )}
    </div>
  );
}
