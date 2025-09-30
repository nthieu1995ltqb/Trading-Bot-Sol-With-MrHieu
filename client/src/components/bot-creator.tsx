import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { TokenInfo } from "./token-info";
import { RuleBuilder } from "./rule-builder";
import { TradingRulesSchema } from "@shared/schema";

const createBotSchema = z.object({
  name: z.string().min(1, "Tên bot không được để trống"),
  chainId: z.string().min(1, "Vui lòng chọn chain"),
  pairId: z.string().min(1, "Vui lòng nhập pair ID"),
  initialInvestment: z.string().min(1, "Vui lòng nhập số tiền đầu tư"),
  dcaAmount: z.string().min(1, "Vui lòng nhập số tiền DCA"),
  maxDcaCount: z.number().min(1).max(10),
  takeProfitPercent: z.string().min(1, "Vui lòng nhập % chốt lời"),
  stopLossPercent: z.string().min(1, "Vui lòng nhập % cắt lỗ"),
  priceDropTriggerPercent: z.string().optional().refine((val) => {
    if (!val || val === "") return true; // Empty is OK (optional)
    const num = parseFloat(val);
    return !isNaN(num) && num > 0 && num <= 100;
  }, {
    message: "% giảm giá phải từ 0.1 đến 100"
  }),
  buyRules: TradingRulesSchema,
  dcaRules: TradingRulesSchema,
  isDemo: z.boolean(),
  autoRestart: z.boolean(),
  maxRestartCycles: z.number().int().min(1).optional(),
});

type CreateBotForm = z.infer<typeof createBotSchema>;

interface BotCreatorProps {
  isDemo: boolean;
}

