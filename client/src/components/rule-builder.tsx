import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { TradingRule } from "@shared/schema";

interface RuleBuilderProps {
  rules: TradingRule[];
  onChange: (rules: TradingRule[]) => void;
}

const METRICS = [
  { value: "txns_m5_buys", label: "Txns 5m Buys" },
  { value: "txns_m5_sells", label: "Txns 5m Sells" },
  { value: "txns_h1_buys", label: "Txns 1h Buys" },
  { value: "txns_h1_sells", label: "Txns 1h Sells" },
  { value: "txns_h6_buys", label: "Txns 6h Buys" },
  { value: "txns_h6_sells", label: "Txns 6h Sells" },
  { value: "txns_h24_buys", label: "Txns 24h Buys" },
  { value: "txns_h24_sells", label: "Txns 24h Sells" },
  { value: "volume_m5", label: "Volume 5m" },
  { value: "volume_h1", label: "Volume 1h" },
  { value: "volume_h6", label: "Volume 6h" },
  { value: "volume_h24", label: "Volume 24h" },
  { value: "priceChange_m5", label: "Price Change 5m (%)" },
  { value: "priceChange_h1", label: "Price Change 1h (%)" },
  { value: "priceChange_h6", label: "Price Change 6h (%)" },
  { value: "priceChange_h24", label: "Price Change 24h (%)" },
  { value: "liquidity_usd", label: "Liquidity (USD)" },
  { value: "marketCap", label: "Market Cap" },
  { value: "priceUsd", label: "Price (USD)" },
];

const OPERATORS = [
  { value: ">", label: ">" },
  { value: "<", label: "<" },
  { value: ">=", label: ">=" },
  { value: "<=", label: "<=" },
  { value: "=", label: "=" },
];

export function RuleBuilder({ rules, onChange }: RuleBuilderProps) {
  const [newRule, setNewRule] = useState<Partial<TradingRule>>({
    metric: undefined,
    operator: ">",
    value: 0,
    logicalOperator: "AND",
  });

  const addRule = () => {
    if (newRule.metric && newRule.operator !== undefined && newRule.value !== undefined) {
      const rule: TradingRule = {
        metric: newRule.metric as any,
        operator: newRule.operator as any,
        value: newRule.value,
        logicalOperator: rules.length > 0 ? "AND" : undefined,
      };
      
      onChange([...rules, rule]);
      setNewRule({
        metric: undefined,
        operator: ">",
        value: 0,
        logicalOperator: "AND",
      });
    }
  };

  const removeRule = (index: number) => {
    const newRules = rules.filter((_, i) => i !== index);
    onChange(newRules);
  };

  const updateRule = (index: number, updates: Partial<TradingRule>) => {
    const newRules = rules.map((rule, i) => 
      i === index ? { ...rule, ...updates } : rule
    );
    onChange(newRules);
  };

  return (
    <div className="space-y-4">
      {/* Existing Rules */}
      {rules.map((rule, index) => (
        <Card key={index} className="rule-builder-item">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4 flex-1">
                {index > 0 && (
                  <Select
                    value={rule.logicalOperator || "AND"}
                    onValueChange={(value) => updateRule(index, { logicalOperator: value as "AND" | "OR" })}
                  >
                    <SelectTrigger className="w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="AND">VÀ</SelectItem>
                      <SelectItem value="OR">HOẶC</SelectItem>
                    </SelectContent>
                  </Select>
                )}
                
                <div className="flex items-center space-x-2 flex-1">
                  <Select
                    value={rule.metric}
                    onValueChange={(value) => updateRule(index, { metric: value as any })}
                  >
                    <SelectTrigger className="min-w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {METRICS.map((metric) => (
                        <SelectItem key={metric.value} value={metric.value}>
                          {metric.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  <Select
                    value={rule.operator}
                    onValueChange={(value) => updateRule(index, { operator: value as any })}
                  >
                    <SelectTrigger className="w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OPERATORS.map((operator) => (
                        <SelectItem key={operator.value} value={operator.value}>
                          {operator.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  <Input
                    type="number"
                    value={rule.value}
                    onChange={(e) => updateRule(index, { value: parseFloat(e.target.value) || 0 })}
                    className="w-24"
                    data-testid={`input-rule-value-${index}`}
                  />
                </div>
              </div>
              
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => removeRule(index)}
                className="text-destructive hover:text-destructive/80"
                data-testid={`button-remove-rule-${index}`}
              >
                <i className="fas fa-trash"></i>
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Add New Rule */}
      <Card className="border-dashed border-2">
        <CardContent className="p-4">
          <div className="flex items-center space-x-2 mb-4">
            {rules.length > 0 && (
              <Select
                value={newRule.logicalOperator || "AND"}
                onValueChange={(value) => setNewRule({ ...newRule, logicalOperator: value as "AND" | "OR" })}
              >
                <SelectTrigger className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AND">VÀ</SelectItem>
                  <SelectItem value="OR">HOẶC</SelectItem>
                </SelectContent>
              </Select>
            )}
            
            <Select
              value={newRule.metric || ""}
              onValueChange={(value) => setNewRule({ ...newRule, metric: value as any })}
            >
              <SelectTrigger className="min-w-32" data-testid="select-new-rule-metric">
                <SelectValue placeholder="Chọn metric" />
              </SelectTrigger>
              <SelectContent>
                {METRICS.map((metric) => (
                  <SelectItem key={metric.value} value={metric.value}>
                    {metric.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select
              value={newRule.operator || ">"}
              onValueChange={(value) => setNewRule({ ...newRule, operator: value as any })}
            >
              <SelectTrigger className="w-20" data-testid="select-new-rule-operator">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OPERATORS.map((operator) => (
                  <SelectItem key={operator.value} value={operator.value}>
                    {operator.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Input
              type="number"
              value={newRule.value || ""}
              onChange={(e) => setNewRule({ ...newRule, value: parseFloat(e.target.value) || 0 })}
              placeholder="Giá trị"
              className="w-24"
              data-testid="input-new-rule-value"
            />
          </div>
          
          <Button
            type="button"
            onClick={addRule}
            disabled={!newRule.metric || newRule.value === undefined}
            className="w-full"
            data-testid="button-add-rule"
          >
            <i className="fas fa-plus mr-2"></i>
            Thêm điều kiện
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
