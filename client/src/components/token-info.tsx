import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DexScreenerTokenData } from "@shared/schema";

interface TokenInfoProps {
  chainId: string;
  pairId: string;
}

export function TokenInfo({ chainId, pairId }: TokenInfoProps) {
  const { data: tokenData, isLoading, error, refetch } = useQuery<DexScreenerTokenData>({
    queryKey: ["/api/token", chainId, pairId],
    enabled: !!(chainId && pairId && pairId.length > 10),
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  useEffect(() => {
    if (chainId && pairId && pairId.length > 10) {
      refetch();
    }
  }, [chainId, pairId, refetch]);

  if (!chainId || !pairId || pairId.length <= 10) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center py-8">
            <i className="fas fa-search text-4xl text-muted-foreground mb-4"></i>
            <h3 className="text-lg font-semibold mb-2">Nhập thông tin token</h3>
            <p className="text-muted-foreground">
              Vui lòng chọn chain và nhập pair ID để xem thông tin token
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Thông tin Token</h3>
            <Skeleton className="h-4 w-24" />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center">
              <Skeleton className="w-16 h-16 mx-auto mb-2 rounded-full" />
              <Skeleton className="h-6 w-20 mx-auto mb-1" />
              <Skeleton className="h-4 w-16 mx-auto" />
            </div>
            <div className="space-y-3">
              <div>
                <Skeleton className="h-4 w-16 mb-1" />
                <Skeleton className="h-8 w-24" />
              </div>
              <div>
                <Skeleton className="h-4 w-20 mb-1" />
                <Skeleton className="h-6 w-16" />
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <Skeleton className="h-4 w-20 mb-1" />
                <Skeleton className="h-6 w-24" />
              </div>
              <div>
                <Skeleton className="h-4 w-16 mb-1" />
                <Skeleton className="h-6 w-20" />
              </div>
            </div>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-secondary rounded-lg p-3">
                <Skeleton className="h-3 w-16 mb-2" />
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !tokenData) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center py-8">
            <i className="fas fa-exclamation-triangle text-4xl text-destructive mb-4"></i>
            <h3 className="text-lg font-semibold mb-2">Không tìm thấy token</h3>
            <p className="text-muted-foreground mb-4">
              Không thể tìm thấy thông tin cho pair {pairId} trên {chainId}
            </p>
            <p className="text-sm text-muted-foreground">
              Vui lòng kiểm tra lại thông tin và thử lại
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const formatNumber = (num: number | string) => {
    const n = typeof num === "string" ? parseFloat(num) : num;
    if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
    return `$${n.toFixed(2)}`;
  };

  const formatPrice = (price: string) => {
    const p = parseFloat(price);
    if (p < 0.001) return `$${p.toFixed(8)}`;
    if (p < 1) return `$${p.toFixed(6)}`;
    return `$${p.toFixed(4)}`;
  };

  const formatPercent = (percent: number) => {
    const sign = percent >= 0 ? "+" : "";
    return `${sign}${percent.toFixed(2)}%`;
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Thông tin Token</h3>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-chart-1 rounded-full animate-pulse"></div>
            <span className="text-sm text-muted-foreground">Live</span>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-2 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center">
              {tokenData.info?.imageUrl ? (
                <img 
                  src={tokenData.info.imageUrl} 
                  alt={tokenData.baseToken.symbol}
                  className="w-12 h-12 rounded-full"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                    target.nextElementSibling!.classList.remove("hidden");
                  }}
                />
              ) : null}
              <span 
                className={`text-white font-bold text-lg ${tokenData.info?.imageUrl ? "hidden" : ""}`}
                data-testid="token-symbol-fallback"
              >
                {tokenData.baseToken.symbol[0]}
              </span>
            </div>
            <h4 className="font-semibold" data-testid="token-name">{tokenData.baseToken.name}</h4>
            <p className="text-sm text-muted-foreground" data-testid="token-pair">
              {tokenData.baseToken.symbol}/{tokenData.quoteToken.symbol}
            </p>
            <a 
              href={tokenData.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-primary hover:underline"
              data-testid="link-dexscreener"
            >
              <i className="fas fa-external-link-alt mr-1"></i>DexScreener
            </a>
          </div>
          
          <div>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-muted-foreground">Giá USD</p>
                <p className="text-xl font-bold price-animation" data-testid="token-price">
                  {formatPrice(tokenData.priceUsd)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Thay đổi 24h</p>
                <p 
                  className={`text-lg font-semibold ${
                    tokenData.priceChange.h24 >= 0 ? "trading-green" : "trading-red"
                  }`}
                  data-testid="token-price-change-24h"
                >
                  {formatPercent(tokenData.priceChange.h24)}
                </p>
              </div>
            </div>
          </div>
          
          <div>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-muted-foreground">Market Cap</p>
                <p className="text-lg font-semibold" data-testid="token-market-cap">
                  {formatNumber(tokenData.marketCap)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Liquidity</p>
                <p className="text-lg font-semibold" data-testid="token-liquidity">
                  {formatNumber(tokenData.liquidity.usd)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Trading Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-secondary rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-1">Volume 24h</p>
            <p className="text-sm font-semibold" data-testid="token-volume-24h">
              {formatNumber(tokenData.volume.h24)}
            </p>
          </div>
          <div className="bg-secondary rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-1">Txns 24h</p>
            <p className="text-sm font-semibold" data-testid="token-txns-24h">
              <span className="trading-green">{tokenData.txns.h24.buys.toLocaleString()}</span> / 
              <span className="trading-red ml-1">{tokenData.txns.h24.sells.toLocaleString()}</span>
            </p>
          </div>
          <div className="bg-secondary rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-1">Txns 1h</p>
            <p className="text-sm font-semibold" data-testid="token-txns-1h">
              <span className="trading-green">{tokenData.txns.h1.buys.toLocaleString()}</span> / 
              <span className="trading-red ml-1">{tokenData.txns.h1.sells.toLocaleString()}</span>
            </p>
          </div>
          <div className="bg-secondary rounded-lg p-3">
            <p className="text-xs text-muted-foreground mb-1">Txns 5m</p>
            <p className="text-sm font-semibold" data-testid="token-txns-5m">
              <span className="trading-green">{tokenData.txns.m5.buys}</span> / 
              <span className="trading-red ml-1">{tokenData.txns.m5.sells}</span>
            </p>
          </div>
        </div>

        {/* Price Changes */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          {[
            { label: "5m", value: tokenData.priceChange.m5 },
            { label: "1h", value: tokenData.priceChange.h1 },
            { label: "6h", value: tokenData.priceChange.h6 },
            { label: "24h", value: tokenData.priceChange.h24 },
          ].map((item) => (
            <div key={item.label} className="text-center">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <Badge 
                variant="outline" 
                className={`${
                  item.value >= 0 ? "border-chart-1 text-chart-1" : "border-chart-2 text-chart-2"
                }`}
                data-testid={`token-price-change-${item.label}`}
              >
                {formatPercent(item.value)}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
