import { useState } from 'react';
import { CandlesChart } from '@/components/candles-chart';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function TradeStudio() {
  const [selectedBot, setSelectedBot] = useState<any>(null);
  const [timeframe, setTimeframe] = useState<'5s' | '1m' | '5m'>('5s');
  
  // Temporary defaults for chart display
  const chainId = 'solana';
  const pairId = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
  const tokenSymbol = 'USDC';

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
          <CandlesChart 
            chainId={chainId}
            pairId={pairId}
            timeframe={timeframe}
            tokenSymbol={tokenSymbol}
          />

          {/* Bottom: Bot Status and Trade History */}
          <div className="mt-4">
            <Tabs defaultValue="status" className="w-full">
              <TabsList className="bg-gray-900 border border-gray-800">
                <TabsTrigger value="status" data-testid="tab-status">
                  Trạng thái Bot
                </TabsTrigger>
                <TabsTrigger value="history" data-testid="tab-history">
                  Lịch sử giao dịch
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="status" className="mt-4">
                <Card className="bg-gray-900/50 border-gray-800 p-4">
                  <div className="text-sm text-gray-400">
                    {selectedBot ? (
                      <div>Bot status sẽ hiển thị ở đây...</div>
                    ) : (
                      <div>Chọn hoặc tạo bot để xem trạng thái</div>
                    )}
                  </div>
                </Card>
              </TabsContent>
              
              <TabsContent value="history" className="mt-4">
                <Card className="bg-gray-900/50 border-gray-800 p-4">
                  <div className="text-sm text-gray-400">
                    {selectedBot ? (
                      <div>Lịch sử giao dịch sẽ hiển thị ở đây...</div>
                    ) : (
                      <div>Chọn bot để xem lịch sử giao dịch</div>
                    )}
                  </div>
                </Card>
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
            <Card className="bg-gray-900/50 border-gray-800 p-4">
              <div className="space-y-4">
                {/* Timeframe Selector */}
                <div>
                  <label className="text-sm font-medium text-gray-300 mb-2 block">
                    Timeframe
                  </label>
                  <div className="flex gap-2">
                    {(['5s', '1m', '5m'] as const).map((tf) => (
                      <Button
                        key={tf}
                        size="sm"
                        variant={timeframe === tf ? 'default' : 'outline'}
                        onClick={() => setTimeframe(tf)}
                        className={timeframe === tf ? 'bg-blue-600 hover:bg-blue-700' : ''}
                        data-testid={`button-timeframe-${tf}`}
                      >
                        {tf}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="text-sm text-gray-400 mt-6">
                  <p>Form cài đặt bot sẽ được thêm vào đây...</p>
                  <p className="mt-2 text-xs">
                    - Token search<br/>
                    - Auto DCA settings<br/>
                    - Risk management<br/>
                    - Start/Stop controls
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
