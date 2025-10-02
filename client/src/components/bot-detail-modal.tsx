import { useState, useEffect, Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from "lucide-react";
import { format, formatDistanceToNowStrict } from "date-fns";
import { vi } from "date-fns/locale";

interface BotDetailModalProps {
  botId: string | null;
  onClose: () => void;
}

interface DcaOrder {
  usdtSpent: string;
  priceUsd: string | null;
  timestamp: string | null;
  tokenQuantity: string;
}

interface BotDetails {
  bot: any;
  currentStats: {
    pnlPercent: string;
    investedAmount: string;
    currentCycle: string;
    dcaCount: string;
    currentPrice: string;
    avgPrice: string;
    totalTokens: string;
  };
  cycleHistory: Array<{
    cycleNumber: number;
    entryPrice: string | null;
    sellPrice: string | null;
    dcaOrders: DcaOrder[];
    dcaCount: number;
    totalInvested: number;
    pnlPercent: number;
    isCompleted: boolean;
    isCurrentCycle: boolean;
    hasSell: boolean;
    status: 'running' | 'completed';
    timestamp: string | null;
  }>;
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCycles: number;
    pageSize: number;
  };
}

export function BotDetailModal({ botId, onClose }: BotDetailModalProps) {
  const [page, setPage] = useState(1);
  const [expandedCycles, setExpandedCycles] = useState<Set<number>>(new Set());

  // Reset page to 1 when opening a new bot
  useEffect(() => {
    if (botId) {
      setPage(1);
      setExpandedCycles(new Set());
    }
  }, [botId]);

  const toggleCycleExpand = (cycleNumber: number) => {
    setExpandedCycles(prev => {
      const newSet = new Set(prev);
      if (newSet.has(cycleNumber)) {
        newSet.delete(cycleNumber);
      } else {
        newSet.add(cycleNumber);
      }
      return newSet;
    });
  };

  const { data: details, isLoading } = useQuery<BotDetails>({
    queryKey: ['/api/bots', botId, 'details', page],
    queryFn: async () => {
      const response = await fetch(`/api/bots/${botId}/details?page=${page}`);
      if (!response.ok) throw new Error('Failed to fetch bot details');
      return response.json();
    },
    enabled: !!botId,
    refetchInterval: 3000, // Auto-refresh every 3 seconds for real-time updates
  });

  if (!botId) return null;

  const formatRunningTime = (createdAt: string) => {
    try {
      const now = new Date();
      const created = new Date(createdAt);
      const diffMs = now.getTime() - created.getTime();
      
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      
      const parts: string[] = [];
      if (days > 0) parts.push(`${days} ngày`);
      if (hours > 0) parts.push(`${hours} giờ`);
      if (minutes > 0) parts.push(`${minutes} phút`);
      
      return parts.length > 0 ? parts.join(' ') : 'Vừa tạo';
    } catch {
      return 'N/A';
    }
  };

  const formatDate = (dateString: string) => {
    try {
      return format(new Date(dateString), 'dd-MM-yyyy HH:mm:ss', { locale: vi });
    } catch {
      return 'N/A';
    }
  };

  return (
    <Dialog open={!!botId} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="modal-bot-details">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold" data-testid="modal-title">
            {details?.bot?.tokenSymbol || details?.bot?.name || 'Chi tiết Bot'}
            <span className="text-sm text-muted-foreground ml-2">
              ({details?.bot?.chainId?.toUpperCase()})
            </span>
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center items-center py-12" data-testid="status-loading">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : details ? (
          <div className="space-y-6">
            {/* Current Stats */}
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-4">Thống kê hiện tại</h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div data-testid="stat-pnl">
                    <p className="text-sm text-muted-foreground">PNL%</p>
                    <p className={`text-lg font-bold ${parseFloat(details.currentStats.pnlPercent) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {parseFloat(details.currentStats.pnlPercent) >= 0 ? '+' : ''}{details.currentStats.pnlPercent}%
                    </p>
                  </div>
                  <div data-testid="stat-profit">
                    <p className="text-sm text-muted-foreground">Lợi nhuận (USDT)</p>
                    <p className={`text-lg font-bold ${parseFloat(details.currentStats.pnlPercent) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {(() => {
                        const profitUsdt = (parseFloat(details.currentStats.pnlPercent) / 100) * parseFloat(details.currentStats.investedAmount);
                        return `${profitUsdt >= 0 ? '+' : ''}$${profitUsdt.toFixed(2)}`;
                      })()}
                    </p>
                  </div>
                  <div data-testid="stat-invested">
                    <p className="text-sm text-muted-foreground">Đã đầu tư</p>
                    <p className="text-lg font-bold">${details.currentStats.investedAmount}</p>
                  </div>
                  <div data-testid="stat-cycle">
                    <p className="text-sm text-muted-foreground">Chu kỳ</p>
                    <p className="text-lg font-bold">{details.currentStats.currentCycle}</p>
                  </div>
                  <div data-testid="stat-dca">
                    <p className="text-sm text-muted-foreground">DCA</p>
                    <p className="text-lg font-bold">{details.currentStats.dcaCount}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Price Info */}
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-4">Thông tin giá</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div data-testid="info-current-price">
                    <p className="text-sm text-muted-foreground">Giá hiện tại</p>
                    <p className="text-md font-semibold">${details.currentStats.currentPrice}</p>
                  </div>
                  <div data-testid="info-avg-price">
                    <p className="text-sm text-muted-foreground">Giá trung bình</p>
                    <p className="text-md font-semibold">${details.currentStats.avgPrice}</p>
                  </div>
                  <div data-testid="info-total-tokens">
                    <p className="text-sm text-muted-foreground">Tổng tokens</p>
                    <p className="text-md font-semibold">{parseFloat(details.currentStats.totalTokens).toFixed(4)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Time Info */}
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-4">Thông tin thời gian</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div data-testid="info-created-at">
                    <p className="text-sm text-muted-foreground">Thời gian tạo</p>
                    <p className="text-md font-semibold">
                      {details.bot.createdAt ? formatDate(details.bot.createdAt) : 'N/A'}
                    </p>
                  </div>
                  <div data-testid="info-running-time">
                    <p className="text-sm text-muted-foreground">Thời gian chạy</p>
                    <p className="text-md font-semibold">
                      {details.bot.createdAt ? formatRunningTime(details.bot.createdAt) : 'N/A'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cycle History */}
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-4">Lịch sử chu kỳ</h3>
                
                {details.cycleHistory.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground" data-testid="status-no-cycles">
                    Chưa có lịch sử chu kỳ
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left py-3 px-2 text-sm font-semibold">Chu kỳ</th>
                            <th className="text-right py-3 px-2 text-sm font-semibold">Giá mua</th>
                            <th className="text-right py-3 px-2 text-sm font-semibold">Giá bán</th>
                            <th className="text-right py-3 px-2 text-sm font-semibold">DCA</th>
                            <th className="text-right py-3 px-2 text-sm font-semibold">Đầu tư</th>
                            <th className="text-right py-3 px-2 text-sm font-semibold">PNL%</th>
                            <th className="text-right py-3 px-2 text-sm font-semibold">Lợi nhuận</th>
                            <th className="text-center py-3 px-2 text-sm font-semibold">Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody>
                          {details.cycleHistory.map((cycle) => (
                            <Fragment key={cycle.cycleNumber}>
                              <tr 
                                key={cycle.cycleNumber} 
                                className={`border-b border-border transition-colors ${
                                  expandedCycles.has(cycle.cycleNumber) 
                                    ? 'bg-blue-500/20 hover:bg-blue-500/30' 
                                    : 'hover:bg-secondary/50'
                                }`}
                                data-testid={`cycle-row-${cycle.cycleNumber}`}
                              >
                                <td className="py-3 px-2 font-medium">#{cycle.cycleNumber}</td>
                                <td className="py-3 px-2 text-right text-sm">
                                  ${cycle.entryPrice ? parseFloat(cycle.entryPrice).toFixed(8) : 'N/A'}
                                </td>
                                <td className="py-3 px-2 text-right text-sm">
                                  {cycle.sellPrice ? (
                                    <span>${parseFloat(cycle.sellPrice).toFixed(8)}</span>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </td>
                                <td className="py-3 px-2 text-right text-sm">
                                  {cycle.dcaCount > 0 ? (
                                    <button
                                      onClick={() => toggleCycleExpand(cycle.cycleNumber)}
                                      className="flex items-center justify-end gap-1 hover:text-primary transition-colors w-full"
                                      data-testid={`button-toggle-dca-${cycle.cycleNumber}`}
                                    >
                                      <span className="font-medium">{cycle.dcaCount} DCA</span>
                                      {expandedCycles.has(cycle.cycleNumber) ? (
                                        <ChevronUp className="h-4 w-4" />
                                      ) : (
                                        <ChevronDown className="h-4 w-4" />
                                      )}
                                    </button>
                                  ) : (
                                    '-'
                                  )}
                                </td>
                                <td className="py-3 px-2 text-right text-sm font-semibold">
                                  ${cycle.totalInvested.toFixed(2)}
                                </td>
                                <td className="py-3 px-2 text-right">
                                  {(() => {
                                    // For running cycles, calculate realtime PNL based on current price
                                    if (cycle.status === 'running' && cycle.entryPrice && details?.currentStats?.currentPrice) {
                                      const entryPrice = parseFloat(cycle.entryPrice);
                                      const currentPrice = parseFloat(details.currentStats.currentPrice);
                                      const realtimePnl = ((currentPrice - entryPrice) / entryPrice) * 100;
                                      return (
                                        <span className={`font-bold ${realtimePnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                          {realtimePnl >= 0 ? '+' : ''}{realtimePnl.toFixed(2)}%
                                        </span>
                                      );
                                    }
                                    // For completed cycles, show the final PNL
                                    if (cycle.hasSell) {
                                      return (
                                        <span className={`font-bold ${cycle.pnlPercent >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                          {cycle.pnlPercent >= 0 ? '+' : ''}{cycle.pnlPercent.toFixed(2)}%
                                        </span>
                                      );
                                    }
                                    return <span className="text-muted-foreground">-</span>;
                                  })()}
                                </td>
                                <td className="py-3 px-2 text-right">
                                  {(() => {
                                    // For running cycles, calculate realtime profit based on current price
                                    if (cycle.status === 'running' && cycle.entryPrice && details?.currentStats?.currentPrice) {
                                      const entryPrice = parseFloat(cycle.entryPrice);
                                      const currentPrice = parseFloat(details.currentStats.currentPrice);
                                      const realtimePnl = ((currentPrice - entryPrice) / entryPrice) * 100;
                                      const profitUsdt = (realtimePnl / 100) * cycle.totalInvested;
                                      return (
                                        <span className={`font-bold ${profitUsdt >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                          {profitUsdt >= 0 ? '+' : ''}${profitUsdt.toFixed(2)}
                                        </span>
                                      );
                                    }
                                    // For completed cycles, show the final profit
                                    if (cycle.hasSell) {
                                      const profitUsdt = (cycle.pnlPercent / 100) * cycle.totalInvested;
                                      return (
                                        <span className={`font-bold ${cycle.pnlPercent >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                                          {profitUsdt >= 0 ? '+' : ''}${profitUsdt.toFixed(2)}
                                        </span>
                                      );
                                    }
                                    return <span className="text-muted-foreground">-</span>;
                                  })()}
                                </td>
                                <td className="py-3 px-2 text-center">
                                  <Badge 
                                    variant={cycle.status === 'completed' ? "default" : "secondary"}
                                    className={cycle.status === 'running' ? "bg-blue-500 hover:bg-blue-600" : ""}
                                  >
                                    {cycle.status === 'completed' ? "Hoàn tất" : "Đang chạy"}
                                  </Badge>
                                </td>
                              </tr>
                              
                              {/* Expanded DCA Details */}
                              {expandedCycles.has(cycle.cycleNumber) && cycle.dcaOrders.length > 0 && (
                                <tr key={`${cycle.cycleNumber}-dca-details`}>
                                  <td colSpan={8} className="p-0">
                                    <div className="bg-blue-500/15 p-4">
                                      <h4 className="font-semibold text-sm mb-3">Chi tiết DCA - Chu kỳ #{cycle.cycleNumber}</h4>
                                      <div className="overflow-x-auto">
                                        <table className="w-full text-sm">
                                          <thead>
                                            <tr className="border-b border-border/50">
                                              <th className="text-left py-2 px-2 font-medium">#</th>
                                              <th className="text-right py-2 px-2 font-medium">Số tiền (USDT)</th>
                                              <th className="text-right py-2 px-2 font-medium">Giá</th>
                                              <th className="text-right py-2 px-2 font-medium">Số coin</th>
                                              <th className="text-right py-2 px-2 font-medium">Thời gian</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {cycle.dcaOrders.map((dca, idx) => (
                                              <tr 
                                                key={idx} 
                                                className="border-b border-border/30"
                                                data-testid={`dca-detail-${cycle.cycleNumber}-${idx}`}
                                              >
                                                <td className="py-2 px-2">DCA {idx + 1}</td>
                                                <td className="py-2 px-2 text-right font-medium">
                                                  ${parseFloat(dca.usdtSpent).toFixed(2)}
                                                </td>
                                                <td className="py-2 px-2 text-right">
                                                  ${dca.priceUsd ? parseFloat(dca.priceUsd).toFixed(8) : 'N/A'}
                                                </td>
                                                <td className="py-2 px-2 text-right">
                                                  {parseFloat(dca.tokenQuantity).toFixed(4)}
                                                </td>
                                                <td className="py-2 px-2 text-right text-muted-foreground">
                                                  {dca.timestamp ? formatDate(dca.timestamp) : 'N/A'}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    {details.pagination.totalPages > 1 && (
                      <div className="flex items-center justify-between mt-4" data-testid="pagination-controls">
                        <div className="text-sm text-muted-foreground">
                          Trang {details.pagination.currentPage} / {details.pagination.totalPages} 
                          <span className="ml-2">
                            ({details.pagination.totalCycles} chu kỳ)
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            data-testid="button-prev-page"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPage(p => Math.min(details.pagination.totalPages, p + 1))}
                            disabled={page === details.pagination.totalPages}
                            data-testid="button-next-page"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Close Button */}
            <div className="flex justify-end">
              <Button onClick={onClose} data-testid="button-close">
                Đóng
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
