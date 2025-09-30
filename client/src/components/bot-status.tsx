import { TradingBot } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface BotStatusProps {
  bot: TradingBot;
}

export function BotStatus({ bot }: BotStatusProps) {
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

  // Mock P&L calculation for demo
  const mockPnl = Math.random() * 40 - 20; // Random between -20% and +20%

  return (
    <div className="bg-secondary rounded-lg p-3" data-testid={`bot-status-${bot.id}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium" data-testid={`bot-token-${bot.id}`}>
          {bot.tokenSymbol || bot.name}
        </span>
        <span 
          className={`text-xs font-semibold ${
            mockPnl >= 0 ? "trading-green" : "trading-red"
          }`}
          data-testid={`bot-pnl-${bot.id}`}
        >
          {mockPnl >= 0 ? "+" : ""}{mockPnl.toFixed(1)}%
        </span>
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
      </div>
    </div>
  );
}
