import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { usePhantomWallet } from "@/hooks/use-phantom-wallet";
import { DemoWallet } from "@shared/schema";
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
  const [showAddUsdtDialog, setShowAddUsdtDialog] = useState(false);
  const [usdtAmount, setUsdtAmount] = useState("");
  const { toast } = useToast();

  const { data: demoWallet } = useQuery<DemoWallet>({
    queryKey: ["/api/wallet/demo"],
    enabled: isDemo,
  });

  const addUsdtMutation = useMutation({
    mutationFn: async (amount: number) => {
      const currentBalance = parseFloat(demoWallet?.usdtBalance || "0");
      const newBalance = currentBalance + amount;
      return await apiRequest('PUT', '/api/wallet/demo', { usdtBalance: newBalance.toString() });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/demo'] });
      setShowAddUsdtDialog(false);
      setUsdtAmount("");
      toast({
        title: "Thành công",
        description: "Đã nạp USDT vào ví demo",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Lỗi",
        description: error.message || "Không thể nạp USDT",
        variant: "destructive",
      });
    },
  });

  const handleAddUsdt = () => {
    if (!usdtAmount) {
      toast({
        title: "Lỗi",
        description: "Vui lòng nhập số tiền",
        variant: "destructive",
      });
      return;
    }

    const amount = parseFloat(usdtAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({
        title: "Lỗi",
        description: "Số tiền phải lớn hơn 0",
        variant: "destructive",
      });
      return;
    }

    addUsdtMutation.mutate(amount);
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
            <p className="text-sm font-medium" data-testid="wallet-address">Ví Demo</p>
            <p className="text-xs text-muted-foreground" data-testid="wallet-balance">
              USDT: ${demoWallet && demoWallet.usdtBalance ? formatBalance(demoWallet.usdtBalance) : "10,000"}
            </p>
          </div>
        </div>

        <Dialog open={showAddUsdtDialog} onOpenChange={setShowAddUsdtDialog}>
          <DialogTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              data-testid="button-add-usdt"
            >
              <Plus className="h-4 w-4 mr-1" />
              Nạp USDT
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nạp USDT vào Ví Demo</DialogTitle>
              <DialogDescription>
                Nhập số tiền USDT bạn muốn nạp vào ví demo
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="usdt-amount">Số tiền USDT *</Label>
                <Input
                  id="usdt-amount"
                  type="number"
                  placeholder="VD: 1000"
                  value={usdtAmount}
                  onChange={(e) => setUsdtAmount(e.target.value)}
                  data-testid="input-usdt-amount"
                  min="0"
                  step="0.01"
                />
                <p className="text-xs text-muted-foreground">
                  Số dư hiện tại: ${demoWallet && demoWallet.usdtBalance ? formatBalance(demoWallet.usdtBalance) : "10,000"}
                </p>
              </div>
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setShowAddUsdtDialog(false)}
                data-testid="button-cancel-add-usdt"
              >
                Hủy
              </Button>
              <Button
                onClick={handleAddUsdt}
                disabled={addUsdtMutation.isPending}
                data-testid="button-confirm-add-usdt"
              >
                {addUsdtMutation.isPending ? "Đang nạp..." : "Nạp USDT"}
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
