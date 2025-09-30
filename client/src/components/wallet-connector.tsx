import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { usePhantomWallet } from "@/hooks/use-phantom-wallet";
import { DemoWallet, DemoWalletBalance } from "@shared/schema";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Plus } from "lucide-react";

interface WalletConnectorProps {
  isDemo: boolean;
}

export function WalletConnector({ isDemo }: WalletConnectorProps) {
  const { isConnected, connect, disconnect, publicKey } = usePhantomWallet();
  const [isConnecting, setIsConnecting] = useState(false);
  const [showAddTokenDialog, setShowAddTokenDialog] = useState(false);
  const [tokenAddress, setTokenAddress] = useState("");
  const [tokenSymbol, setTokenSymbol] = useState("");
  const [tokenName, setTokenName] = useState("");
  const [balance, setBalance] = useState("");
  const [isFetchingTokenInfo, setIsFetchingTokenInfo] = useState(false);
  const { toast } = useToast();

  const fetchTokenInfo = async (address: string) => {
    if (!address || address.length < 32) return; // Solana addresses are 32-44 chars
    
    setIsFetchingTokenInfo(true);
    try {
      // Try searching on Solana mainnet
      const response = await fetch(`/api/search/solana/${address}`);
      if (response.ok) {
        const results = await response.json();
        if (results.pairs && results.pairs.length > 0) {
          const pair = results.pairs[0];
          // Check if the address matches baseToken or quoteToken
          const isBase = pair.baseToken.address.toLowerCase() === address.toLowerCase();
          const token = isBase ? pair.baseToken : pair.quoteToken;
          
          setTokenSymbol(token.symbol || "");
          setTokenName(token.name || "");
          toast({
            title: "Thành công",
            description: `Đã tìm thấy token: ${token.symbol}`,
          });
        } else {
          toast({
            title: "Không tìm thấy",
            description: "Không tìm thấy thông tin token. Vui lòng nhập thủ công.",
          });
        }
      }
    } catch (error) {
      console.error("Error fetching token info:", error);
      toast({
        title: "Lỗi",
        description: "Không thể tìm thông tin token. Vui lòng nhập thủ công.",
        variant: "destructive",
      });
    } finally {
      setIsFetchingTokenInfo(false);
    }
  };

  const { data: demoWallet } = useQuery<DemoWallet>({
    queryKey: ["/api/wallet/demo"],
    enabled: isDemo,
  });

  const { data: customBalances = [] } = useQuery<DemoWalletBalance[]>({
    queryKey: ["/api/wallet/demo/balances"],
    enabled: isDemo,
  });

  const addTokenMutation = useMutation({
    mutationFn: async (data: { tokenAddress: string; tokenSymbol: string; tokenName: string; balance: string }) => {
      return await apiRequest('POST', '/api/wallet/demo/balances', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/demo/balances'] });
      setShowAddTokenDialog(false);
      setTokenAddress("");
      setTokenSymbol("");
      setTokenName("");
      setBalance("");
      toast({
        title: "Thành công",
        description: "Đã thêm token vào ví demo",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Lỗi",
        description: error.message || "Không thể thêm token",
        variant: "destructive",
      });
    },
  });

  const handleAddToken = () => {
    if (!tokenAddress || !tokenSymbol || !balance) {
      toast({
        title: "Lỗi",
        description: "Vui lòng điền đầy đủ thông tin",
        variant: "destructive",
      });
      return;
    }

    const balanceNum = parseFloat(balance);
    if (isNaN(balanceNum) || balanceNum <= 0) {
      toast({
        title: "Lỗi",
        description: "Số dư phải là số dương",
        variant: "destructive",
      });
      return;
    }

    addTokenMutation.mutate({
      tokenAddress: tokenAddress.trim(),
      tokenSymbol: tokenSymbol.trim().toUpperCase(),
      tokenName: tokenName.trim() || tokenSymbol.trim(),
      balance: balanceNum.toString(),
    });
  };

  const handleConnect = async () => {
    if (isDemo) return; // Demo mode doesn't need wallet connection
    
    setIsConnecting(true);
    try {
      await connect();
    } catch (error) {
      console.error("Failed to connect wallet:", error);
    } finally {
      setIsConnecting(false);
    }
  };

  const formatAddress = (address: string) => {
    if (address.length <= 8) return address;
    return `${address.slice(0, 4)}...${address.slice(-4)}`;
  };

  const formatBalance = (balance: string) => {
    const num = parseFloat(balance);
    return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  if (isDemo) {
    return (
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-3 bg-secondary rounded-lg px-4 py-2">
          <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
            <i className="fas fa-wallet text-white text-sm"></i>
          </div>
          <div>
            <p className="text-sm font-medium" data-testid="wallet-address">Demo Wallet</p>
            <p className="text-xs text-muted-foreground" data-testid="wallet-balance">
              USDT: ${demoWallet && demoWallet.usdtBalance ? formatBalance(demoWallet.usdtBalance) : "10,000"}
              {customBalances.length > 0 && ` +${customBalances.length} token`}
            </p>
          </div>
        </div>

        <Dialog open={showAddTokenDialog} onOpenChange={setShowAddTokenDialog}>
          <DialogTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              data-testid="button-add-token"
            >
              <Plus className="h-4 w-4 mr-1" />
              Thêm Token
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Thêm Token vào Ví Demo</DialogTitle>
              <DialogDescription>
                Nhập địa chỉ token và số dư bạn muốn thêm vào ví demo
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="token-address">Địa chỉ Token *</Label>
                <div className="flex space-x-2">
                  <Input
                    id="token-address"
                    placeholder="VD: EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
                    value={tokenAddress}
                    onChange={(e) => setTokenAddress(e.target.value)}
                    data-testid="input-token-address"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => fetchTokenInfo(tokenAddress)}
                    disabled={!tokenAddress || isFetchingTokenInfo}
                    data-testid="button-fetch-token-info"
                  >
                    {isFetchingTokenInfo ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        Đang tìm...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-search mr-2"></i>
                        Tìm Token
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="token-symbol">Symbol Token *</Label>
                <Input
                  id="token-symbol"
                  placeholder="VD: USDC"
                  value={tokenSymbol}
                  onChange={(e) => setTokenSymbol(e.target.value)}
                  data-testid="input-token-symbol"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="token-name">Tên Token (tùy chọn)</Label>
                <Input
                  id="token-name"
                  placeholder="VD: USD Coin"
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                  data-testid="input-token-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="balance">Số dư *</Label>
                <Input
                  id="balance"
                  type="number"
                  placeholder="VD: 1000"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  data-testid="input-token-balance"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setShowAddTokenDialog(false)}
                data-testid="button-cancel-add-token"
              >
                Hủy
              </Button>
              <Button
                onClick={handleAddToken}
                disabled={addTokenMutation.isPending}
                data-testid="button-confirm-add-token"
              >
                {addTokenMutation.isPending ? "Đang thêm..." : "Thêm Token"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (isConnected && publicKey) {
    return (
      <div className="flex items-center space-x-3 bg-secondary rounded-lg px-4 py-2">
        <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
          <i className="fas fa-wallet text-white text-sm"></i>
        </div>
        <div>
          <p className="text-sm font-medium" data-testid="wallet-address">
            {formatAddress(publicKey.toString())}
          </p>
          <p className="text-xs text-muted-foreground">Phantom Wallet</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={disconnect}
          className="text-xs text-muted-foreground hover:text-foreground"
          data-testid="button-disconnect-wallet"
        >
          Ngắt kết nối
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center space-x-3 bg-secondary rounded-lg px-4 py-2">
      <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
        <i className="fas fa-wallet text-muted-foreground text-sm"></i>
      </div>
      <div>
        <p className="text-sm font-medium text-muted-foreground">Chưa kết nối</p>
        <Button
          size="sm"
          variant="ghost"
          onClick={handleConnect}
          disabled={isConnecting}
          className="text-xs text-primary hover:text-primary/80 p-0 h-auto"
          data-testid="button-connect-phantom"
        >
          {isConnecting ? (
            <>
              <i className="fas fa-spinner fa-spin mr-1"></i>
              Đang kết nối...
            </>
          ) : (
            <>
              <i className="fas fa-plug mr-1"></i>
              Kết nối Phantom
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
