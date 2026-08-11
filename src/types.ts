export type ForecastModelId = "transformer" | "lstm" | "arima_expo" | "arima_lstm" | "gemini_expert";

export interface DataPoint {
  date: string;
  value: number;
  volume?: number;
}

export type MarketRegimeType = 
  | "Expansion (Bullish)" 
  | "Contraction (Bearish)" 
  | "Consolidation (Stable)" 
  | "Extreme Volatility (High Risk)"
  | "Speculative Bubble";

export interface RegimeState {
  date: string;
  regime: MarketRegimeType;
  volatility: number;
  momentum: number;
}

export interface AnomalyAlert {
  id: string;
  date: string;
  type: "volatility_spike" | "price_outlier" | "trend_reversal" | "crossover" | "regime_shift";
  title: string;
  description: string;
  severity: "low" | "medium" | "high" | "critical";
  metricValue: number;
}

export interface ModelForecastResult {
  modelId: ForecastModelId;
  modelName: string;
  dailyForecast: number; // 1-day ahead
  weeklyForecast: number; // 7-days ahead
  monthlyForecast: number; // 30-days ahead
  predictedPath: DataPoint[]; // Predicted sequence extending out 30 days
  confidenceLower: number[]; // Lower boundary of confidence bands for each step
  confidenceUpper: number[]; // Upper boundary of confidence bands for each step
  accuracyMetric: {
    r2: number;
    mae: number;
    rmse: number;
  };
  historicalFit?: DataPoint[]; // Optional historical fitted sequence for comparison
}

export interface GeminiExpertReport {
  summary: string;
  insights: string[];
  anomaliesDetected: string[];
  recommendingActions: string;
  projectedTrends: {
    shortTerm: string;
    mediumTerm: string;
  };
}

export interface NewsHeadline {
  headline: string;
  source: string;
  timeAgo: string;
  sentimentScore: number; // -1 to +1
}

export interface StockNewsNLPAnalysis {
  ticker: string;
  news: NewsHeadline[];
  sentimentScoreAverage: number; 
  sentimentLabel: "Bullish" | "Bearish" | "Neutral" | "Highly Unstable";
  shouldGoForForecast: boolean; // NLP recommendation to run forecast or hold off 
  decisionRationality: string; // Executive NLP rationale
}

export interface ForecastingResponse {
  ticker: string;
  name: string;
  historicalData: DataPoint[];
  regimes: RegimeState[];
  currentRegime: MarketRegimeType;
  alerts: AnomalyAlert[];
  multiModelForecasts: {
    transformer: ModelForecastResult;
    lstm: ModelForecastResult;
    arima_expo: ModelForecastResult;
    arima_lstm: ModelForecastResult;
    gemini_expert?: ModelForecastResult;
  };
  expertReport?: GeminiExpertReport;
  newsNlp?: StockNewsNLPAnalysis;
  timestamp: string;
}
