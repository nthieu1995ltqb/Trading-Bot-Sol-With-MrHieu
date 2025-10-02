import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { BotCompletionHistory } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DollarSign, TrendingUp, Repeat, Clock, Copy, Share2, ChevronLeft, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { BotDetailModal } from "./bot-detail-modal";
import { format } from "date-fns";

type SortOption = 'time_desc' | 'time_asc' | 'pnl_desc' | 'pnl_asc' | 'name_asc' | 'name_desc';

export function BotHistory() {
  const { toast } = useToast();
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('time_desc');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const { data: history, isLoading } = useQuery<BotCompletionHistory[]>({
    queryKey: ['/api/bots/completion-history'],
  });

  const { sortedHistory, totalPages } = useMemo(() => {
    if (!history) return { sortedHistory: [], totalPages: 0 };
    
    let sorted = [...history];
    switch (sortBy) {
      case 'time_desc':
        sorted.sort((a, b) => {
          const dateA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
          const dateB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
          return dateB - dateA;
        });
        break;
      case 'time_asc':
        sorted.sort((a, b) => {
          const dateA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
          const dateB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
          return dateA - dateB;
        });
        break;
      case 'pnl_desc':
        sorted.sort((a, b) => parseFloat(b.profitLossPercent) - parseFloat(a.profitLossPercent));
        break;
      case 'pnl_asc':
        sorted.sort((a, b) => parseFloat(a.profitLossPercent) - parseFloat(b.profitLossPercent));
        break;
      case 'name_asc':
        sorted.sort((a, b) => a.botName.localeCompare(b.botName, 'vi'));
        break;
      case 'name_desc':
        sorted.sort((a, b) => b.botName.localeCompare(a.botName, 'vi'));
        break;
    }
    
    const total = Math.ceil(sorted.length / itemsPerPage);
    return { sortedHistory: sorted, totalPages: total };
  }, [history, sortBy]);

  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  const paginatedHistory = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return sortedHistory.slice(startIndex, endIndex);
  }, [sortedHistory, currentPage]);

  const handleSortChange = (value: SortOption) => {
    setSortBy(value);
    setCurrentPage(1);
  };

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
        return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      case 'cycle_completed':
        return 'bg-green-500/20 text-green-400 border-green-500/30';
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
  };

  const formatDateTime = (date: Date | string | null | undefined) => {
    if (!date) return 'N/A';
    try {
      return format(new Date(date), 'dd/MM/yyyy HH:mm');
    } catch {
      return 'N/A';
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="h-20 bg-gray-900/50 border-gray-800 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!history || history.length === 0) {
    return (
      <Card className="p-8 bg-gray-900/50 border-gray-800">
        <div className="text-center text-gray-500">
          <p className="text-lg">Chưa có lịch sử bot nào</p>
          <p className="text-sm mt-2">Các bot đã hoàn thành sẽ hiển thị tại đây</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header with Sort Controls */}
      <div className="flex items-center justify-between px-1">
        <div className="text-sm text-gray-400">
          <span className="text-white font-semibold">{history.length}</span> bot đã hoàn thành
        </div>
        
        <Select value={sortBy} onValueChange={handleSortChange}>
          <SelectTrigger 
            className="w-[160px] h-8 bg-gray-900 border-gray-700 text-xs"
            data-testid="select-sort"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-gray-900 border-gray-700">
            <SelectItem value="time_desc">Mới nhất</SelectItem>
            <SelectItem value="time_asc">Cũ nhất</SelectItem>
            <SelectItem value="pnl_desc">PNL cao</SelectItem>
            <SelectItem value="pnl_asc">PNL thấp</SelectItem>
            <SelectItem value="name_asc">Tên A→Z</SelectItem>
            <SelectItem value="name_desc">Tên Z→A</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      {/* Bot History Cards */}
      <div className="space-y-2">
        {paginatedHistory.map((bot) => {
          const totalInvested = parseFloat(bot.totalInvested);
          const finalValue = parseFloat(bot.finalValue);
          const profitLoss = finalValue - totalInvested;
          const profitLossPercent = parseFloat(bot.profitLossPercent);
          const isProfit = profitLoss > 0;

          return (
            <Card 
              key={bot.id}
              className="bg-gray-900/50 border-gray-800 hover:bg-gray-900/70 transition-all p-3"
              data-testid={`history-row-${bot.id}`}
            >
              {/* Row 1: Avatar + Name + Reason Badge + Actions */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                    {bot.tokenSymbol.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-white text-sm truncate" data-testid={`text-bot-name-${bot.id}`}>
                        {bot.botName}
                      </h3>
                      <Badge 
                        variant="outline" 
                        className={`text-[10px] px-1.5 py-0 h-5 ${getCompletionReasonColor(bot.completionReason)}`}
                        data-testid={`badge-reason-${bot.id}`}
                      >
                        {getCompletionReasonText(bot.completionReason)}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 truncate">{bot.tokenSymbol}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20 text-purple-400"
                    onClick={() => setSelectedBotId(bot.botId)}
                    data-testid={`button-detail-${bot.id}`}
                  >
                    Chi tiết
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-gray-400 hover:text-gray-200 hover:bg-gray-800"
                    onClick={() => handleCopyBotId(bot.botId)}
                    data-testid={`button-copy-${bot.id}`}
                    title="Sao chép ID"
                    aria-label="Sao chép ID"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-gray-400 hover:text-gray-200 hover:bg-gray-800"
                    onClick={() => handleShare(bot)}
                    data-testid={`button-share-${bot.id}`}
                    title="Chia sẻ"
                    aria-label="Chia sẻ"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Row 2: Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs">
                {/* Invested */}
                <div className="flex items-center gap-1.5" data-testid={`text-invested-${bot.id}`}>
                  <DollarSign className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-500 leading-tight">Vốn</p>
                    <p className="text-white font-medium truncate">${totalInvested.toFixed(2)}</p>
                  </div>
                </div>

                {/* PNL USDT */}
                <div className="flex items-center gap-1.5" data-testid={`text-pnl-${bot.id}`}>
                  <DollarSign className={`h-3.5 w-3.5 flex-shrink-0 ${isProfit ? 'text-green-500' : 'text-red-500'}`} />
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-500 leading-tight">Lãi/Lỗ</p>
                    <p className={`font-bold truncate ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
                      {isProfit ? '+' : ''}{profitLoss.toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* PNL % */}
                <div className="flex items-center gap-1.5" data-testid={`text-pnl-percent-${bot.id}`}>
                  <TrendingUp className={`h-3.5 w-3.5 flex-shrink-0 ${isProfit ? 'text-green-500' : 'text-red-500'}`} />
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-500 leading-tight">PNL%</p>
                    <p className={`font-bold truncate ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
                      {isProfit ? '+' : ''}{profitLossPercent.toFixed(2)}%
                    </p>
                  </div>
                </div>

                {/* Cycles */}
                <div className="flex items-center gap-1.5" data-testid={`text-cycles-${bot.id}`}>
                  <Repeat className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-500 leading-tight">Chu kỳ</p>
                    <p className="text-gray-300 font-medium truncate">{bot.cyclesCompleted || 0}</p>
                  </div>
                </div>

                {/* Start Time */}
                <div className="flex items-center gap-1.5" data-testid={`text-started-${bot.id}`}>
                  <Clock className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-500 leading-tight">Bắt đầu</p>
                    <p className="text-gray-400 truncate text-[11px]">{formatDateTime(bot.startedAt)}</p>
                  </div>
                </div>

                {/* Completed Time */}
                <div className="flex items-center gap-1.5" data-testid={`text-completed-${bot.id}`}>
                  <Clock className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-500 leading-tight">Kết thúc</p>
                    <p className="text-gray-400 truncate text-[11px]">{formatDateTime(bot.completedAt)}</p>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <Card className="bg-gray-900/50 border-gray-800 p-3">
          <div className="flex items-center justify-between">
            <div className="text-xs text-gray-400">
              Trang {currentPage} / {totalPages} ({sortedHistory.length} bot)
            </div>
            
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs bg-gray-900 border-gray-700 text-gray-300 disabled:opacity-50"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                data-testid="button-prev-page"
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-0.5" />
                Trước
              </Button>
              
              <div className="flex gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                  if (
                    page === 1 || 
                    page === totalPages || 
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <Button
                        key={page}
                        variant={page === currentPage ? "default" : "outline"}
                        size="sm"
                        className={`h-7 min-w-[28px] px-2 text-xs ${
                          page === currentPage 
                            ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                            : 'bg-gray-900 border-gray-700 text-gray-300'
                        }`}
                        onClick={() => setCurrentPage(page)}
                        data-testid={`button-page-${page}`}
                      >
                        {page}
                      </Button>
                    );
                  } else if (
                    page === currentPage - 2 || 
                    page === currentPage + 2
                  ) {
                    return <span key={page} className="text-gray-500 px-1 text-xs">...</span>;
                  }
                  return null;
                })}
              </div>
              
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs bg-gray-900 border-gray-700 text-gray-300 disabled:opacity-50"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                data-testid="button-next-page"
              >
                Sau
                <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <BotDetailModal 
        botId={selectedBotId} 
        onClose={() => setSelectedBotId(null)} 
      />
    </div>
  );
}
