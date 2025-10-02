import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Settings2 } from 'lucide-react';
import { TradingRules, TradingRule } from '@shared/schema';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

const METRIC_LABELS: Record<string, string> = {
  txns_m5_buys: "Giao dịch mua 5p",
  txns_m5_sells: "Giao dịch bán 5p",
  txns_h1_buys: "Giao dịch mua 1h",
  txns_h1_sells: "Giao dịch bán 1h",
  txns_h6_buys: "Giao dịch mua 6h",
  txns_h6_sells: "Giao dịch bán 6h",
  txns_h24_buys: "Giao dịch mua 24h",
  txns_h24_sells: "Giao dịch bán 24h",
  volume_m5: "Khối lượng 5p",
  volume_h1: "Khối lượng 1h",
  volume_h6: "Khối lượng 6h",
  volume_h24: "Khối lượng 24h",
  priceChange_m5: "Thay đổi giá 5p (%)",
  priceChange_h1: "Thay đổi giá 1h (%)",
  priceChange_h6: "Thay đổi giá 6h (%)",
  priceChange_h24: "Thay đổi giá 24h (%)",
  liquidity_usd: "Thanh khoản (USD)",
  marketCap: "Market Cap",
  priceUsd: "Giá (USD)",
};

const DEFAULT_TRADING_CONDITIONS: TradingRules = [
  // txnsM5Buy + txnsM5Sell > 10
  { metric: "txns_m5_buys", sumWithMetric: "txns_m5_sells", operator: ">", value: 10, logicalOperator: "AND" },
  // txnsM5Buy > txnsM5Sell
  { metric: "txns_m5_buys", operator: ">", compareToMetric: "txns_m5_sells", logicalOperator: "AND" },
  // txnsH1Buy > txnsH1Sell
  { metric: "txns_h1_buys", operator: ">", compareToMetric: "txns_h1_sells", logicalOperator: "AND" },
  // txnsH6Buy > txnsH6Sell
  { metric: "txns_h6_buys", operator: ">", compareToMetric: "txns_h6_sells", logicalOperator: "AND" },
  // txnsH24Buy > txnsH24Sell
  { metric: "txns_h24_buys", operator: ">", compareToMetric: "txns_h24_sells", logicalOperator: "AND" },
  // priceChangeM5 > 0
  { metric: "priceChange_m5", operator: ">", value: 0, logicalOperator: "AND" },
  // priceChangeH1 > 0
  { metric: "priceChange_h1", operator: ">", value: 0, logicalOperator: "AND" },
  // priceChangeH1 < 60
  { metric: "priceChange_h1", operator: "<", value: 60, logicalOperator: "AND" },
  // priceChangeH6 > 0
  { metric: "priceChange_h6", operator: ">", value: 0, logicalOperator: "AND" },
  // priceChangeH24 > 0
  { metric: "priceChange_h24", operator: ">", value: 0, logicalOperator: "AND" },
  // volumeM5 > 5000
  { metric: "volume_m5", operator: ">", value: 5000, logicalOperator: "AND" },
  // liquidity > 10000
  { metric: "liquidity_usd", operator: ">", value: 10000, logicalOperator: "AND" },
  // marketCap > 100000
  { metric: "marketCap", operator: ">", value: 100000 },
];

