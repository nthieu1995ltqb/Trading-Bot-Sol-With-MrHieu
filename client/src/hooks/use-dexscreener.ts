import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { DexScreenerTokenData } from "@shared/schema";

interface UseDexScreenerOptions {
  chainId?: string;
  pairId?: string;
  enabled?: boolean;
  refetchInterval?: number;
}

export function useDexScreener({ 
  chainId, 
  pairId, 
  enabled = true,
  refetchInterval = 5000 
}: UseDexScreenerOptions = {}) {
  const [realtimeData, setRealtimeData] = useState<DexScreenerTokenData | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  // REST API query for initial data and fallback
  const query = useQuery<DexScreenerTokenData>({
    queryKey: ["/api/token", chainId, pairId],
    enabled: enabled && !!(chainId && pairId && pairId.length > 10),
    refetchInterval,
    staleTime: 3000, // Consider data stale after 3 seconds
  });

  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!enabled || !chainId || !pairId || pairId.length <= 10) {
      return;
    }

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      setWsConnected(true);
      console.log("DexScreener WebSocket connected");
      
      // Subscribe to token updates
      ws.send(JSON.stringify({
        type: "SUBSCRIBE_TOKEN",
        chainId,
        pairId
      }));
    };
    
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        if (message.type === "TOKEN_UPDATE" && message.data) {
          // Only update if it's for the current token
          if (message.data.chainId === chainId && message.data.pairAddress === pairId) {
            setRealtimeData(message.data);
          }
        }
      } catch (error) {
        console.error("Error parsing WebSocket message:", error);
      }
    };
    
    ws.onclose = () => {
      setWsConnected(false);
      console.log("DexScreener WebSocket disconnected");
    };
    
    ws.onerror = (error) => {
      console.error("DexScreener WebSocket error:", error);
      setWsConnected(false);
    };
    
    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: "UNSUBSCRIBE_TOKEN",
          chainId,
          pairId
        }));
      }
      ws.close();
    };
  }, [enabled, chainId, pairId]);

  // Return real-time data if available, otherwise REST API data
  const data = realtimeData || query.data;
  
  return {
    data,
    isLoading: query.isLoading,
    error: query.error,
    isConnected: wsConnected,
    refetch: query.refetch,
    // Price change indicators for animations
    priceDirection: realtimeData && query.data 
      ? parseFloat(realtimeData.priceUsd) > parseFloat(query.data.priceUsd) ? "up" : "down"
      : null,
    lastUpdate: realtimeData ? new Date() : null,
  };
}

export function useDexScreenerSearch(chainId: string, query: string) {
  return useQuery<DexScreenerTokenData[]>({
    queryKey: ["/api/search", chainId, query],
    enabled: !!(chainId && query && query.length >= 3),
    staleTime: 30000, // Cache search results for 30 seconds
  });
}

// Hook for multiple token monitoring (for dashboard)
export function useDexScreenerMultiple(tokens: Array<{ chainId: string; pairId: string }>) {
  const [realtimeUpdates, setRealtimeUpdates] = useState<Map<string, DexScreenerTokenData>>(new Map());
  const [wsConnected, setWsConnected] = useState(false);

  useEffect(() => {
    if (!tokens.length) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      setWsConnected(true);
      
      // Subscribe to all tokens
      tokens.forEach(({ chainId, pairId }) => {
        ws.send(JSON.stringify({
          type: "SUBSCRIBE_TOKEN",
          chainId,
          pairId
        }));
      });
    };
    
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        if (message.type === "TOKEN_UPDATE" && message.data) {
          setRealtimeUpdates(prev => {
            const newMap = new Map(prev);
            const key = `${message.data.chainId}:${message.data.pairAddress}`;
            newMap.set(key, message.data);
            return newMap;
          });
        }
      } catch (error) {
        console.error("Error parsing WebSocket message:", error);
      }
    };
    
    ws.onclose = () => {
      setWsConnected(false);
    };
    
    return () => {
      tokens.forEach(({ chainId, pairId }) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: "UNSUBSCRIBE_TOKEN",
            chainId,
            pairId
          }));
        }
      });
      ws.close();
    };
  }, [tokens]);

  const getTokenData = (chainId: string, pairId: string): DexScreenerTokenData | null => {
    const key = `${chainId}:${pairId}`;
    return realtimeUpdates.get(key) || null;
  };

  return {
    getTokenData,
    isConnected: wsConnected,
    updateCount: realtimeUpdates.size,
  };
}
