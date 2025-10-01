import { useState, useEffect } from 'react';

interface DexToolsChartProps {
  chainId: string;
  pairId: string;
  tokenSymbol?: string;
}

export function DexToolsChart({ chainId, pairId, tokenSymbol }: DexToolsChartProps) {
  const [isLoading, setIsLoading] = useState(true);
  
  const chainMap: Record<string, string> = {
    'solana': 'solana',
    'ethereum': 'ether',
    'bsc': 'bsc',
    'polygon': 'polygon',
  };
  
  const mappedChain = chainMap[chainId.toLowerCase()] || 'solana';
  
  const embedUrl = `https://www.dextools.io/widget-chart/en/${mappedChain}/pe-light/${pairId}?theme=dark&chartType=2&chartResolution=30&drawingToolbars=false`;

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 1500);
    return () => clearTimeout(timer);
  }, [pairId]);

  return (
    <div className="relative">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10 rounded-lg">
          <div className="text-sm text-gray-400">Đang tải DEXTools chart...</div>
        </div>
      )}
      <div className="mb-2 flex items-center justify-between px-2">
        <div className="text-sm font-medium text-gray-300">
          {tokenSymbol || 'Token'} / USDT - DEXTools
        </div>
        <a 
          href={`https://www.dextools.io/app/en/${mappedChain}/pair-explorer/${pairId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-400 hover:text-blue-300"
          data-testid="link-open-dextools"
        >
          Mở trên DEXTools ↗
        </a>
      </div>
      <div className="rounded-lg overflow-hidden border border-gray-800">
        <iframe
          src={embedUrl}
          width="100%"
          height="500"
          frameBorder="0"
          title="DEXTools Trading Chart"
          className="bg-black"
          data-testid="iframe-dextools"
          sandbox="allow-scripts allow-same-origin allow-popups"
        />
      </div>
    </div>
  );
}