export function BotCreator({ isDemo }: BotCreatorProps) {
  const [step, setStep] = useState(1);
  const [customChain, setCustomChain] = useState("");
  const [showCustomChain, setShowCustomChain] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();


  const form = useForm<CreateBotForm>({
    resolver: zodResolver(createBotSchema),
    defaultValues: {
      name: "",
      chainId: "solana",
      pairId: "",
      initialInvestment: "100",
      dcaAmount: "50",
      maxDcaCount: 3,
      takeProfitPercent: "20",
      stopLossPercent: "30",
      priceDropTriggerPercent: "",
      buyRules: [],
      dcaRules: [],
      isDemo: isDemo,
      autoRestart: false,
      maxRestartCycles: 1,
    },
  });

  const createBotMutation = useMutation({
    mutationFn: async (data: CreateBotForm) => {
      const response = await apiRequest("POST", "/api/bots", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Thành công",
        description: "Bot đã được tạo và khởi động thành công!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
      form.reset();
      setStep(1);
    },
    onError: (error) => {
      toast({
        title: "Lỗi",
        description: "Không thể tạo bot. Vui lòng thử lại.",
        variant: "destructive",
      });
      console.error("Error creating bot:", error);
    },
  });

  const onSubmit = (data: CreateBotForm) => {
    createBotMutation.mutate(data);
  };

  const nextStep = () => {
    if (step < 4) {
      setStep(step + 1);
    }
  };

  const prevStep = () => {
    if (step > 1) setStep(step - 1);
  };

  const addCustomChain = () => {
    if (customChain.trim()) {
      form.setValue("chainId", customChain.trim());
      setShowCustomChain(false);
      setCustomChain("");
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-foreground mb-2">Tạo Bot Trade Tự Động</h2>
        <p className="text-muted-foreground">Thiết lập các điều kiện và thông số để bot thực hiện giao dịch tự động</p>
      </div>

      {/* Step Progress */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          {[1, 2, 3, 4].map((stepNum) => (
            <div key={stepNum} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm ${
                step >= stepNum ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}>
                {stepNum}
              </div>
              <span className={`ml-2 text-sm ${step >= stepNum ? "font-medium" : "text-muted-foreground"}`}>
                {stepNum === 1 && "Cấu hình Token"}
                {stepNum === 2 && "Điều kiện mua"}
                {stepNum === 3 && "Cấu hình DCA"}
                {stepNum === 4 && "Chốt lời/Cắt lỗ"}
              </span>
              {stepNum < 4 && <div className="flex-1 h-px bg-border mx-4"></div>}
            </div>
          ))}
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={(e) => {
          e.preventDefault();
          return false;
        }} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Main Configuration */}
            <div className="lg:col-span-2 space-y-6">
              {step === 1 && (
                <>
                  {/* Token Selection */}
                  <Card>
                    <CardContent className="pt-6">
                      <h3 className="text-lg font-semibold mb-4">Chọn Token để Trade</h3>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                          <FormField
                            control={form.control}
                            name="chainId"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Chain ID</FormLabel>
                                <div className="flex space-x-2">
                                  <FormControl>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                      <SelectTrigger data-testid="select-chain-id">
                                        <SelectValue placeholder="Chọn chain" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="solana">Solana</SelectItem>
                                        <SelectItem value="ethereum">Ethereum</SelectItem>
                                        <SelectItem value="bsc">BSC</SelectItem>
                                        <SelectItem value="polygon">Polygon</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </FormControl>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={() => setShowCustomChain(true)}
                                    data-testid="button-add-custom-chain"
                                  >
                                    <i className="fas fa-plus"></i>
                                  </Button>
                                </div>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        
                        <div>
                          <FormField
                            control={form.control}
                            name="pairId"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Pair ID</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Nhập địa chỉ pair (VD: Gmsra1w2AY9BPFoFHtRsBf1QDQHbUV7ay4QgiFPrwCYW)"
                                    className="font-mono text-sm"
                                    data-testid="input-pair-id"
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      </div>

                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem className="mb-4">
                            <FormLabel>Tên Bot</FormLabel>
                            <FormControl>
                              <Input 
                                placeholder="Nhập tên cho bot của bạn"
                                data-testid="input-bot-name"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </CardContent>
                  </Card>

                  <TokenInfo 
                    chainId={form.watch("chainId")} 
                    pairId={form.watch("pairId")} 
                  />
                </>
              )}

              {step === 2 && (
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="text-lg font-semibold mb-4">Điều kiện mua đầu tiên</h3>
                    <p className="text-sm text-muted-foreground mb-6">
                      Thiết lập các điều kiện để bot bắt đầu mua token
                    </p>
                    
                    {/* Điều kiện 1: % Giảm giá */}
                    <div className="mb-6 p-4 border border-primary/30 rounded-lg bg-primary/5">
                      <h4 className="text-sm font-semibold mb-3 text-primary">Điều kiện 1: Giá giảm bao nhiêu % (mỗi 5s)</h4>
                      <FormField
                        control={form.control}
                        name="priceDropTriggerPercent"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>% Giảm giá để kích hoạt (tùy chọn)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.1"
                                min="0"
                                max="100"
                                placeholder="Ví dụ: 5 (nghĩa là giá giảm 5%)"
                                data-testid="input-price-drop-trigger"
                                {...field}
                              />
                            </FormControl>
                            <p className="text-xs text-muted-foreground mt-2">
                              Bot sẽ kiểm tra mỗi 5 giây. Nếu giá giảm đủ % này, sẽ chuyển sang kiểm tra điều kiện 2 bên dưới.
                              Để trống nếu không muốn dùng điều kiện này.
                            </p>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Điều kiện 2: Các thông số khác */}
                    <div className="mb-6 p-4 border border-blue-500/30 rounded-lg bg-blue-500/5">
                      <h4 className="text-sm font-semibold mb-3 text-blue-500">Điều kiện 2: Volume, Txns, và các thông số khác</h4>
                      <p className="text-xs text-muted-foreground mb-4">
                        Nếu điều kiện 1 pass (hoặc không thiết lập), bot sẽ kiểm tra các điều kiện này
                      </p>
                      <FormField
                        control={form.control}
                        name="buyRules"
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <RuleBuilder 
                                rules={field.value}
                                onChange={field.onChange}
                                data-testid="rule-builder-buy"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </CardContent>
                </Card>
              )}

              {step === 3 && (
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="text-lg font-semibold mb-4">Điều kiện DCA (Dollar Cost Averaging)</h3>
                    <p className="text-sm text-muted-foreground mb-6">
                      Thiết lập điều kiện để bot tiếp tục mua thêm khi giá giảm
                    </p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      <FormField
                        control={form.control}
                        name="maxDcaCount"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Số lần DCA tối đa</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="1"
                                max="10"
                                data-testid="input-max-dca-count"
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value))}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="dcaAmount"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Số tiền mỗi lần DCA (USDT)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.01"
                                data-testid="input-dca-amount"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="dcaRules"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <RuleBuilder 
                              rules={field.value}
                              onChange={field.onChange}
                              data-testid="rule-builder-dca"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </Card>
              )}

              {step === 4 && (
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="text-lg font-semibold mb-4">Cấu hình chốt lời và cắt lỗ</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="takeProfitPercent"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Chốt lời (%)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.1"
                                min="1"
                                max="1000"
                                data-testid="input-take-profit"
                                value={field.value}
                                onChange={(e) => field.onChange(e.target.value)}
                                onBlur={field.onBlur}
                                name={field.name}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="stopLossPercent"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Cắt lỗ (%)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.1"
                                min="1"
                                max="100"
                                data-testid="input-stop-loss"
                                value={field.value}
                                onChange={(e) => field.onChange(e.target.value)}
                                onBlur={field.onBlur}
                                name={field.name}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right Column: Trading Configuration */}
            <div className="space-y-6">
              {/* Investment Amount */}
              <Card>
                <CardContent className="pt-6">
                  <h3 className="text-lg font-semibold mb-4">Số tiền đầu tư</h3>
                  
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="initialInvestment"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Lần mua đầu tiên (USDT)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              data-testid="input-initial-investment"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="bg-secondary rounded-lg p-3">
                      <p className="text-sm text-muted-foreground">Tổng vốn tối đa</p>
                      <p className="text-lg font-semibold" data-testid="text-total-capital">
                        {(parseFloat(form.watch("initialInvestment") || "0") + 
                          parseFloat(form.watch("dcaAmount") || "0") * form.watch("maxDcaCount")).toFixed(2)} USDT
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Mua đầu + {form.watch("maxDcaCount")} lần DCA
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Risk Management */}
              <Card>
                <CardContent className="pt-6">
                  <h3 className="text-lg font-semibold mb-4">Quản lý rủi ro</h3>
                  
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="autoRestart"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="checkbox-auto-restart"
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Tự động khởi động lại sau khi hoàn thành</FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />

                    {form.watch("autoRestart") && (
                      <FormField
                        control={form.control}
                        name="maxRestartCycles"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Số chu kỳ tối đa</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="1"
                                placeholder="VD: 3"
                                value={field.value || 1}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                                data-testid="input-max-restart-cycles"
                              />
                            </FormControl>
                            <p className="text-sm text-muted-foreground">
                              Bot sẽ tự động khởi động lại tối đa {field.value || 1} lần sau khi chốt lời/cắt lỗ
                            </p>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Navigation Buttons */}
              <div className="space-y-3">
                {step > 1 && (
                  <Button 
                    type="button" 
                    variant="outline" 
                    className="w-full"
                    onClick={prevStep}
                    data-testid="button-prev-step"
                  >
                    <i className="fas fa-chevron-left mr-2"></i>
                    Bước trước
                  </Button>
                )}
                
                {step < 4 ? (
                  <Button 
                    type="button" 
                    className="w-full"
                    onClick={nextStep}
                    data-testid="button-next-step"
                  >
                    Bước tiếp theo
                    <i className="fas fa-chevron-right ml-2"></i>
                  </Button>
                ) : (
                  <Button 
                    type="button"
                    onClick={() => form.handleSubmit(onSubmit)()}
                    className="w-full bg-gradient-to-r from-chart-1 to-primary"
                    disabled={createBotMutation.isPending}
                    data-testid="button-create-bot"
                  >
                    {createBotMutation.isPending ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        Đang tạo bot...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-play mr-2"></i>
                        Khởi động Bot
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </form>
      </Form>

      {/* Custom Chain Modal */}
      {showCustomChain && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md mx-4">
            <CardContent className="pt-6">
              <h3 className="text-lg font-semibold mb-4">Thêm Chain tùy chỉnh</h3>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="customChain">Tên Chain</Label>
                  <Input
                    id="customChain"
                    value={customChain}
                    onChange={(e) => setCustomChain(e.target.value)}
                    placeholder="VD: avalanche, fantom..."
                    data-testid="input-custom-chain"
                  />
                </div>
                <div className="flex space-x-2">
                  <Button 
                    onClick={addCustomChain}
                    disabled={!customChain.trim()}
                    data-testid="button-confirm-custom-chain"
                  >
                    Thêm
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => setShowCustomChain(false)}
                    data-testid="button-cancel-custom-chain"
                  >
                    Hủy
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
