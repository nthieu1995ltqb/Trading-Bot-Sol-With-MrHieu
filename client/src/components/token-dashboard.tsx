import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowUp, ArrowDown, ExternalLink, TrendingUp, DollarSign, Activity, Clock, Droplets } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import type { DexScreenerTokenData, TradingRules } from '@shared/schema';
import { TradingConditionsPanel } from './trading-conditions-panel';
import { evaluateCategoryRules } from '@/lib/ruleEvaluator';

interface TokenDashboardProps {
  chainId: string;
  pairId: string;
  tokenSymbol?: string;
}

const INTERVAL_OPTIONS = [
  { value: 1000, label: '1 giây' },
  { value: 5000, label: '5 giây' },
  { value: 10000, label: '10 giây' },
  { value: 30000, label: '30 giây' },
  { value: 60000, label: '1 phút' },
  { value: 300000, label: '5 phút' },
  { value: 1800000, label: '30 phút' },
  { value: 3600000, label: '1 giờ' },
  { value: 14400000, label: '4 giờ' },
  { value: 86400000, label: '1 ngày' },
];

export function TokenDashboard({ chainId, pairId, tokenSymbol }: TokenDashboardProps) {
  const [updateInterval, setUpdateInterval] = useState<number>(() => {
    const saved = localStorage.getItem('tokenDashboardInterval');
    return saved ? parseInt(saved) : 5000; // Default 5s
  });

  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  
  const [tradingConditions, setTradingConditions] = useState<TradingRules>(() => {
    const saved = localStorage.getItem('tradingConditions');
    return saved ? JSON.parse(saved) : [];
  });

  // Listen for changes to trading conditions
  useEffect(() => {
    const handleStorageChange = () => {
      const saved = localStorage.getItem('tradingConditions');
      if (saved) {
        setTradingConditions(JSON.parse(saved));
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    // Also listen for custom event for same-tab updates
    window.addEventListener('tradingConditionsChanged' as any, handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('tradingConditionsChanged' as any, handleStorageChange);
    };
  }, []);

  // Save interval preference
  useEffect(() => {
    localStorage.setItem('tokenDashboardInterval', updateInterval.toString());
  }, [updateInterval]);

  const { data: tokenData, isLoading, error, isFetching } = useQuery<DexScreenerTokenData>({
    queryKey: ['/api/token', chainId, pairId, updateInterval],
    queryFn: async () => {
      const res = await fetch(`/api/token/${chainId}/${pairId}?ttl=${updateInterval}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error(`${res.status}: ${res.statusText}`);
      }
      return res.json();
    },
    refetchInterval: updateInterval,
    refetchIntervalInBackground: true,
  });

  useEffect(() => {
    if (tokenData) {
      setLastUpdate(new Date());
    }
  }, [tokenData]);

  const formatPrice = (price: string | number | undefined) => {
    if (!price) return 'N/A';
    const num = typeof price === 'string' ? parseFloat(price) : price;
    return `$${num.toFixed(8)}`;
  };

  const formatNumber = (num: number | undefined) => {
    if (!num) return 'N/A';
    if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(2)}K`;
    return num.toFixed(2);
  };

  const formatPercent = (percent: number | undefined) => {
    if (percent === undefined) return 'N/A';
    const formatted = percent.toFixed(2);
    const isPositive = percent >= 0;
    return (
      <span className={`flex items-center gap-1 ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
        {isPositive ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
        {formatted}%
      </span>
    );
  };

  if (isLoading && !tokenData) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" data-testid="alert-token-error">
        <AlertDescription>
          Không thể tải dữ liệu token. Vui lòng thử lại sau.
        </AlertDescription>
      </Alert>
    );
  }

  if (!tokenData) {
    return (
      <Alert data-testid="alert-no-data">
        <AlertDescription>
          Không tìm thấy dữ liệu token cho cặp này.
        </AlertDescription>
      </Alert>
    );
  }

  // Evaluate condition categories
  const isPriceSatisfied = tradingConditions.length > 0 && evaluateCategoryRules(tradingConditions, tokenData, 'price');
  const isVolumeSatisfied = tradingConditions.length > 0 && evaluateCategoryRules(tradingConditions, tokenData, 'volume');
  const isTxnsSatisfied = tradingConditions.length > 0 && evaluateCategoryRules(tradingConditions, tokenData, 'transactions');
  const isLiquiditySatisfied = tradingConditions.length > 0 && evaluateCategoryRules(tradingConditions, tokenData, 'liquidity');
  const isMarketCapSatisfied = tradingConditions.length > 0 && evaluateCategoryRules(tradingConditions, tokenData, 'marketCap');

  return (
    <div className="space-y-4" data-testid="token-dashboard">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-gradient-to-r from-blue-900/20 to-purple-900/20 rounded-lg p-4 border border-blue-800/30">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-white" data-testid="text-token-name">
              {tokenData.baseToken.symbol || tokenSymbol}
            </h2>
            {tokenData.baseToken.name && (
              <span className="text-sm text-gray-400">({tokenData.baseToken.name})</span>
            )}
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-green-400" data-testid="text-token-price">
              {formatPrice(tokenData.priceUsd)}
            </span>
            <span className="text-lg" data-testid="text-price-change-24h">
              {formatPercent(tokenData.priceChange?.h24)}
            </span>
          </div>
          <div className="text-xs text-gray-500" data-testid="text-last-update">
            Cập nhật lần cuối: {lastUpdate.toLocaleTimeString('vi-VN')}
            {isFetching && <span className="ml-2 text-blue-400">(Đang làm mới...)</span>}
          </div>
        </div>
        
        <div className="flex flex-col items-end gap-2">
          <label className="text-xs text-gray-400">Tần suất cập nhật</label>
          <Select 
            value={updateInterval.toString()} 
            onValueChange={(v) => setUpdateInterval(parseInt(v))}
          >
            <SelectTrigger className="w-[150px]" data-testid="select-update-interval">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INTERVAL_OPTIONS.map(option => (
                <SelectItem 
                  key={option.value} 
                  value={option.value.toString()}
                  data-testid={`interval-option-${option.value}`}
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Trading Conditions */}
      <TradingConditionsPanel />

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Price Changes */}
        <Card 
          data-testid="card-price-changes" 
          className={`transition-all duration-300 ${isPriceSatisfied ? 'bg-gradient-to-br from-blue-900/40 to-blue-800/20 border-blue-500/50 shadow-lg shadow-blue-500/20' : ''}`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className={`w-4 h-4 ${isPriceSatisfied ? 'text-blue-300' : 'text-blue-400'}`} />
              Thay đổi giá
              {isPriceSatisfied && <span className="ml-auto text-xs text-blue-300">✓ Đạt</span>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">5 phút:</span>
              <span data-testid="text-price-change-m5">{formatPercent(tokenData.priceChange?.m5)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">1 giờ:</span>
              <span data-testid="text-price-change-h1">{formatPercent(tokenData.priceChange?.h1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">6 giờ:</span>
              <span data-testid="text-price-change-h6">{formatPercent(tokenData.priceChange?.h6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">24 giờ:</span>
              <span data-testid="text-price-change-h24">{formatPercent(tokenData.priceChange?.h24)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Volume */}
        <Card 
          data-testid="card-volume"
          className={`transition-all duration-300 ${isVolumeSatisfied ? 'bg-gradient-to-br from-green-900/40 to-green-800/20 border-green-500/50 shadow-lg shadow-green-500/20' : ''}`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className={`w-4 h-4 ${isVolumeSatisfied ? 'text-green-300' : 'text-green-400'}`} />
              Khối lượng giao dịch
              {isVolumeSatisfied && <span className="ml-auto text-xs text-green-300">✓ Đạt</span>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">5 phút:</span>
              <span className="text-white" data-testid="text-volume-m5">${formatNumber(tokenData.volume?.m5)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">1 giờ:</span>
              <span className="text-white" data-testid="text-volume-h1">${formatNumber(tokenData.volume?.h1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">6 giờ:</span>
              <span className="text-white" data-testid="text-volume-h6">${formatNumber(tokenData.volume?.h6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">24 giờ:</span>
              <span className="text-white" data-testid="text-volume-h24">${formatNumber(tokenData.volume?.h24)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Liquidity */}
        <Card 
          data-testid="card-liquidity"
          className={`transition-all duration-300 ${isLiquiditySatisfied ? 'bg-gradient-to-br from-cyan-900/40 to-cyan-800/20 border-cyan-500/50 shadow-lg shadow-cyan-500/20' : ''}`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Droplets className={`w-4 h-4 ${isLiquiditySatisfied ? 'text-cyan-300' : 'text-cyan-400'}`} />
              Thanh khoản
              {isLiquiditySatisfied && <span className="ml-auto text-xs text-cyan-300">✓ Đạt</span>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">USD:</span>
              <span className="text-white" data-testid="text-liquidity-usd">${formatNumber(tokenData.liquidity?.usd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Base:</span>
              <span className="text-white" data-testid="text-liquidity-base">{formatNumber(tokenData.liquidity?.base)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Quote:</span>
              <span className="text-white" data-testid="text-liquidity-quote">{formatNumber(tokenData.liquidity?.quote)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Transactions */}
        <Card 
          data-testid="card-transactions"
          className={`transition-all duration-300 ${isTxnsSatisfied ? 'bg-gradient-to-br from-purple-900/40 to-purple-800/20 border-purple-500/50 shadow-lg shadow-purple-500/20' : ''}`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className={`w-4 h-4 ${isTxnsSatisfied ? 'text-purple-300' : 'text-purple-400'}`} />
              Giao dịch
              {isTxnsSatisfied && <span className="ml-auto text-xs text-purple-300">✓ Đạt</span>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">5 phút:</span>
              <span className="text-white" data-testid="text-txns-m5">
                <span className="text-green-400">{tokenData.txns?.m5?.buys || 0}</span>
                {' / '}
                <span className="text-red-400">{tokenData.txns?.m5?.sells || 0}</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">1 giờ:</span>
              <span className="text-white" data-testid="text-txns-h1">
                <span className="text-green-400">{tokenData.txns?.h1?.buys || 0}</span>
                {' / '}
                <span className="text-red-400">{tokenData.txns?.h1?.sells || 0}</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">6 giờ:</span>
              <span className="text-white" data-testid="text-txns-h6">
                <span className="text-green-400">{tokenData.txns?.h6?.buys || 0}</span>
                {' / '}
                <span className="text-red-400">{tokenData.txns?.h6?.sells || 0}</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">24 giờ:</span>
              <span className="text-white" data-testid="text-txns-h24">
                <span className="text-green-400">{tokenData.txns?.h24?.buys || 0}</span>
                {' / '}
                <span className="text-red-400">{tokenData.txns?.h24?.sells || 0}</span>
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Market Data */}
        <Card 
          data-testid="card-market-data"
          className={`transition-all duration-300 ${isMarketCapSatisfied ? 'bg-gradient-to-br from-yellow-900/40 to-yellow-800/20 border-yellow-500/50 shadow-lg shadow-yellow-500/20' : ''}`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className={`w-4 h-4 ${isMarketCapSatisfied ? 'text-yellow-300' : 'text-yellow-400'}`} />
              Dữ liệu thị trường
              {isMarketCapSatisfied && <span className="ml-auto text-xs text-yellow-300">✓ Đạt</span>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">FDV:</span>
              <span className="text-white" data-testid="text-fdv">${formatNumber(tokenData.fdv)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Market Cap:</span>
              <span className="text-white" data-testid="text-market-cap">${formatNumber(tokenData.marketCap)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">DEX:</span>
              <span className="text-white capitalize" data-testid="text-dex-id">{tokenData.dexId || 'N/A'}</span>
            </div>
          </CardContent>
        </Card>

        {/* Pool Info */}
        <Card data-testid="card-pool-info">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="w-4 h-4 text-orange-400" />
              Thông tin Pool
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">Tuổi pool:</span>
              <span className="text-white" data-testid="text-pool-age">
                {tokenData.pairCreatedAt
                  ? formatDistanceToNow(new Date(tokenData.pairCreatedAt), { locale: vi, addSuffix: true })
                  : 'N/A'}
              </span>
            </div>
            {tokenData.url && (
              <a
                href={tokenData.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-blue-400 hover:text-blue-300 transition-colors"
                data-testid="link-dexscreener"
              >
                <ExternalLink className="w-3 h-3" />
                Xem trên DexScreener
              </a>
            )}
            {tokenData.info?.websites && tokenData.info.websites.length > 0 && (
              <a
                href={tokenData.info.websites[0].url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-blue-400 hover:text-blue-300 transition-colors"
                data-testid="link-website"
              >
                <ExternalLink className="w-3 h-3" />
                Website
              </a>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
