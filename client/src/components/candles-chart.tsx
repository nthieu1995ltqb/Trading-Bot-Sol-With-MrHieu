import { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ISeriesApi, UTCTimestamp, CandlestickSeries } from 'lightweight-charts';
import { CandleData } from '@shared/schema';

interface CandlesChartProps {
  chainId: string;
  pairId: string;
  timeframe: '5s' | '1m' | '5m';
  tokenSymbol?: string;
}

export function CandlesChart({ chainId, pairId, timeframe, tokenSymbol }: CandlesChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 500,
      layout: {
        background: { color: '#0a0a0a' },
        textColor: '#d1d5db',
      },
      grid: {
        vertLines: { color: '#1f2937' },
        horzLines: { color: '#1f2937' },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: timeframe === '5s',
        borderColor: '#374151',
      },
      rightPriceScale: {
        borderColor: '#374151',
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#ef4444',
      borderUpColor: '#10b981',
      borderDownColor: '#ef4444',
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ 
          width: chartContainerRef.current.clientWidth 
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [timeframe]);

  useEffect(() => {
    const fetchCandles = async () => {
      try {
        setIsLoading(true);
        const response = await fetch(`/api/candles/${chainId}/${pairId}?timeframe=${timeframe}`);
        if (!response.ok) throw new Error('Failed to fetch candles');
        
        const candles: CandleData[] = await response.json();
        
        const candlestickData = candles.map(candle => ({
          time: candle.time as UTCTimestamp,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
        }));

        if (candleSeriesRef.current && candlestickData.length > 0) {
          candleSeriesRef.current.setData(candlestickData);
          chartRef.current?.timeScale().fitContent();
        }
        
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching candles:', error);
        setIsLoading(false);
      }
    };

    fetchCandles();

    const intervalMs = timeframe === '5s' ? 5000 : timeframe === '1m' ? 60000 : 300000;
    const interval = setInterval(fetchCandles, intervalMs);

    return () => clearInterval(interval);
  }, [chainId, pairId, timeframe]);

  return (
    <div className="relative">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
          <div className="text-sm text-gray-400">Đang tải biểu đồ...</div>
        </div>
      )}
      <div className="mb-2 flex items-center justify-between px-2">
        <div className="text-sm font-medium text-gray-300">
          {tokenSymbol || 'Token'} / USDT
        </div>
        <div className="text-xs text-gray-500 uppercase">
          Timeframe: {timeframe}
        </div>
      </div>
      <div ref={chartContainerRef} className="rounded-lg overflow-hidden border border-gray-800" />
    </div>
  );
}
