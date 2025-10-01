import { useState } from "react";
import { BotCreator } from "@/components/bot-creator";
import { BotStatus } from "@/components/bot-status";
import { BotTradeHistory } from "@/components/bot-trade-history";
import { BotCompletionHistory } from "@/components/bot-completion-history";
import { WalletConnector } from "@/components/wallet-connector";
import { SwapModal } from "@/components/swap-modal";
import { BotDetailModal } from "@/components/bot-detail-modal";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { TradingBot } from "@shared/schema";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function Dashboard() {
  const [isDemo, setIsDemo] = useState(true);
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [activeView, setActiveView] = useState<"create" | "dashboard" | "history">("create");
  const [botToComplete, setBotToComplete] = useState<string | null>(null);
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [modalBotId, setModalBotId] = useState<string | null>(null);
  const { toast } = useToast();


  const { data: bots = [], isLoading } = useQuery<TradingBot[]>({
    queryKey: ["/api/bots"],
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Filter out completed bots from dashboard
  const incompleteBots = bots.filter(bot => !bot.isCompleted);
  const completedBots = bots.filter(bot => bot.isCompleted);
  const activeBots = incompleteBots.filter(bot => bot.isActive);

  const toggleBotMutation = useMutation({
    mutationFn: async ({ botId, action }: { botId: string; action: 'start' | 'stop' }) => {
      return await apiRequest('POST', `/api/bots/${botId}/${action}`);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots', variables.botId, 'trades'] });
      toast({
        title: "Thành công",
        description: variables.action === 'stop' ? "Đã tạm dừng bot" : "Đã tiếp tục chạy bot",
      });
    },
    onError: () => {
      toast({
        title: "Lỗi",
        description: "Không thể thay đổi trạng thái bot",
        variant: "destructive",
      });
    },
  });

  const completeBotMutation = useMutation({
    mutationFn: async (botId: string) => {
      return await apiRequest('POST', `/api/bots/${botId}/complete`);
    },
    onSuccess: (_, botId) => {
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots', botId, 'trades'] });
      queryClient.invalidateQueries({ queryKey: ['/api/bots/completion-history'] });
      setBotToComplete(null);
      toast({
        title: "Hoàn tất",
        description: "Bot đã được hoàn tất và lưu vào lịch sử",
      });
    },
    onError: () => {
      toast({
        title: "Lỗi",
        description: "Không thể hoàn tất bot",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="bg-card border-b border-border">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                  <i className="fas fa-robot text-primary-foreground text-lg"></i>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-foreground">TRADE BOT SOL</h1>
                  <p className="text-sm text-muted-foreground">WITH MR.HIEU</p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Mode Toggle */}
              <div className="flex items-center space-x-2 bg-secondary rounded-lg p-1">
                <Button
                  size="sm"
                  variant={isDemo ? "default" : "ghost"}
                  onClick={() => setIsDemo(true)}
                  data-testid="button-demo-mode"
                >
                  DEMO
                </Button>
                <Button
                  size="sm"
                  variant={!isDemo ? "default" : "ghost"}
                  onClick={() => setIsDemo(false)}
                  data-testid="button-live-mode"
                >
                  Thực chiến
                </Button>
              </div>
              
              <WalletConnector isDemo={isDemo} />
            </div>
          </div>
        </div>
      </header>

      <div className="flex h-[calc(100vh-80px)]">
        {/* Sidebar */}
        <aside className="w-72 bg-card border-r border-border overflow-y-auto scrollbar-thin">
          <div className="p-6">
            <nav className="space-y-2">
              <Button
                variant={activeView === "create" ? "default" : "ghost"}
                className="w-full justify-start"
                onClick={() => setActiveView("create")}
                data-testid="nav-create-bot"
              >
                <i className="fas fa-plus-circle mr-3"></i>
                Tạo Bot Mới
              </Button>
              <Button
                variant={activeView === "dashboard" ? "default" : "ghost"}
                className="w-full justify-start text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => setActiveView("dashboard")}
                data-testid="nav-dashboard"
              >
                <i className="fas fa-chart-line mr-3"></i>
                Dashboard
              </Button>
              <Button
                variant={activeView === "history" ? "default" : "ghost"}
                className="w-full justify-start text-muted-foreground hover:bg-secondary hover:text-foreground"
                onClick={() => setActiveView("history")}
                data-testid="nav-history"
              >
                <i className="fas fa-history mr-3"></i>
                Lịch sử giao dịch
              </Button>
            </nav>
          </div>
          
          {/* Active Bots */}
          <div className="p-6 border-t border-border">
            <h3 className="text-sm font-semibold text-foreground mb-4">
              Bot đang chạy ({activeBots.length})
            </h3>
            <div className="space-y-3">
              {isLoading ? (
                <div className="text-sm text-muted-foreground">Đang tải...</div>
              ) : activeBots.length === 0 ? (
                <div className="text-sm text-muted-foreground">Chưa có bot nào đang chạy</div>
              ) : (
                activeBots.map((bot) => (
                  <BotStatus 
                    key={bot.id} 
                    bot={bot} 
                    onBotClick={() => {
                      setSelectedBotId(bot.id);
                      setModalBotId(bot.id);
                    }} 
                  />
                ))
              )}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="p-6">
            {activeView === "create" && <BotCreator isDemo={isDemo} />}
            {activeView === "dashboard" && (
              <div className="max-w-6xl mx-auto">
                <div className="mb-8">
                  <h2 className="text-2xl font-bold text-foreground mb-2">Dashboard Bot Trading</h2>
                  <p className="text-muted-foreground">Tổng quan về các bot đang hoạt động</p>
                </div>

                {incompleteBots.length === 0 ? (
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center py-8">
                        <i className="fas fa-robot text-4xl text-muted-foreground mb-4"></i>
                        <h3 className="text-lg font-semibold mb-2">Chưa có bot nào</h3>
                        <p className="text-muted-foreground mb-4">
                          Bắt đầu bằng cách tạo bot trading đầu tiên của bạn
                        </p>
                        <Button onClick={() => setActiveView("create")} data-testid="button-create-first-bot">
                          <i className="fas fa-plus mr-2"></i>
                          Tạo Bot Đầu Tiên
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {incompleteBots.map((bot) => (
                      <Card key={bot.id} className="hover:shadow-lg transition-shadow">
                        <CardContent className="pt-6">
                          <div className="flex items-center justify-between mb-4">
                            <div>
                              <h3 className="font-semibold" data-testid={`text-bot-name-${bot.id}`}>
                                {bot.tokenSymbol || bot.name}
                              </h3>
                              <p className="text-sm text-muted-foreground">
                                {bot.chainId.toUpperCase()}
                              </p>
                            </div>
                            <Badge
                              variant={bot.isActive ? "default" : "secondary"}
                              data-testid={`badge-bot-status-${bot.id}`}
                            >
                              {bot.isActive ? "Hoạt động" : "Dừng"}
                            </Badge>
                          </div>
                          
                          <div className="space-y-2 mb-4">
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Trạng thái:</span>
                              <span data-testid={`text-bot-status-${bot.id}`}>{bot.status}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Vốn đầu tư:</span>
                              <span>${bot.initialInvestment}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Chế độ:</span>
                              <span>{bot.isDemo ? "DEMO" : "Thực chiến"}</span>
                            </div>
                            <div className="flex justify-between text-sm" data-testid={`text-bot-cycle-${bot.id}`}>
                              <span className="text-muted-foreground">Chu kì:</span>
                              <span>
                                {bot.currentCycle ?? 1}/{bot.maxRestartCycles === 999999 ? "∞" : (bot.maxRestartCycles ?? 1)}
                              </span>
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <div className="flex space-x-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1"
                                onClick={() => {
                                  setSelectedBotId(bot.id);
                                  setModalBotId(bot.id);
                                }}
                                data-testid={`button-view-details-${bot.id}`}
                              >
                                Chi tiết
                              </Button>
                              <Button
                                size="sm"
                                variant={bot.isActive ? "destructive" : "default"}
                                onClick={() => toggleBotMutation.mutate({ 
                                  botId: bot.id, 
                                  action: bot.isActive ? 'stop' : 'start' 
                                })}
                                disabled={toggleBotMutation.isPending}
                                data-testid={`button-toggle-bot-${bot.id}`}
                              >
                                {toggleBotMutation.isPending ? "Đang xử lý..." : bot.isActive ? "Dừng" : "Tiếp tục"}
                              </Button>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full border-amber-500 text-amber-600 hover:bg-amber-50"
                              onClick={() => setBotToComplete(bot.id)}
                              data-testid={`button-complete-bot-${bot.id}`}
                            >
                              <i className="fas fa-check-circle mr-2"></i>
                              Hoàn tất
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}
            {activeView === "history" && (
              <div className="max-w-6xl mx-auto space-y-6">
                <div className="mb-8">
                  <h2 className="text-2xl font-bold text-foreground mb-2">Lịch sử giao dịch</h2>
                  <p className="text-muted-foreground">Lịch sử các bot đã hoàn tất và giao dịch</p>
                </div>

                {/* Completion History */}
                <BotCompletionHistory />

                {/* Trade History */}
                <Card>
                  <CardContent className="pt-6">
                    {completedBots.length === 0 ? (
                      <div className="text-center py-8">
                        <i className="fas fa-history text-4xl text-muted-foreground mb-4"></i>
                        <h3 className="text-lg font-semibold mb-2">Chưa có bot nào hoàn tất</h3>
                        <p className="text-muted-foreground">
                          Bot đã hoàn tất sẽ hiển thị ở đây
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {completedBots.map((bot) => (
                          <BotTradeHistory key={bot.id} botId={bot.id} botName={bot.name} />
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </main>
      </div>

      <SwapModal 
        isOpen={showSwapModal}
        onClose={() => setShowSwapModal(false)}
        isDemo={isDemo}
      />

      <AlertDialog open={!!botToComplete} onOpenChange={(open) => !open && setBotToComplete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận hoàn tất bot</AlertDialogTitle>
            <AlertDialogDescription>
              Bot sẽ được dừng hoàn toàn và lưu vào lịch sử giao dịch. Bot sẽ biến mất khỏi dashboard sau khi hoàn tất. 
              Bạn có chắc chắn muốn hoàn tất bot này không?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-complete">Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => botToComplete && completeBotMutation.mutate(botToComplete)}
              disabled={completeBotMutation.isPending}
              data-testid="button-confirm-complete"
              className="bg-amber-500 hover:bg-amber-600"
            >
              {completeBotMutation.isPending ? "Đang xử lý..." : "Hoàn tất"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BotDetailModal
        botId={modalBotId}
        onClose={() => setModalBotId(null)}
      />
    </div>
  );
}
