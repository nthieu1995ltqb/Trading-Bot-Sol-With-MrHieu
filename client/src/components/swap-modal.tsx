import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface SwapModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDemo: boolean;
}

interface Token {
  symbol: string;
  name: string;
  balance: number;
  color: string;
}

const DEMO_TOKENS: Token[] = [
  { symbol: "USDT", name: "Tether USD", balance: 1000, color: "bg-green-500" },
  { symbol: "SOL", name: "Solana", balance: 5.2, color: "bg-purple-500" },
  { symbol: "USDC", name: "USD Coin", balance: 500, color: "bg-blue-500" },
  { symbol: "WURK", name: "WURK Token", balance: 0, color: "bg-pink-500" },
];

export function SwapModal({ isOpen, onClose, isDemo }: SwapModalProps) {
  const [fromToken, setFromToken] = useState("USDT");
  const [toToken, setToToken] = useState("WURK");
  const [fromAmount, setFromAmount] = useState("100");
  const [toAmount, setToAmount] = useState("130209.67");
  const [isSwapping, setIsSwapping] = useState(false);
  const { toast } = useToast();

  const fromTokenData = DEMO_TOKENS.find(t => t.symbol === fromToken);
  const toTokenData = DEMO_TOKENS.find(t => t.symbol === toToken);

  const handleSwap = async () => {
    if (!isDemo) {
      toast({
        title: "Chức năng chưa khả dụng",
        description: "Swap thực chiến sẽ được triển khai trong phiên bản tiếp theo.",
        variant: "destructive",
      });
      return;
    }

    setIsSwapping(true);
    
    // Simulate swap delay
    setTimeout(() => {
      toast({
        title: "Swap thành công!",
        description: `Đã hoán đổi ${fromAmount} ${fromToken} thành ${toAmount} ${toToken}`,
      });
      setIsSwapping(false);
      onClose();
    }, 2000);
  };

  const swapTokens = () => {
    const tempToken = fromToken;
    const tempAmount = fromAmount;
    setFromToken(toToken);
    setToToken(tempToken);
    setFromAmount(toAmount);
    setToAmount(tempAmount);
  };

  const calculateExchangeRate = () => {
    const from = parseFloat(fromAmount) || 0;
    const to = parseFloat(toAmount) || 0;
    if (from === 0) return "0";
    return (to / from).toFixed(2);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md" data-testid="swap-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Swap Token</span>
            {isDemo && (
              <span className="text-xs bg-orange-500 text-white px-2 py-1 rounded">
                DEMO
              </span>
            )}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* From Token */}
          <div className="bg-secondary rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Từ</span>
              <span className="text-sm text-muted-foreground" data-testid="from-balance">
                Số dư: {fromTokenData?.balance.toLocaleString()} {fromToken}
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <Input
                type="number"
                placeholder="0.00"
                value={fromAmount}
                onChange={(e) => setFromAmount(e.target.value)}
                className="flex-1 bg-transparent text-2xl font-semibold border-0 px-0 focus-visible:ring-0"
                data-testid="input-from-amount"
              />
              <Select value={fromToken} onValueChange={setFromToken}>
                <SelectTrigger className="w-auto bg-background" data-testid="select-from-token">
                  <div className="flex items-center space-x-2">
                    <div className={`w-6 h-6 ${fromTokenData?.color} rounded-full`}></div>
                    <span className="font-medium">{fromToken}</span>
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {DEMO_TOKENS.map((token) => (
                    <SelectItem key={token.symbol} value={token.symbol}>
                      <div className="flex items-center space-x-2">
                        <div className={`w-4 h-4 ${token.color} rounded-full`}></div>
                        <span>{token.symbol}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Swap Arrow */}
          <div className="flex justify-center">
            <Button
              variant="outline"
              size="icon"
              onClick={swapTokens}
              className="rounded-full"
              data-testid="button-swap-tokens"
            >
              <i className="fas fa-arrow-down"></i>
            </Button>
          </div>
          
          {/* To Token */}
          <div className="bg-secondary rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">Đến</span>
              <span className="text-sm text-muted-foreground" data-testid="to-balance">
                Số dư: {toTokenData?.balance.toLocaleString()} {toToken}
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <Input
                type="number"
                placeholder="0.00"
                value={toAmount}
                onChange={(e) => setToAmount(e.target.value)}
                className="flex-1 bg-transparent text-2xl font-semibold border-0 px-0 focus-visible:ring-0"
                data-testid="input-to-amount"
              />
              <Select value={toToken} onValueChange={setToToken}>
                <SelectTrigger className="w-auto bg-background" data-testid="select-to-token">
                  <div className="flex items-center space-x-2">
                    <div className={`w-6 h-6 ${toTokenData?.color} rounded-full`}></div>
                    <span className="font-medium">{toToken}</span>
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {DEMO_TOKENS.map((token) => (
                    <SelectItem key={token.symbol} value={token.symbol}>
                      <div className="flex items-center space-x-2">
                        <div className={`w-4 h-4 ${token.color} rounded-full`}></div>
                        <span>{token.symbol}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Swap Details */}
          <div className="bg-secondary rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Tỷ lệ</span>
              <span data-testid="exchange-rate">
                1 {fromToken} = {calculateExchangeRate()} {toToken}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Slippage</span>
              <span>5.0%</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Phí giao dịch</span>
              <span>~0.002 SOL</span>
            </div>
          </div>
          
          <Button
            onClick={handleSwap}
            disabled={isSwapping || !fromAmount || parseFloat(fromAmount) <= 0}
            className="w-full"
            data-testid="button-execute-swap"
          >
            {isSwapping ? (
              <>
                <i className="fas fa-spinner fa-spin mr-2"></i>
                Đang thực hiện swap...
              </>
            ) : (
              "Swap Token"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
