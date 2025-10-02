import { useState } from 'react';
import { TradingBot } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Eye, BarChart3, StopCircle, DollarSign, TrendingUp, Repeat, Coins } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

export type BotWithPnl = TradingBot & {
  pnlPercent: number;
  profitUsdt: number;
  totalInvested: number;
};

type SortField = 'name' | 'pnl' | 'createdAt';
type SortDirection = 'asc' | 'desc';

interface BotListTableProps {
  bots: BotWithPnl[];
  onBotClick: (botId: string) => void;
  onMonitorClick: (botId: string) => void;
}

export function BotListTable({ bots, onBotClick, onMonitorClick }: BotListTableProps) {
  const { toast } = useToast();
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  
  const stopBotMutation = useMutation({
    mutationFn: async (botId: string) => {
      return await apiRequest('POST', `/api/bots/${botId}/stop-manual`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/completion-history'] });
      toast({
        title: "Bot đã dừng",
        description: "Bot đã được dừng và lưu vào lịch sử",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Lỗi",
        description: error.message || "Không thể dừng bot",
        variant: "destructive",
      });
    },
  });

  const sortedBots = [...bots].sort((a, b) => {
    let comparison = 0;
    
    switch (sortField) {
      case 'name':
        comparison = a.name.localeCompare(b.name);
        break;
      case 'pnl':
        comparison = a.pnlPercent - b.pnlPercent;
        break;
      case 'createdAt':
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        comparison = dateA - dateB;
        break;
    }
    
    return sortDirection === 'asc' ? comparison : -comparison;
  });

  const getStatusBadge = (bot: BotWithPnl) => {
    const statusMap: Record<string, { label: string; className: string }> = {
      'WAITING_FOR_ENTRY': { label: 'Chờ lệnh', className: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
      'ENTERED': { label: 'Đã vào', className: 'bg-green-500/20 text-green-400 border-green-500/30' },
      'CLOSED': { label: 'Đóng', className: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
    };
    
    const status = statusMap[bot.status] || statusMap['WAITING_FOR_ENTRY'];
    return <Badge variant="outline" className={`text-xs ${status.className}`}>{status.label}</Badge>;
  };

  return (
    <div className="space-y-3">
      {/* Header with Sort Controls */}
      <div className="flex items-center justify-between px-1">
        <div className="text-sm text-gray-400">
          <span className="text-white font-semibold">{bots.length}</span> bot đang hoạt động
        </div>
        <div className="flex items-center gap-2">
          <Select value={`${sortField}-${sortDirection}`} onValueChange={(value) => {
            const [field, dir] = value.split('-') as [SortField, SortDirection];
            setSortField(field);
            setSortDirection(dir);
          }}>
            <SelectTrigger className="w-[160px] h-8 bg-gray-900 border-gray-700 text-xs" data-testid="select-sort-field">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-gray-900 border-gray-700">
              <SelectItem value="createdAt-desc">Mới nhất</SelectItem>
              <SelectItem value="createdAt-asc">Cũ nhất</SelectItem>
              <SelectItem value="pnl-desc">PNL cao</SelectItem>
              <SelectItem value="pnl-asc">PNL thấp</SelectItem>
              <SelectItem value="name-asc">Tên A→Z</SelectItem>
              <SelectItem value="name-desc">Tên Z→A</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bot Cards */}
      <div className="space-y-2">
        {sortedBots.map((bot) => (
          <Card 
            key={bot.id}
            className="bg-gray-900/50 border-gray-800 hover:bg-gray-900/70 transition-all p-3"
            data-testid={`row-bot-${bot.id}`}
          >
            {/* Row 1: Avatar + Name + Status + Actions */}
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                  {bot.tokenSymbol?.charAt(0) || bot.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-white text-sm truncate" data-testid={`text-bot-name-${bot.id}`}>
                      {bot.name}
                    </h3>
                    {getStatusBadge(bot)}
                  </div>
                  <p className="text-xs text-gray-500 truncate">{bot.tokenSymbol || 'N/A'}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {bot.isActive && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => stopBotMutation.mutate(bot.id)}
                    disabled={stopBotMutation.isPending}
                    className="h-7 px-2 bg-red-500/10 border-red-500/30 hover:bg-red-500/20 text-red-400"
                    data-testid={`button-stop-${bot.id}`}
                    title="Dừng bot"
                    aria-label="Dừng bot"
                  >
                    <StopCircle className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onMonitorClick(bot.id)}
                  className="h-7 px-2 bg-blue-500/10 border-blue-500/30 hover:bg-blue-500/20 text-blue-400"
                  data-testid={`button-monitor-${bot.id}`}
                  title="Theo dõi"
                  aria-label="Theo dõi"
                >
                  <Eye className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onBotClick(bot.id)}
                  className="h-7 px-2 bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20 text-purple-400"
                  data-testid={`button-details-${bot.id}`}
                  title="Chi tiết"
                  aria-label="Xem chi tiết"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* Row 2: Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 text-xs">
              {/* Mode */}
              <div className="flex items-center gap-1.5" data-testid={`badge-mode-${bot.id}`}>
                <Coins className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                <Badge 
                  variant="outline" 
                  className={`text-[10px] px-1.5 py-0 h-5 ${bot.isDemo 
                    ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' 
                    : 'bg-green-500/20 text-green-400 border-green-500/30'
                  }`}
                >
                  {bot.isDemo ? 'DEMO' : 'LIVE'}
                </Badge>
              </div>

              {/* Invested */}
              <div className="flex items-center gap-1.5" data-testid={`text-invested-${bot.id}`}>
                <DollarSign className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] text-gray-500 leading-tight">Vốn</p>
                  <p className="text-white font-medium truncate">${bot.totalInvested.toFixed(2)}</p>
                </div>
              </div>

              {/* Cycle */}
              <div className="flex items-center gap-1.5" data-testid={`text-cycle-${bot.id}`}>
                <Repeat className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] text-gray-500 leading-tight">Chu kỳ</p>
                  <p className="text-gray-300 font-medium truncate">
                    {bot.currentCycle}/{bot.maxRestartCycles === 999999 ? '∞' : bot.maxRestartCycles}
                  </p>
                </div>
              </div>

              {/* PNL % */}
              <div className="flex items-center gap-1.5" data-testid={`text-pnl-${bot.id}`}>
                <TrendingUp className={`h-3.5 w-3.5 flex-shrink-0 ${bot.pnlPercent >= 0 ? 'text-green-500' : 'text-red-500'}`} />
                <div className="min-w-0">
                  <p className="text-[10px] text-gray-500 leading-tight">PNL%</p>
                  <p className={`font-bold truncate ${bot.pnlPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {bot.pnlPercent >= 0 ? '+' : ''}{bot.pnlPercent.toFixed(2)}%
                  </p>
                </div>
              </div>

              {/* Profit */}
              <div className="flex items-center gap-1.5" data-testid={`text-profit-${bot.id}`}>
                <DollarSign className={`h-3.5 w-3.5 flex-shrink-0 ${bot.profitUsdt >= 0 ? 'text-green-500' : 'text-red-500'}`} />
                <div className="min-w-0">
                  <p className="text-[10px] text-gray-500 leading-tight">Lời/Lỗ</p>
                  <p className={`font-bold truncate ${bot.profitUsdt >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {bot.profitUsdt >= 0 ? '+' : ''}${bot.profitUsdt.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {sortedBots.length === 0 && (
        <Card className="p-8 bg-gray-900/50 border-gray-800">
          <div className="text-center text-gray-500">
            <p>Chưa có bot nào đang hoạt động</p>
            <p className="text-xs mt-2">Tạo bot mới từ sidebar để bắt đầu</p>
          </div>
        </Card>
      )}
    </div>
  );
}
