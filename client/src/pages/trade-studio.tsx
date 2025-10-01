import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { TokenDashboard } from '@/components/token-dashboard';
import { BotStatus } from '@/components/bot-status';
import { BotTradeHistory } from '@/components/bot-trade-history';
import { BotDetailModal } from '@/components/bot-detail-modal';
import { WalletConnector } from '@/components/wallet-connector';
import { EntryConditionsMonitor } from '@/components/entry-conditions-monitor';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { DexScreenerTokenData, TradingBot, insertBotSchema } from '@shared/schema';

const botFormSchema = insertBotSchema.extend({
  name: z.string().min(1, "Tên bot không được để trống"),
  initialInvestment: z.string().min(1, "Vốn ban đầu không được để trống").refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Phải lớn hơn 0"),
  dcaAmount: z.string().min(1, "Số tiền DCA không được để trống").refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Phải lớn hơn 0"),
  maxDcaCount: z.coerce.number().int("Phải là số nguyên").min(1, "Phải lớn hơn 0").max(10, "Tối đa 10 lần"),
  takeProfitPercent: z.string().min(1, "% chốt lời không được để trống").refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Phải lớn hơn 0"),
  stopLossPercent: z.string().min(1, "% cắt lỗ không được để trống").refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Phải lớn hơn 0"),
  minPriceDropPercent: z.string().min(1, "% giảm giá tối thiểu không được để trống").refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) >= 0.1 && parseFloat(val) <= 50, "Phải từ 0.1 đến 50"),
  dcaBaseDropPercent: z.string().min(1, "% giảm giá cơ bản không được để trống").refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) >= 0.5 && parseFloat(val) <= 90, "Phải từ 0.5 đến 90"),
  dcaPriceStepMultiplier: z.string().min(1, "Hệ số giá không được để trống").refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) >= 0.1 && parseFloat(val) <= 2, "Phải từ 0.1 đến 2"),
  dcaMoneyMultiplier: z.string().min(1, "Hệ số tiền không được để trống").refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) >= 1 && parseFloat(val) <= 10, "Phải từ 1 đến 10"),
  maxRestartCycles: z.coerce.number().int("Phải là số nguyên").min(1, "Phải lớn hơn 0").optional(),
});

type BotFormValues = z.infer<typeof botFormSchema>;

