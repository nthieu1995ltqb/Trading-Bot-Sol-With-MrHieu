import { useQuery } from "@tanstack/react-query";
import { TradeEvent } from "@shared/schema";
import { format } from "date-fns";

interface BotTradeHistoryProps {
  botId: string;
  botName: string;
}

export function BotTradeHistory({ botId, botName }: BotTradeHistoryProps) {
  const { data: trades = [], isLoading } = useQuery<TradeEvent[]>({
    queryKey: ['/api/bots', botId, 'trades'],
    refetchInterval: 10000,
  });

  const getEventTypeDisplay = (eventType: string) => {
    switch (eventType) {
      case 'BUY':
        return { text: 'Mua', color: 'text-green-500' };
      case 'DCA':
        return { text: 'DCA', color: 'text-blue-500' };
      case 'SELL':
        return { text: 'Bán', color: 'text-orange-500' };
      case 'STOP':
        return { text: 'Dừng', color: 'text-gray-500' };
      default:
        return { text: eventType, color: 'text-gray-500' };
    }
  };

  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-4 bg-secondary rounded w-1/4 mb-2"></div>
        <div className="h-20 bg-secondary rounded"></div>
      </div>
    );
  }

  if (trades.length === 0) {
    return null;
  }

  return (
    <div className="border rounded-lg p-4">
      <h3 className="font-semibold mb-3" data-testid={`trade-history-title-${botId}`}>
        {botName}
      </h3>
      <div className="space-y-2">
        {trades.map((trade) => {
          const eventDisplay = getEventTypeDisplay(trade.eventType);
          
          return (
            <div
              key={trade.id}
              className="flex items-center justify-between p-3 bg-secondary rounded-lg text-sm"
              data-testid={`trade-event-${trade.id}`}
            >
              <div className="flex items-center space-x-4">
                <span className={`font-semibold ${eventDisplay.color}`}>
                  {eventDisplay.text}
                </span>
                {trade.priceUsd && (
                  <span className="text-muted-foreground">
                    @ ${parseFloat(trade.priceUsd).toFixed(6)}
                  </span>
                )}
                {trade.tokenQuantity && (
                  <span className="text-muted-foreground">
                    {parseFloat(trade.tokenQuantity).toFixed(4)} tokens
                  </span>
                )}
                {trade.note && (
                  <span className="text-muted-foreground italic">
                    {trade.note}
                  </span>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                {trade.timestamp ? format(new Date(trade.timestamp), 'HH:mm:ss dd/MM') : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
