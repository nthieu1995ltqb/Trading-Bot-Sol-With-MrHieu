import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TradeEvent } from "@shared/schema";
import { format } from "date-fns";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface BotTradeHistoryProps {
  botId: string;
  botName: string;
}

export function BotTradeHistory({ botId, botName }: BotTradeHistoryProps) {
  const { data: trades = [], isLoading } = useQuery<TradeEvent[]>({
    queryKey: ['/api/bots', botId, 'trades'],
    refetchInterval: 10000,
  });

  const sortedTrades = [...trades].sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return timeB - timeA;
  });

  const getEventTypeDisplay = (eventType: string) => {
    switch (eventType) {
      case 'BUY':
        return { text: 'Mua', color: 'text-green-500', bgColor: 'bg-green-500/10' };
      case 'DCA':
        return { text: 'DCA', color: 'text-blue-500', bgColor: 'bg-blue-500/10' };
      case 'SELL':
        return { text: 'Bán', color: 'text-orange-500', bgColor: 'bg-orange-500/10' };
      case 'STOP':
        return { text: 'Dừng', color: 'text-gray-500', bgColor: 'bg-gray-500/10' };
      case 'COMPLETE':
        return { text: 'Hoàn tất', color: 'text-gray-500', bgColor: 'bg-gray-500/10' };
      default:
        return { text: eventType, color: 'text-gray-500', bgColor: 'bg-gray-500/10' };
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

  if (sortedTrades.length === 0) {
    return null;
  }

  return (
    <div className="border rounded-lg p-4">
      <h3 className="font-semibold mb-3" data-testid={`trade-history-title-${botId}`}>
        {botName}
      </h3>
      <div className="space-y-2">
        {sortedTrades.map((trade) => {
          const eventDisplay = getEventTypeDisplay(trade.eventType);
          
          return (
            <TradeEventItem 
              key={trade.id} 
              trade={trade} 
              eventDisplay={eventDisplay}
            />
          );
        })}
      </div>
    </div>
  );
}

interface TradeEventItemProps {
  trade: TradeEvent;
  eventDisplay: { text: string; color: string; bgColor: string };
}

function TradeEventItem({ trade, eventDisplay }: TradeEventItemProps) {
  const [isOpen, setIsOpen] = useState(false);

  const hasTradeData = trade.priceUsd != null || trade.tokenQuantity != null || trade.usdtSpent != null;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className={`rounded-lg border ${eventDisplay.bgColor}`}>
        <CollapsibleTrigger 
          className="w-full p-3 flex items-center justify-between hover:bg-secondary/50 transition-colors"
          data-testid={`trade-event-${trade.id}`}
        >
          <div className="flex items-center gap-3">
            <span className={`font-semibold ${eventDisplay.color} min-w-[60px]`}>
              {eventDisplay.text}
            </span>
            <span className="text-xs text-muted-foreground">
              {trade.timestamp ? format(new Date(trade.timestamp), 'HH:mm:ss dd/MM/yyyy') : ''}
            </span>
            {trade.note && !isOpen && (
              <span className="text-xs text-muted-foreground italic truncate max-w-[200px]">
                {trade.note}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {trade.priceUsd != null && !isOpen && (
              <span className="text-xs text-muted-foreground">
                ${parseFloat(trade.priceUsd).toFixed(6)}
              </span>
            )}
            {isOpen ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="px-3 pb-3 space-y-2 text-sm border-t pt-3 mt-1">
            {!hasTradeData && !trade.note && (
              <div className="text-muted-foreground text-center py-2" data-testid={`no-data-message-${trade.id}`}>
                Không có dữ liệu giao dịch
              </div>
            )}
            
            {trade.priceUsd != null && (
              <div className="flex justify-between" data-testid={`price-${trade.id}`}>
                <span className="text-muted-foreground">Giá:</span>
                <span className="font-medium">${parseFloat(trade.priceUsd).toFixed(6)}</span>
              </div>
            )}
            {trade.tokenQuantity != null && (
              <div className="flex justify-between" data-testid={`quantity-${trade.id}`}>
                <span className="text-muted-foreground">Số lượng token:</span>
                <span className="font-medium">{parseFloat(trade.tokenQuantity).toFixed(4)}</span>
              </div>
            )}
            {trade.usdtSpent != null && (
              <div className="flex justify-between" data-testid={`usdt-spent-${trade.id}`}>
                <span className="text-muted-foreground">USDT chi tiêu:</span>
                <span className="font-medium">${parseFloat(trade.usdtSpent).toFixed(2)}</span>
              </div>
            )}
            {trade.txHash && (
              <div className="flex justify-between" data-testid={`tx-hash-${trade.id}`}>
                <span className="text-muted-foreground">TX Hash:</span>
                <span className="font-mono text-xs truncate max-w-[200px]">{trade.txHash}</span>
              </div>
            )}
            {trade.note && (
              <div className="flex flex-col gap-1" data-testid={`note-${trade.id}`}>
                <span className="text-muted-foreground">Ghi chú:</span>
                <span className="italic text-muted-foreground">{trade.note}</span>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}