export default function TradeStudio() {
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [modalBotId, setModalBotId] = useState<string | null>(null);
  const [searchPairId, setSearchPairId] = useState('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
  const [isDemo, setIsDemo] = useState(true);
  const { toast } = useToast();
  
  const chainId = 'solana';
  
  const { data: tokenData } = useQuery<DexScreenerTokenData>({
    queryKey: ['/api/token', chainId, searchPairId],
    enabled: !!searchPairId && searchPairId.length > 10,
  });

  const { data: bots = [] } = useQuery<TradingBot[]>({
    queryKey: ['/api/bots'],
    refetchInterval: 5000,
  });

  // Derive selected bot from selectedBotId
  const selectedBot = selectedBotId ? bots.find(b => b.id === selectedBotId) || null : null;

  const form = useForm<BotFormValues>({
    resolver: zodResolver(botFormSchema),
    defaultValues: {
      name: '',
      chainId: 'solana',
      pairId: '',
      tokenSymbol: '',
      tokenName: '',
      isDemo: true,
      initialInvestment: '',
      dcaAmount: '',
      maxDcaCount: 3,
      takeProfitPercent: '',
      stopLossPercent: '',
      timeframe: '5s',
      buyRules: [],
      dcaRules: [],
      dcaMode: 'auto',
      minPriceDropPercent: '',
      dcaBaseDropPercent: '',
      dcaPriceStepMultiplier: '',
      dcaMoneyMultiplier: '',
      autoRestart: false,
      maxRestartCycles: 1,
    },
  });

  // Auto-populate bot name from token label
  useEffect(() => {
    if (tokenData && !form.getValues('name')) {
      form.setValue('name', tokenData.baseToken.name || tokenData.baseToken.symbol);
    }
  }, [tokenData, form]);

  // Sync isDemo state with form
  useEffect(() => {
    form.setValue('isDemo', isDemo);
  }, [isDemo, form]);

  // Reset maxRestartCycles to 1 when autoRestart is disabled
  useEffect(() => {
    const autoRestart = form.watch('autoRestart');
    if (!autoRestart) {
      form.setValue('maxRestartCycles', 1);
    }
  }, [form.watch('autoRestart'), form]);

  const createBotMutation = useMutation({
    mutationFn: async (data: BotFormValues) => {
      const response = await apiRequest('POST', '/api/bots', data);
      const bot = await response.json() as TradingBot;
      return bot;
    },
    onSuccess: (bot) => {
      toast({ title: 'Bot đã được tạo thành công!' });
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      setSelectedBotId(bot.id);
      setModalBotId(bot.id);
      form.reset();
    },
    onError: () => {
      toast({ title: 'Lỗi khi tạo bot', variant: 'destructive' });
    },
  });

  const onSubmit = (data: BotFormValues) => {
    if (!tokenData) {
      toast({ title: 'Vui lòng tìm token trước', variant: 'destructive' });
      return;
    }
    
    const payload = {
      ...data,
      pairId: searchPairId,
      tokenSymbol: tokenData.baseToken.symbol,
      tokenName: tokenData.baseToken.name,
    };
    
    createBotMutation.mutate(payload);
  };

  return (
    <div className="h-screen flex flex-col bg-black text-white">
      {/* Header */}
      <div className="border-b border-gray-800 px-6 py-3 flex items-center justify-between">
        <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
          TRADE BOT SOL WITH MR.HIEU - TRADE STUDIO
        </h1>
        <div className="flex items-center space-x-4">
          {/* Demo/Live Mode Toggle */}
          <div className="flex items-center space-x-2 bg-gray-900 rounded-lg px-4 py-2 border border-gray-700">
            <span className={`text-sm font-medium ${isDemo ? 'text-yellow-500' : 'text-gray-500'}`}>
              DEMO
            </span>
            <Switch
              checked={!isDemo}
              onCheckedChange={(checked) => setIsDemo(!checked)}
              data-testid="switch-mode-toggle"
            />
            <span className={`text-sm font-medium ${!isDemo ? 'text-green-500' : 'text-gray-500'}`}>
              LIVE
            </span>
          </div>
          {/* Wallet Connector */}
          <WalletConnector isDemo={isDemo} />
        </div>
      </div>

      {/* Main Layout: Token Dashboard + Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Token Dashboard (70%) */}
        <div className="flex-1 flex flex-col p-4 overflow-auto">
          {/* Token Dashboard */}
          <TokenDashboard 
            chainId={chainId}
            pairId={searchPairId}
            tokenSymbol={tokenData?.baseToken.symbol}
          />

          {/* Entry Conditions Monitor (shown when bot is being monitored) */}
          {selectedBot && tokenData && (
            <div className="mt-4">
              <EntryConditionsMonitor bot={selectedBot} tokenData={tokenData} />
            </div>
          )}

          {/* Bottom: Bot Status and Trade History */}
          <div className="mt-4">
            <Tabs defaultValue="status" className="w-full">
              <TabsList className="bg-gray-900 border border-gray-800">
                <TabsTrigger value="status" data-testid="tab-status">
                  Trạng thái Bot ({bots.filter(b => b.isActive).length})
                </TabsTrigger>
                <TabsTrigger value="history" data-testid="tab-history">
                  Lịch sử giao dịch
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="status" className="mt-4">
                {bots.filter(b => b.isActive).length === 0 ? (
                  <Card className="bg-gray-900/50 border-gray-800 p-4">
                    <div className="text-sm text-gray-400 text-center py-8">
                      <p>Chưa có bot nào đang hoạt động</p>
                      <p className="text-xs mt-2">Tạo bot mới từ sidebar để bắt đầu</p>
                    </div>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {bots.filter(b => b.isActive).map(bot => (
                      <BotStatus 
                        key={bot.id} 
                        bot={bot} 
                        onBotClick={() => {
                          setSelectedBotId(bot.id);
                          setModalBotId(bot.id);
                        }}
                        onMonitorClick={() => {
                          setSearchPairId(bot.pairId);
                          setSelectedBotId(bot.id);
                        }}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="history" className="mt-4">
                {selectedBot ? (
                  <BotTradeHistory 
                    botId={selectedBot.id} 
                    botName={selectedBot.name}
                  />
                ) : (
                  <Card className="bg-gray-900/50 border-gray-800 p-4">
                    <div className="text-sm text-gray-400 text-center py-8">
                      Chọn một bot từ tab "Trạng thái Bot" để xem lịch sử giao dịch
                    </div>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Right: Settings Sidebar (30%) */}
        <div className="w-96 border-l border-gray-800 bg-gray-950 flex flex-col">
          <div className="p-4 border-b border-gray-800">
            <h2 className="text-lg font-semibold text-gray-200">Cài đặt Bot</h2>
          </div>
          
          <div className="flex-1 overflow-auto p-4">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {/* Token Search */}
                <div className="space-y-2">
                  <Label htmlFor="pairId" className="text-gray-300">Token Pair ID</Label>
                  <Input
                    id="pairId"
                    value={searchPairId}
                    onChange={(e) => setSearchPairId(e.target.value)}
                    placeholder="Nhập Pair ID..."
                    className="bg-gray-900 border-gray-700"
                    data-testid="input-pair-id"
                  />
                  {tokenData && (
                    <div className="text-xs text-green-500">
                      ✓ {tokenData.baseToken.symbol} / {tokenData.quoteToken.symbol}
                    </div>
                  )}
                </div>

                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-gray-300">Tên Bot *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Ví dụ: TRUMP/SOL Bot" className="bg-gray-900 border-gray-700 placeholder:text-xs placeholder:text-gray-600" data-testid="input-bot-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="timeframe"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-gray-300">Khung thời gian</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-gray-900 border-gray-700" data-testid="select-timeframe">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="5s">5 giây</SelectItem>
                          <SelectItem value="1m">1 phút</SelectItem>
                          <SelectItem value="5m">5 phút</SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="text-xs text-gray-500 mt-1">
                        Tần suất bot kiểm tra điều kiện
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="minPriceDropPercent"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-gray-300">% Giảm giá tối thiểu (Điều kiện 1) *</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" step="0.1" placeholder="VD: 1" className="bg-gray-900 border-gray-700 placeholder:text-xs placeholder:text-gray-600" data-testid="input-min-price-drop" />
                      </FormControl>
                      <div className="text-xs text-gray-500 mt-1">
                        Giá phải giảm {'>='} X% so với lần check trước
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="initialInvestment"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-300">Vốn ban đầu (USDT) *</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" step="0.01" placeholder="VD: 100" className="bg-gray-900 border-gray-700 placeholder:text-xs placeholder:text-gray-600" data-testid="input-initial-investment" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="dcaAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-300">Số tiền DCA *</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" step="0.01" placeholder="VD: 50" className="bg-gray-900 border-gray-700 placeholder:text-xs placeholder:text-gray-600" data-testid="input-dca-amount" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="maxDcaCount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-gray-300">Số lần DCA tối đa *</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" value={field.value ?? 3} onChange={(e) => field.onChange(parseInt(e.target.value))} className="bg-gray-900 border-gray-700" data-testid="input-max-dca" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Auto DCA Settings */}
                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-sm font-semibold text-gray-300 mb-3">Cài đặt DCA tự động</h3>
                  
                  <FormField
                    control={form.control}
                    name="dcaBaseDropPercent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-300 text-xs">% Giảm giá cơ bản *</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" step="0.1" placeholder="VD: 5" className="bg-gray-900 border-gray-700 text-sm placeholder:text-xs placeholder:text-gray-600" data-testid="input-base-drop" />
                        </FormControl>
                        <div className="text-xs text-gray-500 mt-1">Từ 0.5% đến 90%</div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <FormField
                      control={form.control}
                      name="dcaPriceStepMultiplier"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-300 text-xs">Hệ số giá *</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.1" placeholder="VD: 1" className="bg-gray-900 border-gray-700 text-sm placeholder:text-xs placeholder:text-gray-600" data-testid="input-price-multiplier" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="dcaMoneyMultiplier"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-300 text-xs">Hệ số tiền *</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.1" placeholder="VD: 1" className="bg-gray-900 border-gray-700 text-sm placeholder:text-xs placeholder:text-gray-600" data-testid="input-money-multiplier" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Risk Management */}
                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-sm font-semibold text-gray-300 mb-3">Quản lý rủi ro</h3>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="takeProfitPercent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-300 text-xs">% Chốt lời *</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.1" placeholder="VD: 10" className="bg-gray-900 border-gray-700 text-sm placeholder:text-xs placeholder:text-gray-600" data-testid="input-take-profit" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="stopLossPercent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-300 text-xs">% Cắt lỗ *</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.1" placeholder="VD: 5" className="bg-gray-900 border-gray-700 text-sm placeholder:text-xs placeholder:text-gray-600" data-testid="input-stop-loss" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="autoRestart"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border border-gray-700 p-2 mt-3">
                        <FormLabel className="text-gray-300 text-xs">Tự động khởi động lại</FormLabel>
                        <FormControl>
                          <Switch checked={field.value ?? false} onCheckedChange={field.onChange} data-testid="switch-auto-restart" />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {form.watch('autoRestart') && (
                    <FormField
                      control={form.control}
                      name="maxRestartCycles"
                      render={({ field }) => (
                        <FormItem className="mt-2">
                          <FormLabel className="text-gray-300 text-xs">Số chu kỳ tối đa (999999 = ∞)</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" onChange={(e) => field.onChange(parseInt(e.target.value))} className="bg-gray-900 border-gray-700 text-sm" data-testid="input-max-cycles" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                <Button 
                  type="submit" 
                  className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
                  disabled={createBotMutation.isPending}
                  data-testid="button-create-bot"
                >
                  {createBotMutation.isPending ? 'Đang tạo...' : 'Tạo Bot'}
                </Button>
              </form>
            </Form>
          </div>
        </div>
      </div>

      <BotDetailModal
        botId={modalBotId}
        onClose={() => setModalBotId(null)}
      />
    </div>
  );
}
