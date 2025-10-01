import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { CandlesChart } from '@/components/candles-chart';
import { DexToolsChart } from '@/components/dextools-chart';
import { DexScreenerChart } from '@/components/dexscreener-chart';
import { BotStatus } from '@/components/bot-status';
import { BotTradeHistory } from '@/components/bot-trade-history';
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
  initialInvestment: z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Must be > 0"),
  dcaAmount: z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Must be > 0"),
  takeProfitPercent: z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Must be > 0"),
  stopLossPercent: z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Must be > 0"),
});

type BotFormValues = z.infer<typeof botFormSchema>;

type ChartSource = 'custom' | 'dextools' | 'dexscreener';

export default function TradeStudio() {
  const [selectedBot, setSelectedBot] = useState<TradingBot | null>(null);
  const [searchPairId, setSearchPairId] = useState('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
  const [chartSource, setChartSource] = useState<ChartSource>('custom');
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

  const form = useForm<BotFormValues>({
    resolver: zodResolver(botFormSchema),
    defaultValues: {
      name: '',
      chainId: 'solana',
      pairId: '',
      tokenSymbol: '',
      tokenName: '',
      isDemo: true,
      initialInvestment: '100',
      dcaAmount: '100',
      maxDcaCount: 3,
      takeProfitPercent: '10',
      stopLossPercent: '5',
      timeframe: '5s',
      buyRules: [],
      dcaRules: [],
      dcaMode: 'auto',
      dcaBaseDropPercent: '5',
      dcaPriceStepMultiplier: '1',
      dcaMoneyMultiplier: '1',
      autoRestart: false,
      maxRestartCycles: 1,
    },
  });

  const createBotMutation = useMutation({
    mutationFn: async (data: BotFormValues) => {
      const response = await apiRequest('POST', '/api/bots', data);
      const bot = await response.json() as TradingBot;
      return bot;
    },
    onSuccess: (bot) => {
      toast({ title: 'Bot đã được tạo thành công!' });
      queryClient.invalidateQueries({ queryKey: ['/api/bots'] });
      setSelectedBot(bot);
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

  const timeframe = form.watch('timeframe') as '5s' | '1m' | '5m';

  return (
    <div className="h-screen flex flex-col bg-black text-white">
      {/* Header */}
      <div className="border-b border-gray-800 px-6 py-3">
        <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
          TRADE BOT SOL WITH MR.HIEU - TRADE STUDIO
        </h1>
      </div>

      {/* Main Layout: Chart + Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Chart Section (70%) */}
        <div className="flex-1 flex flex-col p-4 overflow-auto">
          {/* Chart Source Selector */}
          <div className="mb-3 flex items-center gap-3">
            <Label className="text-sm text-gray-400">Nguồn Chart:</Label>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={chartSource === 'custom' ? 'default' : 'outline'}
                onClick={() => setChartSource('custom')}
                className={chartSource === 'custom' ? 'bg-blue-600 hover:bg-blue-700' : ''}
                data-testid="button-chart-custom"
              >
                Custom
              </Button>
              <Button
                size="sm"
                variant={chartSource === 'dextools' ? 'default' : 'outline'}
                onClick={() => setChartSource('dextools')}
                className={chartSource === 'dextools' ? 'bg-blue-600 hover:bg-blue-700' : ''}
                data-testid="button-chart-dextools"
              >
                DEXTools
              </Button>
              <Button
                size="sm"
                variant={chartSource === 'dexscreener' ? 'default' : 'outline'}
                onClick={() => setChartSource('dexscreener')}
                className={chartSource === 'dexscreener' ? 'bg-yellow-600 hover:bg-yellow-700' : 'border-yellow-700/50'}
                data-testid="button-chart-dexscreener"
              >
                DexScreener (Thử nghiệm)
              </Button>
            </div>
          </div>

          {/* Conditional Chart Rendering */}
          {chartSource === 'custom' && (
            <CandlesChart 
              chainId={chainId}
              pairId={searchPairId}
              timeframe={timeframe}
              tokenSymbol={tokenData?.baseToken.symbol}
            />
          )}
          
          {chartSource === 'dextools' && (
            <DexToolsChart 
              chainId={chainId}
              pairId={searchPairId}
              tokenSymbol={tokenData?.baseToken.symbol}
            />
          )}
          
          {chartSource === 'dexscreener' && (
            <DexScreenerChart 
              chainId={chainId}
              pairId={searchPairId}
              tokenSymbol={tokenData?.baseToken.symbol}
              onFallback={() => setChartSource('dextools')}
            />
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
                        onBotClick={() => setSelectedBot(bot)}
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
                      <FormLabel className="text-gray-300">Tên Bot</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Bot của tôi" className="bg-gray-900 border-gray-700" data-testid="input-bot-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {chartSource === 'custom' && (
                  <FormField
                    control={form.control}
                    name="timeframe"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-300">Timeframe</FormLabel>
                        <div className="flex gap-2">
                          {(['5s', '1m', '5m'] as const).map((tf) => (
                            <Button
                              key={tf}
                              type="button"
                              size="sm"
                              variant={field.value === tf ? 'default' : 'outline'}
                              onClick={() => field.onChange(tf)}
                              className={field.value === tf ? 'bg-blue-600 hover:bg-blue-700' : ''}
                              data-testid={`button-timeframe-${tf}`}
                            >
                              {tf}
                            </Button>
                          ))}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          (Chỉ cho Custom chart)
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                
                {chartSource !== 'custom' && (
                  <div className="rounded-lg border border-gray-700 p-3 bg-gray-900/50">
                    <div className="text-xs text-gray-400">
                      ℹ️ Timeframe được điều khiển bởi widget {chartSource === 'dextools' ? 'DEXTools' : 'DexScreener'}
                    </div>
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="isDemo"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border border-gray-700 p-3">
                      <FormLabel className="text-gray-300">Demo Mode</FormLabel>
                      <FormControl>
                        <Switch checked={field.value ?? false} onCheckedChange={field.onChange} data-testid="switch-demo-mode" />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="initialInvestment"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-300">Vốn ban đầu</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" step="0.01" className="bg-gray-900 border-gray-700" data-testid="input-initial-investment" />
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
                        <FormLabel className="text-gray-300">DCA Amount</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" step="0.01" className="bg-gray-900 border-gray-700" data-testid="input-dca-amount" />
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
                      <FormLabel className="text-gray-300">Max DCA Count</FormLabel>
                      <FormControl>
                        <Input {...field} type="number" value={field.value ?? 0} onChange={(e) => field.onChange(parseInt(e.target.value))} className="bg-gray-900 border-gray-700" data-testid="input-max-dca" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Auto DCA Settings */}
                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-sm font-semibold text-gray-300 mb-3">Auto DCA Settings</h3>
                  
                  <FormField
                    control={form.control}
                    name="dcaBaseDropPercent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-300 text-xs">Base Drop % (0.5-90)</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" step="0.1" className="bg-gray-900 border-gray-700 text-sm" data-testid="input-base-drop" />
                        </FormControl>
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
                          <FormLabel className="text-gray-300 text-xs">Price Multiplier</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.1" className="bg-gray-900 border-gray-700 text-sm" data-testid="input-price-multiplier" />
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
                          <FormLabel className="text-gray-300 text-xs">Money Multiplier</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.1" className="bg-gray-900 border-gray-700 text-sm" data-testid="input-money-multiplier" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Risk Management */}
                <div className="border-t border-gray-700 pt-4">
                  <h3 className="text-sm font-semibold text-gray-300 mb-3">Risk Management</h3>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="takeProfitPercent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-300 text-xs">Take Profit %</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.1" className="bg-gray-900 border-gray-700 text-sm" data-testid="input-take-profit" />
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
                          <FormLabel className="text-gray-300 text-xs">Stop Loss %</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.1" className="bg-gray-900 border-gray-700 text-sm" data-testid="input-stop-loss" />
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
                        <FormLabel className="text-gray-300 text-xs">Auto Restart</FormLabel>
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
                          <FormLabel className="text-gray-300 text-xs">Max Cycles (999999 = ∞)</FormLabel>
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
    </div>
  );
}
