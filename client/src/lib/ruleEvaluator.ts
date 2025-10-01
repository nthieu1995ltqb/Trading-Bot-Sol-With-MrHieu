import { TradingRule, DexScreenerTokenData } from '@shared/schema';

export type MetricCategory = 'price' | 'volume' | 'transactions' | 'liquidity' | 'marketCap';

const METRIC_CATEGORIES: Record<string, MetricCategory> = {
  priceChange_m5: 'price',
  priceChange_h1: 'price',
  priceChange_h6: 'price',
  priceChange_h24: 'price',
  volume_m5: 'volume',
  volume_h1: 'volume',
  volume_h6: 'volume',
  volume_h24: 'volume',
  txns_m5_buys: 'transactions',
  txns_m5_sells: 'transactions',
  txns_h1_buys: 'transactions',
  txns_h1_sells: 'transactions',
  txns_h6_buys: 'transactions',
  txns_h6_sells: 'transactions',
  txns_h24_buys: 'transactions',
  txns_h24_sells: 'transactions',
  liquidity_usd: 'liquidity',
  marketCap: 'marketCap',
  priceUsd: 'price',
};

function getMetricValue(metric: string, tokenData: DexScreenerTokenData): number {
  switch (metric) {
    case "txns_m5_buys":
      return tokenData?.txns?.m5?.buys ?? 0;
    case "txns_m5_sells":
      return tokenData?.txns?.m5?.sells ?? 0;
    case "txns_h1_buys":
      return tokenData?.txns?.h1?.buys ?? 0;
    case "txns_h1_sells":
      return tokenData?.txns?.h1?.sells ?? 0;
    case "txns_h6_buys":
      return tokenData?.txns?.h6?.buys ?? 0;
    case "txns_h6_sells":
      return tokenData?.txns?.h6?.sells ?? 0;
    case "txns_h24_buys":
      return tokenData?.txns?.h24?.buys ?? 0;
    case "txns_h24_sells":
      return tokenData?.txns?.h24?.sells ?? 0;
    case "volume_m5":
      return tokenData?.volume?.m5 ?? 0;
    case "volume_h1":
      return tokenData?.volume?.h1 ?? 0;
    case "volume_h6":
      return tokenData?.volume?.h6 ?? 0;
    case "volume_h24":
      return tokenData?.volume?.h24 ?? 0;
    case "priceChange_m5":
      return tokenData?.priceChange?.m5 ?? 0;
    case "priceChange_h1":
      return tokenData?.priceChange?.h1 ?? 0;
    case "priceChange_h6":
      return tokenData?.priceChange?.h6 ?? 0;
    case "priceChange_h24":
      return tokenData?.priceChange?.h24 ?? 0;
    case "liquidity_usd":
      return tokenData?.liquidity?.usd ?? 0;
    case "marketCap":
      return tokenData?.marketCap ?? 0;
    case "priceUsd":
      return tokenData?.priceUsd ? parseFloat(tokenData.priceUsd) : 0;
    default:
      return 0;
  }
}

export function evaluateRule(rule: TradingRule, tokenData: DexScreenerTokenData): boolean {
  let leftValue = getMetricValue(rule.metric, tokenData);
  
  // If sumWithMetric is provided, add the values
  if (rule.sumWithMetric) {
    const sumValue = getMetricValue(rule.sumWithMetric, tokenData);
    leftValue += sumValue;
  }
  
  // Determine the comparison value (either a static value or another metric)
  const rightValue = rule.compareToMetric 
    ? getMetricValue(rule.compareToMetric, tokenData)
    : (rule.value ?? 0);
  
  switch (rule.operator) {
    case ">":
      return leftValue > rightValue;
    case "<":
      return leftValue < rightValue;
    case ">=":
      return leftValue >= rightValue;
    case "<=":
      return leftValue <= rightValue;
    case "=":
      return leftValue === rightValue;
    default:
      return false;
  }
}

function evaluateRules(rules: TradingRule[], tokenData: DexScreenerTokenData): boolean {
  if (!rules || rules.length === 0) return true;

  let result = true;
  let currentOperator = "AND";

  for (const rule of rules) {
    const ruleResult = evaluateRule(rule, tokenData);
    
    if (currentOperator === "AND") {
      result = result && ruleResult;
    } else {
      result = result || ruleResult;
    }
    
    currentOperator = rule.logicalOperator || "AND";
  }

  return result;
}

export function getMetricCategory(metric: string): MetricCategory | undefined {
  return METRIC_CATEGORIES[metric];
}

export function getCategoryRules(rules: TradingRule[], category: MetricCategory): TradingRule[] {
  return rules.filter(rule => {
    const ruleCategory = getMetricCategory(rule.metric);
    // Only include rules where the primary metric matches the category
    return ruleCategory === category;
  });
}

export function evaluateCategoryRules(
  rules: TradingRule[],
  tokenData: DexScreenerTokenData,
  category: MetricCategory
): boolean {
  const categoryRules = getCategoryRules(rules, category);
  if (categoryRules.length === 0) return false;
  
  // Normalize filtered rules to use AND-only within category to avoid operator mismatch
  const normalizedRules = categoryRules.map(rule => ({
    ...rule,
    logicalOperator: 'AND' as const
  }));
  
  return evaluateRules(normalizedRules, tokenData);
}

export function evaluateAllRules(rules: TradingRule[], tokenData: DexScreenerTokenData): boolean {
  return evaluateRules(rules, tokenData);
}
