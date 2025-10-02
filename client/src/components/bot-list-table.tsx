import { useState } from 'react';
import { TradingBot } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Eye, BarChart3, ArrowUpDown, ArrowUp, ArrowDown, StopCircle } from 'lucide-react';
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

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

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

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="h-4 w-4 text-gray-500" />;
    return sortDirection === 'asc' ? 
      <ArrowUp className="h-4 w-4 text-blue-400" /> : 
      <ArrowDown className="h-4 w-4 text-blue-400" />;
  };

  const getStatusBadge = (bot: BotWithPnl) => {
    const statusMap: Record<string, { label: string; className: string }> = {
      'WAITING_FOR_ENTRY': { label: 'Đang chờ lệnh', className: 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30' },
      'ENTERED': { label: 'Đã vào lệnh', className: 'bg-green-500/20 text-green-500 border-green-500/30' },
      'CLOSED': { label: 'Đã đóng', className: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
    };
    
    const status = statusMap[bot.status] || statusMap['WAITING_FOR_ENTRY'];
    return <Badge variant="outline" className={status.className}>{status.label}</Badge>;
  };

  return (
    <div className="space-y-4">
      {/* Filters and Sorting */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-400">
          Tổng số bot: <span className="text-white font-semibold">{bots.length}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400">Sắp xếp:</span>
          <Select value={sortField} onValueChange={(value) => setSortField(value as SortField)}>
            <SelectTrigger className="w-[180px] bg-gray-900 border-gray-700" data-testid="select-sort-field">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Tên A→Z</SelectItem>
              <SelectItem value="pnl">PNL%</SelectItem>
              <SelectItem value="createdAt">Thời gian tạo</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')}
            className="bg-gray-900 border-gray-700 hover:bg-gray-800"
            data-testid="button-toggle-sort-direction"
          >
            {sortDirection === 'asc' ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="border border-gray-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-900/50">
              <tr>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-300">
                  <button 
                    onClick={() => handleSort('name')}
                    className="flex items-center gap-2 hover:text-white transition-colors"
                    data-testid="button-sort-name"
                  >
                    Tên Bot
                    <SortIcon field="name" />
                  </button>
                </th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-300">
                  Trạng thái
                </th>
                <th className="text-right py-3 px-4 text-sm font-semibold text-gray-300">
                  Vốn
                </th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-300">
                  Chế độ
                </th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-300">
                  Chu kỳ
                </th>
                <th className="text-right py-3 px-4 text-sm font-semibold text-gray-300">
                  <button 
                    onClick={() => handleSort('pnl')}
                    className="flex items-center gap-2 hover:text-white transition-colors ml-auto"
                    data-testid="button-sort-pnl"
                  >
                    PNL%
                    <SortIcon field="pnl" />
                  </button>
                </th>
                <th className="text-right py-3 px-4 text-sm font-semibold text-gray-300">
                  Lợi nhuận
                </th>
                <th className="text-center py-3 px-4 text-sm font-semibold text-gray-300">
                  Hành động
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {sortedBots.map((bot) => (
                <tr 
                  key={bot.id} 
                  className="hover:bg-gray-900/30 transition-colors"
                  data-testid={`row-bot-${bot.id}`}
                >
                  <td className="py-3 px-4">
                    <div>
                      <div className="font-semibold text-white" data-testid={`text-bot-name-${bot.id}`}>
                        {bot.name}
                      </div>
                      <div className="text-xs text-gray-500">
                        {bot.tokenSymbol || 'N/A'}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center" data-testid={`badge-status-${bot.id}`}>
                    {getStatusBadge(bot)}
                  </td>
                  <td className="py-3 px-4 text-right" data-testid={`text-invested-${bot.id}`}>
                    <span className="font-semibold text-white">
                      ${bot.totalInvested.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center" data-testid={`badge-mode-${bot.id}`}>
                    <Badge 
                      variant="outline" 
                      className={bot.isDemo 
                        ? 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30' 
                        : 'bg-green-500/20 text-green-500 border-green-500/30'
                      }
                    >
                      {bot.isDemo ? 'DEMO' : 'LIVE'}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-center text-sm text-gray-300" data-testid={`text-cycle-${bot.id}`}>
                    {bot.currentCycle}/{bot.maxRestartCycles === 999999 ? '∞' : bot.maxRestartCycles}
                  </td>
                  <td className="py-3 px-4 text-right" data-testid={`text-pnl-${bot.id}`}>
                    <span className={`font-bold ${bot.pnlPercent >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {bot.pnlPercent >= 0 ? '+' : ''}{bot.pnlPercent.toFixed(2)}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right" data-testid={`text-profit-${bot.id}`}>
                    <span className={`font-bold ${bot.profitUsdt >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {bot.profitUsdt >= 0 ? '+' : ''}${bot.profitUsdt.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-2">
                      {bot.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => stopBotMutation.mutate(bot.id)}
                          disabled={stopBotMutation.isPending}
                          className="bg-red-500/10 border-red-500/30 hover:bg-red-500/20 text-red-400"
                          data-testid={`button-stop-${bot.id}`}
                        >
                          <StopCircle className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onMonitorClick(bot.id)}
                        className="bg-blue-500/10 border-blue-500/30 hover:bg-blue-500/20 text-blue-400"
                        data-testid={`button-monitor-${bot.id}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onBotClick(bot.id)}
                        className="bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20 text-purple-400"
                        data-testid={`button-details-${bot.id}`}
                      >
                        <BarChart3 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {sortedBots.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <p>Chưa có bot nào đang hoạt động</p>
          <p className="text-xs mt-2">Tạo bot mới từ sidebar để bắt đầu</p>
        </div>
      )}
    </div>
  );
}
