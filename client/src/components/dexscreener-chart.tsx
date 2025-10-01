import { useState, useEffect, useRef } from 'react';

interface DexScreenerChartProps {
  chainId: string;
  pairId: string;
  tokenSymbol?: string;
  onFallback?: () => void;
}

export function DexScreenerChart({ chainId, pairId, tokenSymbol, onFallback }: DexScreenerChartProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const fallbackFiredRef = useRef(false);
  const loadedRef = useRef(false);
  const errorTimerRef = useRef<NodeJS.Timeout | null>(null);
  const onFallbackRef = useRef(onFallback);
  
  const embedUrl = `https://dexscreener.com/${chainId}/${pairId}`;

  useEffect(() => {
    onFallbackRef.current = onFallback;
  }, [onFallback]);

  useEffect(() => {
    setIsLoading(true);
    setHasError(false);
    fallbackFiredRef.current = false;
    loadedRef.current = false;
    
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2000);

    errorTimerRef.current = setTimeout(() => {
      if (!fallbackFiredRef.current && !loadedRef.current) {
        setHasError(true);
        fallbackFiredRef.current = true;
        if (onFallbackRef.current) {
          onFallbackRef.current();
        }
      }
    }, 3000);

    return () => {
      clearTimeout(timer);
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
      }
    };
  }, [chainId, pairId]);
  
  const handleIframeLoad = () => {
    loadedRef.current = true;
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }
    setIsLoading(false);
  };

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
          onLoad={handleIframeLoad}
          onError={() => {
            if (!fallbackFiredRef.current && !loadedRef.current) {
              setHasError(true);
              fallbackFiredRef.current = true;
              if (errorTimerRef.current) {
                clearTimeout(errorTimerRef.current);
              }
              if (onFallbackRef.current) {
                onFallbackRef.current();
              }
            }
          }}
        />
      </div>
    </div>
  );
}
