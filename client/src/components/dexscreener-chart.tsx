import { useState, useEffect } from 'react';

interface DexScreenerChartProps {
  chainId: string;
  pairId: string;
  tokenSymbol?: string;
  onFallback?: () => void;
}

export function DexScreenerChart({ chainId, pairId, tokenSymbol, onFallback }: DexScreenerChartProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  
  const embedUrl = `https://dexscreener.com/${chainId}/${pairId}`;

  useEffect(() => {
    setIsLoading(true);
    setHasError(false);
    
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2000);

    const errorTimer = setTimeout(() => {
      setHasError(true);
      if (onFallback) {
        onFallback();
      }
    }, 5000);

    return () => {
      clearTimeout(timer);
      clearTimeout(errorTimer);
    };
  }, [pairId, onFallback]);

  if (hasError) {
    return (
      <div className="rounded-lg overflow-hidden border border-yellow-700/50 bg-yellow-900/10 p-6">
        <div className="text-center space-y-3">
          <div className="text-yellow-500 text-sm font-semibold">
            ⚠️ DexScreener Embed Bị Chặn
          </div>
          <p className="text-xs text-gray-400">
            DexScreener không cho phép nhúng trực tiếp do chính sách bảo mật (X-Frame-Options).
          </p>
          <p className="text-xs text-gray-500">
            Đang tự động chuyển sang DEXTools widget...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10 rounded-lg">
          <div className="text-sm text-gray-400">
            Đang thử tải DexScreener... (Thử nghiệm)
          </div>
        </div>
      )}
      <div className="mb-2 flex items-center justify-between px-2">
        <div className="text-sm font-medium text-gray-300">
          {tokenSymbol || 'Token'} / USDT - DexScreener (Thử nghiệm)
        </div>
        <a 
          href={embedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-400 hover:text-blue-300"
          data-testid="link-open-dexscreener"
        >
          Mở trên DexScreener ↗
        </a>
      </div>
      <div className="rounded-lg overflow-hidden border border-yellow-700/50">
        <div className="bg-yellow-900/20 px-3 py-2 border-b border-yellow-700/50">
          <p className="text-xs text-yellow-500">
            ⚠️ Chế độ thử nghiệm: DexScreener có thể chặn iframe. Nếu không hiển thị, sẽ tự động chuyển sang DEXTools.
          </p>
        </div>
        <iframe
          src={embedUrl}
          width="100%"
          height="500"
          frameBorder="0"
          title="DexScreener Chart (Experimental)"
          className="bg-black"
          data-testid="iframe-dexscreener"
          sandbox="allow-scripts allow-same-origin allow-popups"
          onError={() => {
            setHasError(true);
            if (onFallback) onFallback();
          }}
        />
      </div>
    </div>
  );
}