export function TradingConditionsPanel() {
  const [conditions, setConditions] = useState<TradingRules>(() => {
    const saved = localStorage.getItem('tradingConditions');
    return saved ? JSON.parse(saved) : DEFAULT_TRADING_CONDITIONS;
  });
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('tradingConditions', JSON.stringify(conditions));
    // Dispatch custom event for same-tab updates
    window.dispatchEvent(new CustomEvent('tradingConditionsChanged'));
  }, [conditions]);

  const resetToDefault = () => {
    setConditions(DEFAULT_TRADING_CONDITIONS);
  };

  const updateCondition = (index: number, updates: Partial<TradingRule>) => {
    const newConditions = [...conditions];
    newConditions[index] = { ...newConditions[index], ...updates };
    setConditions(newConditions);
  };

  const deleteCondition = (index: number) => {
    setConditions(conditions.filter((_, i) => i !== index));
  };

  const addCondition = () => {
    setConditions([
      ...conditions,
      { metric: "volume_m5", operator: ">", value: 1000, logicalOperator: "AND" }
    ]);
  };

  const formatRuleDisplay = (rule: TradingRule) => {
    const metricLabel = METRIC_LABELS[rule.metric] || rule.metric;
    
    if (rule.sumWithMetric) {
      const sumMetricLabel = METRIC_LABELS[rule.sumWithMetric] || rule.sumWithMetric;
      return `${metricLabel} + ${sumMetricLabel} ${rule.operator} ${rule.value}`;
    } else if (rule.compareToMetric) {
      const compareLabel = METRIC_LABELS[rule.compareToMetric] || rule.compareToMetric;
      return `${metricLabel} ${rule.operator} ${compareLabel}`;
    } else {
      return `${metricLabel} ${rule.operator} ${rule.value}`;
    }
  };

  return (
    <Card data-testid="card-trading-conditions">
      <CardHeader className="pb-2 pt-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-blue-400" />
              Điều kiện giao dịch (Condition 2)
            </CardTitle>
            <CardDescription className="text-[10px] mt-0.5">
              {conditions.length} điều kiện đã thiết lập
            </CardDescription>
          </div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" className="h-7" data-testid="button-edit-conditions">
                <Settings2 className="w-3 h-3 mr-1" />
                Chỉnh sửa
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Điều kiện giao dịch tự động</DialogTitle>
                <DialogDescription>
                  Thiết lập các điều kiện để bot tự động vào lệnh khi thỏa mãn
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                {conditions.map((condition, index) => (
                  <div key={index} className="flex items-start gap-2 p-3 border rounded-lg bg-secondary/20">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-2">
                      <div>
                        <label className="text-xs text-gray-400">Chỉ số chính</label>
                        <Select
                          value={condition.metric}
                          onValueChange={(value: any) => updateCondition(index, { metric: value })}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(METRIC_LABELS).map(([key, label]) => (
                              <SelectItem key={key} value={key} className="text-xs">
                                {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {condition.sumWithMetric && (
                        <div>
                          <label className="text-xs text-gray-400">+ Cộng với</label>
                          <Select
                            value={condition.sumWithMetric}
                            onValueChange={(value: any) => updateCondition(index, { sumWithMetric: value })}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(METRIC_LABELS).map(([key, label]) => (
                                <SelectItem key={key} value={key} className="text-xs">
                                  {label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div>
                        <label className="text-xs text-gray-400">Toán tử</label>
                        <Select
                          value={condition.operator}
                          onValueChange={(value: any) => updateCondition(index, { operator: value })}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value=">" className="text-xs">Lớn hơn (&gt;)</SelectItem>
                            <SelectItem value="<" className="text-xs">Nhỏ hơn (&lt;)</SelectItem>
                            <SelectItem value=">=" className="text-xs">Lớn hơn = (&gt;=)</SelectItem>
                            <SelectItem value="<=" className="text-xs">Nhỏ hơn = (&lt;=)</SelectItem>
                            <SelectItem value="=" className="text-xs">Bằng (=)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <label className="text-xs text-gray-400">
                          {condition.compareToMetric ? "So sánh với" : "Giá trị"}
                        </label>
                        {condition.compareToMetric ? (
                          <Select
                            value={condition.compareToMetric}
                            onValueChange={(value: any) => updateCondition(index, { compareToMetric: value })}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(METRIC_LABELS).map(([key, label]) => (
                                <SelectItem key={key} value={key} className="text-xs">
                                  {label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            type="number"
                            value={condition.value || 0}
                            onChange={(e) => updateCondition(index, { value: parseFloat(e.target.value) || 0 })}
                            className="h-8 text-xs"
                          />
                        )}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteCondition(index)}
                      className="h-8 w-8 p-0 text-red-400 hover:text-red-300"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={addCondition}
                    className="flex-1"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Thêm điều kiện
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={resetToDefault}
                  >
                    Đặt lại mặc định
                  </Button>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => setIsOpen(false)}>
                  Xong
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent className="space-y-0.5 text-[11px] pt-2">
        <div className="max-h-20 overflow-y-auto space-y-0.5">
          {conditions.slice(0, 5).map((condition, index) => (
            <div key={index} className="flex items-center gap-1.5">
              <Badge variant="outline" className="text-[9px] py-0 px-1">
                {condition.logicalOperator || (index === conditions.length - 1 ? '' : 'AND')}
              </Badge>
              <span className="text-gray-300">{formatRuleDisplay(condition)}</span>
            </div>
          ))}
          {conditions.length > 5 && (
            <div className="text-gray-500 text-center pt-0.5 text-[10px]">
              +{conditions.length - 5} điều kiện khác...
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function getTradingConditions(): TradingRules {
  const saved = localStorage.getItem('tradingConditions');
  return saved ? JSON.parse(saved) : DEFAULT_TRADING_CONDITIONS;
}
