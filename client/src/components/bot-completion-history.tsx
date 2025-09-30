import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { BotCompletionHistory as CompletionHistory } from "@shared/schema";

export function BotCompletionHistory() {
  const { data: completionHistory = [], isLoading } = useQuery<CompletionHistory[]>({
    queryKey: ["/api/bots/completion-history"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Lịch sử bot hoàn tất</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground" data-testid="status-loading-completion-history">
            Đang tải...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (completionHistory.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Lịch sử bot hoàn tất</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8" data-testid="status-empty-completion-history">
            <i className="fas fa-chart-line text-4xl text-muted-foreground mb-4"></i>
            <h3 className="text-lg font-semibold mb-2">Chưa có bot nào hoàn tất</h3>
            <p className="text-muted-foreground">
              Bot chốt lời/cắt lỗ sẽ hiển thị ở đây
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lịch sử bot hoàn tất</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-3 px-4 font-semibold text-sm text-muted-foreground">
                  Tên Bot
                </th>
                <th className="text-left py-3 px-4 font-semibold text-sm text-muted-foreground">
                  Token
                </th>
                <th className="text-right py-3 px-4 font-semibold text-sm text-muted-foreground">
                  Lời/Lỗ
                </th>
                <th className="text-right py-3 px-4 font-semibold text-sm text-muted-foreground">
                  Thời gian
                </th>
              </tr>
            </thead>
            <tbody>
              {completionHistory.map((record) => {
                const profitLoss = parseFloat(record.profitLossPercent);
                const isProfit = profitLoss >= 0;
                
                return (
                  <tr
                    key={record.id}
                    className="border-b border-border hover:bg-secondary/50 transition-colors"
                    data-testid={`row-completion-${record.id}`}
                  >
                    <td className="py-4 px-4" data-testid={`text-bot-name-${record.id}`}>
                      <div className="font-medium">{record.botName}</div>
                    </td>
                    <td className="py-4 px-4" data-testid={`text-token-name-${record.id}`}>
                      <div className="text-muted-foreground">{record.tokenSymbol}</div>
                    </td>
                    <td className="py-4 px-4 text-right" data-testid={`text-profit-loss-${record.id}`}>
                      <Badge
                        variant={isProfit ? "default" : "destructive"}
                        className={isProfit ? "bg-green-500 hover:bg-green-600" : ""}
                      >
                        {isProfit ? "+" : ""}{profitLoss.toFixed(2)}%
                      </Badge>
                    </td>
                    <td className="py-4 px-4 text-right text-sm text-muted-foreground" data-testid={`text-completed-at-${record.id}`}>
                      {record.completedAt ? format(new Date(record.completedAt), "dd/MM/yyyy HH:mm", { locale: vi }) : "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
