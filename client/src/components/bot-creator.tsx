import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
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
import { getTradingConditions } from "./trading-conditions-panel";

const createBotSchema = z.object({
  name: z.string().default("Trading Bot"),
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
  dcaMode: z.enum(["manual", "auto"]),
  dcaBaseDropPercent: z.string().optional().refine((val) => {
    if (!val || val === "") return true;
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0.5 && num <= 90;
  }, {
    message: "% giảm giá DCA phải từ 0.5 đến 90"
  }),
  dcaPriceStepMultiplier: z.string().optional().refine((val) => {
    if (!val || val === "") return true;
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0.1 && num <= 2;
  }, {
    message: "Hệ số bước giá phải từ 0.1 đến 2"
  }),
  dcaMoneyMultiplier: z.string().optional().refine((val) => {
    if (!val || val === "") return true;
    const num = parseFloat(val);
    return !isNaN(num) && num >= 1 && num <= 10;
  }, {
    message: "Hệ số nhân tiền phải từ 1 đến 10"
  }),
  isDemo: z.boolean(),
  autoRestart: z.boolean(),
  maxRestartCycles: z.number().int().min(1).optional(),
}).superRefine((data, ctx) => {
  if (data.dcaMode === "auto") {
    if (!data.dcaBaseDropPercent || data.dcaBaseDropPercent === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng nhập % giảm giá DCA lần 1",
        path: ["dcaBaseDropPercent"],
      });
    }
    if (!data.dcaPriceStepMultiplier || data.dcaPriceStepMultiplier === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng nhập hệ số bước giá",
        path: ["dcaPriceStepMultiplier"],
      });
    }
    if (!data.dcaMoneyMultiplier || data.dcaMoneyMultiplier === "") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng nhập hệ số nhân tiền",
        path: ["dcaMoneyMultiplier"],
      });
    }
  }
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
      buyRules: getTradingConditions(),
      dcaRules: getTradingConditions(),
      dcaMode: "auto",
      dcaBaseDropPercent: "5",
      dcaPriceStepMultiplier: "1",
      dcaMoneyMultiplier: "1",
      isDemo: isDemo,
      autoRestart: false,
      maxRestartCycles: 1,
    },
  });

  const chainId = form.watch("chainId");
  const pairId = form.watch("pairId");

  const { data: tokenData } = useQuery<any>({
    queryKey: ["/api/token", chainId, pairId],
    enabled: !!(chainId && pairId && pairId.length > 10),
  });

  useEffect(() => {
    if (tokenData && tokenData.baseToken && tokenData.baseToken.symbol) {
      form.setValue("name", tokenData.baseToken.symbol);
    } else if (pairId && pairId.length > 10) {
      form.setValue("name", `Bot-${pairId.slice(0, 8)}`);
    }
  }, [tokenData, pairId, form]);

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
                                    placeholder="Địa chỉ pair trên DexScreener"
                                    className="font-mono text-sm h-9"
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
                    </CardContent>
                  </Card>

                  <TokenInfo 
                    chainId={chainId} 
                    pairId={pairId} 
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
                                placeholder="Phần trăm giảm giá"
                                className="h-9"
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
                    
                    {/* DCA Mode Toggle */}
                    <div className="mb-6">
                      <FormField
                        control={form.control}
                        name="dcaMode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Chế độ DCA</FormLabel>
                            <Select value={field.value} onValueChange={field.onChange}>
                              <FormControl>
                                <SelectTrigger data-testid="select-dca-mode">
                                  <SelectValue placeholder="Chọn chế độ DCA" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="manual">Thủ công</SelectItem>
                                <SelectItem value="auto">Tự động (Hệ số nhân)</SelectItem>
                              </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground mt-1">
                              {field.value === "manual" 
                                ? "Tự nhập điều kiện DCA chi tiết" 
                                : "Sử dụng hệ số nhân để tự động tính toán các lần DCA"}
                            </p>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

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
                                placeholder="Số lần DCA"
                                className="h-9"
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
                            <FormLabel>
                              {form.watch("dcaMode") === "auto" 
                                ? "Số tiền DCA cơ sở (USDT)" 
                                : "Số tiền mỗi lần DCA (USDT)"}
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                step="0.01"
                                placeholder="Số tiền USDT"
                                className="h-9"
                                data-testid="input-dca-amount"
                                {...field}
                              />
                            </FormControl>
                            <p className="text-xs text-muted-foreground mt-1">
                              {form.watch("dcaMode") === "auto" && "Số tiền này sẽ được nhân với hệ số để tính các lần DCA tiếp theo"}
                            </p>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Auto Mode Inputs */}
                    {form.watch("dcaMode") === "auto" && (
                      <div className="border rounded-lg p-4 mb-6 bg-blue-500/5">
                        <h4 className="text-sm font-semibold mb-4 text-blue-500">Cấu hình hệ số tự động</h4>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <FormField
                            control={form.control}
                            name="dcaBaseDropPercent"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>% giảm giá DCA lần 1</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.1"
                                    min="0.5"
                                    max="90"
                                    placeholder="Phần trăm giảm"
                                    className="h-9"
                                    data-testid="input-dca-base-drop"
                                    {...field}
                                  />
                                </FormControl>
                                <p className="text-xs text-muted-foreground mt-1">
                                  Giá giảm bao nhiêu % thì DCA lần 1
                                </p>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="dcaPriceStepMultiplier"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Hệ số bước giá</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0.1"
                                    max="2"
                                    placeholder="Hệ số bước"
                                    className="h-9"
                                    data-testid="input-price-step-multiplier"
                                    {...field}
                                  />
                                </FormControl>
                                <p className="text-xs text-muted-foreground mt-1">
                                  Nhân với % giảm trước đó (0.9 = giảm thêm 10%)
                                </p>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="dcaMoneyMultiplier"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Hệ số nhân tiền</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.1"
                                    min="1"
                                    max="10"
                                    placeholder="Hệ số nhân"
                                    className="h-9"
                                    data-testid="input-money-multiplier"
                                    {...field}
                                  />
                                </FormControl>
                                <p className="text-xs text-muted-foreground mt-1">
                                  Số tiền DCA mỗi lần nhân với hệ số này
                                </p>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        {/* Preview Table */}
                        <DCAPreviewTable
                          baseDrop={parseFloat(form.watch("dcaBaseDropPercent") || "0")}
                          priceStepMultiplier={parseFloat(form.watch("dcaPriceStepMultiplier") || "1")}
                          moneyMultiplier={parseFloat(form.watch("dcaMoneyMultiplier") || "1")}
                          baseAmount={parseFloat(form.watch("dcaAmount") || "0")}
                          maxCount={form.watch("maxDcaCount")}
                        />
                      </div>
                    )}

                    {/* Manual Mode - Rule Builder */}
                    {form.watch("dcaMode") === "manual" && (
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
                    )}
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
                                placeholder="Phần trăm lãi"
                                className="h-9"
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
                                placeholder="Phần trăm lỗ"
                                className="h-9"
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
                              placeholder="Số tiền USDT"
                              className="h-9"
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
                        {(() => {
                          const initial = parseFloat(form.watch("initialInvestment") || "0");
                          const dcaMode = form.watch("dcaMode");
                          const dcaAmount = parseFloat(form.watch("dcaAmount") || "0");
                          const maxCount = form.watch("maxDcaCount");
                          
                          if (dcaMode === "auto") {
                            const moneyMultiplier = parseFloat(form.watch("dcaMoneyMultiplier") || "1");
                            let total = initial;
                            let currentAmount = dcaAmount;
                            
                            for (let i = 0; i < maxCount; i++) {
                              total += currentAmount;
                              currentAmount *= moneyMultiplier;
                            }
                            
                            return total.toFixed(2);
                          }
                          
                          return (initial + dcaAmount * maxCount).toFixed(2);
                        })()} USDT
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Mua đầu + {form.watch("maxDcaCount")} lần DCA
                        {form.watch("dcaMode") === "auto" && " (tự động tăng dần)"}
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
                    <div className="space-y-3">
                      <label className="text-sm font-medium">Chu kì giao dịch</label>
                      <p className="text-xs text-muted-foreground">
                        1 chu kì kết thúc khi lệnh chốt lời hoặc cắt lỗ được thực hiện
                      </p>
                      
                      <div className="space-y-3">
                        <div className="flex items-center space-x-2">
                          <input
                            type="radio"
                            id="cycle-single"
                            name="cycleMode"
                            checked={!form.watch("autoRestart")}
                            onChange={() => {
                              form.setValue("autoRestart", false);
                              form.setValue("maxRestartCycles", 1);
                            }}
                            data-testid="radio-cycle-single"
                            className="h-4 w-4"
                          />
                          <label htmlFor="cycle-single" className="text-sm cursor-pointer">
                            1 chu kì (dừng sau khi chốt lời/cắt lỗ)
                          </label>
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <input
                            type="radio"
                            id="cycle-unlimited"
                            name="cycleMode"
                            checked={form.watch("autoRestart") && (!form.watch("maxRestartCycles") || form.watch("maxRestartCycles") === 999999)}
                            onChange={() => {
                              form.setValue("autoRestart", true);
                              form.setValue("maxRestartCycles", 999999);
                            }}
                            data-testid="radio-cycle-unlimited"
                            className="h-4 w-4"
                          />
                          <label htmlFor="cycle-unlimited" className="text-sm cursor-pointer">
                            Vô hạn (chạy liên tục)
                          </label>
                        </div>
                        
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <input
                              type="radio"
                              id="cycle-custom"
                              name="cycleMode"
                              checked={form.watch("autoRestart") && !!form.watch("maxRestartCycles") && form.watch("maxRestartCycles") !== 999999}
                              onChange={() => {
                                form.setValue("autoRestart", true);
                                form.setValue("maxRestartCycles", 3);
                              }}
                              data-testid="radio-cycle-custom"
                              className="h-4 w-4"
                            />
                            <label htmlFor="cycle-custom" className="text-sm cursor-pointer">
                              Tùy chỉnh số chu kì
                            </label>
                          </div>
                          
                          {form.watch("autoRestart") && !!form.watch("maxRestartCycles") && form.watch("maxRestartCycles") !== 999999 && (
                            <FormField
                              control={form.control}
                              name="maxRestartCycles"
                              render={({ field }) => (
                                <FormItem className="ml-6">
                                  <FormControl>
                                    <Input
                                      type="number"
                                      min="1"
                                      max="100"
                                      placeholder="Nhập số chu kì"
                                      value={field.value === 999999 ? 1 : field.value || 1}
                                      onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                                      data-testid="input-max-cycles"
                                      className="w-32"
                                    />
                                  </FormControl>
                                  <p className="text-xs text-muted-foreground">
                                    Bot sẽ chạy {field.value === 999999 ? 1 : field.value || 1} chu kì rồi tự động hoàn tất
                                  </p>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          )}
                        </div>
                      </div>
                    </div>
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

// DCA Preview Table Component
interface DCAPreviewTableProps {
  baseDrop: number;
  priceStepMultiplier: number;
  moneyMultiplier: number;
  baseAmount: number;
  maxCount: number;
}

function DCAPreviewTable({ baseDrop, priceStepMultiplier, moneyMultiplier, baseAmount, maxCount }: DCAPreviewTableProps) {
  if (!baseDrop || !priceStepMultiplier || !moneyMultiplier || !baseAmount || !maxCount) {
    return (
      <div className="mt-4 p-4 bg-secondary/50 rounded-lg text-center text-sm text-muted-foreground">
        Nhập đầy đủ thông tin để xem bảng tính toán DCA
      </div>
    );
  }

  const dcaLevels = [];
  let cumulativeAmount = 0;

  for (let i = 0; i < maxCount; i++) {
    // Calculate drop threshold for this DCA level (from last buy)
    const dropFromLastBuy = baseDrop * Math.pow(priceStepMultiplier, i);
    
    // Calculate order amount for this DCA level
    const orderAmount = baseAmount * Math.pow(moneyMultiplier, i);
    
    cumulativeAmount += orderAmount;

    dcaLevels.push({
      level: i + 1,
      dropFromLastBuy: dropFromLastBuy,
      orderAmount: orderAmount,
      cumulativeAmount: cumulativeAmount,
    });
  }

  return (
    <div className="mt-6">
      <h5 className="text-sm font-semibold mb-3">Bảng tính toán DCA tự động</h5>
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2 px-3 font-semibold">Lần</th>
              <th className="text-right py-2 px-3 font-semibold">Giảm từ lần mua trước (%)</th>
              <th className="text-right py-2 px-3 font-semibold">Số tiền lệnh ($)</th>
              <th className="text-right py-2 px-3 font-semibold">Tổng vốn ($)</th>
            </tr>
          </thead>
          <tbody>
            {dcaLevels.map((level) => (
              <tr key={level.level} className="border-b hover:bg-secondary/30" data-testid={`dca-level-${level.level}`}>
                <td className="py-2 px-3 font-medium">DCA {level.level}</td>
                <td className="py-2 px-3 text-right text-red-500 font-semibold">
                  {level.dropFromLastBuy.toFixed(2)}%
                </td>
                <td className="py-2 px-3 text-right text-blue-500 font-medium">
                  ${level.orderAmount.toFixed(2)}
                </td>
                <td className="py-2 px-3 text-right text-green-500 font-semibold">
                  ${level.cumulativeAmount.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold bg-secondary/50">
              <td colSpan={2} className="py-2 px-3 text-left">
                Tổng cộng
              </td>
              <td className="py-2 px-3 text-right"></td>
              <td className="py-2 px-3 text-right text-green-600" data-testid="total-dca-capital">
                ${dcaLevels[dcaLevels.length - 1]?.cumulativeAmount.toFixed(2) || "0.00"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-xs text-muted-foreground mt-3">
        * Bảng trên chỉ mang tính chất tham khảo. Giá thực tế sẽ được tính dựa trên giá mua ban đầu.
      </p>
    </div>
  );
}
