import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { BotCompletionHistory } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Info, Copy, Share2, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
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

  // Sort and paginate data
  const { sortedHistory, totalPages } = useMemo(() => {
    if (!history) return { sortedHistory: [], totalPages: 0 };
    
    // Sort
    let sorted = [...history];
    switch (sortBy) {
      case 'time_desc':
        sorted.sort((a, b) => {
          const dateA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
          const dateB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
          return dateB - dateA; // Mới nhất trước
        });
        break;
      case 'time_asc':
        sorted.sort((a, b) => {
          const dateA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
          const dateB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
          return dateA - dateB; // Cũ nhất trước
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
    
    // Calculate pagination
    const total = Math.ceil(sorted.length / itemsPerPage);
    
    return { sortedHistory: sorted, totalPages: total };
  }, [history, sortBy]);

  // Clamp current page when data changes (prevent empty table if data shrinks)
  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Get current page items
  const paginatedHistory = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return sortedHistory.slice(startIndex, endIndex);
  }, [sortedHistory, currentPage]);

  // Reset to page 1 when sort changes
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
        return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      case 'cycle_completed':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      default:
        return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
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
      {/* Header with Sort Controls */}
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xl font-semibold text-slate-200">
          Lịch sử Bot ({history.length})
        </h2>
        
        <div className="flex items-center gap-2">
          <ArrowUpDown className="w-4 h-4 text-slate-400" />
          <Select value={sortBy} onValueChange={handleSortChange}>
            <SelectTrigger 
              className="w-[200px] bg-slate-900 border-slate-700 text-slate-300"
              data-testid="select-sort"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-900 border-slate-700">
              <SelectItem value="time_desc">Mới nhất trước</SelectItem>
              <SelectItem value="time_asc">Cũ nhất trước</SelectItem>
              <SelectItem value="pnl_desc">PNL cao nhất</SelectItem>
              <SelectItem value="pnl_asc">PNL thấp nhất</SelectItem>
              <SelectItem value="name_asc">Tên A → Z</SelectItem>
              <SelectItem value="name_desc">Tên Z → A</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      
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
                <th className="text-left py-4 px-4 text-sm font-medium text-slate-400">Thời gian bắt đầu</th>
                <th className="text-left py-4 px-4 text-sm font-medium text-slate-400">Thời gian hoàn thành</th>
                <th className="text-right py-4 px-6 text-sm font-medium text-slate-400">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {paginatedHistory.map((bot) => {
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
                    <td className="py-4 px-4">
                      <p className="text-slate-400 text-sm" data-testid={`text-started-${bot.id}`}>
                        {formatDateTime(bot.startedAt)}
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-slate-400 text-sm" data-testid={`text-completed-${bot.id}`}>
                        {formatDateTime(bot.completedAt)}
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
        
        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="border-t border-slate-800 px-6 py-4 flex items-center justify-between">
            <div className="text-sm text-slate-400">
              Trang {currentPage} / {totalPages} ({sortedHistory.length} bot)
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="bg-slate-900 border-slate-700 text-slate-300 disabled:opacity-50"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                data-testid="button-prev-page"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Trước
              </Button>
              
              <div className="flex gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                  // Show first, last, current, and adjacent pages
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
                        className={`min-w-[40px] ${
                          page === currentPage 
                            ? 'bg-blue-600 hover:bg-blue-700 text-white' 
                            : 'bg-slate-900 border-slate-700 text-slate-300'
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
                    return <span key={page} className="text-slate-500 px-2">...</span>;
                  }
                  return null;
                })}
              </div>
              
              <Button
                variant="outline"
                size="sm"
                className="bg-slate-900 border-slate-700 text-slate-300 disabled:opacity-50"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                data-testid="button-next-page"
              >
                Sau
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <BotDetailModal 
        botId={selectedBotId} 
        onClose={() => setSelectedBotId(null)} 
      />
    </div>
  );
}
