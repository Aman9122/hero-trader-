import React, { useState, useEffect, useRef } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { apiUrl } from "./api";
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  RefreshCw, 
  Cpu, 
  Brain, 
  Workflow, 
  Activity, 
  ShieldCheck, 
  Calendar, 
  Database, 
  Upload, 
  Sliders, 
  LineChart, 
  Sparkles, 
  FileText, 
  X, 
  Info,
  HelpCircle,
  Clock,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Star,
  Download,
  Plus,
  Trash2,
  ExternalLink,
  Layers,
  Search,
  FileSpreadsheet,
  Layers3
} from "lucide-react";
import { 
  DataPoint, 
  ForecastingResponse, 
  ModelForecastResult, 
  MarketRegimeType, 
  RegimeState, 
  AnomalyAlert, 
  GeminiExpertReport, 
  ForecastModelId 
} from "./types.js";

// Safe float conversion helper
function formatNumber(val: number | undefined | null, decimals = 2): string {
  if (val === undefined || val === null || isNaN(val)) return "0.00";
  return val.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export interface WatchlistItem {
  ticker: string;
  name: string;
  lastPrice: number;
  lastDate: string;
  dailyForecast: number;
  weeklyForecast: number;
  monthlyForecast: number;
  return30dPct: number;
  currentRegime: string;
  modelName: string;
  r2: number;
  rmse: number;
}

export default function App() {
  // Application Primary States
  const [selectedTicker, setSelectedTicker] = useState<string>("NIFTY");
  const [customSearchTicker, setCustomSearchTicker] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [analyzingAI, setAnalyzingAI] = useState<boolean>(false);
  const [forecastResponse, setForecastResponse] = useState<ForecastingResponse | null>(null);
  
  // Custom Data Paste States
  const [customDataText, setCustomDataText] = useState<string>(
    "2026-05-01, 100.20\n2026-05-02, 102.50\n2026-05-03, 101.80\n2026-05-04, 104.90\n2026-05-05, 103.10\n2026-05-06, 106.50\n2026-05-07, 108.90\n2026-05-08, 107.40\n2026-05-09, 110.10\n2026-05-10, 112.50\n2026-05-11, 115.00\n2026-05-12, 113.80\n2026-05-13, 116.40\n2026-05-14, 119.20\n2026-05-15, 118.00\n2026-05-16, 121.30\n2026-05-17, 124.90\n2026-05-18, 122.50\n2026-05-19, 125.80\n2026-05-20, 128.40"
  );
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [customError, setCustomError] = useState<string | null>(null);

  // Watchlist Primary States
  const [watchlistTickers, setWatchlistTickers] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("vortex_user_watchlist");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error("Error reading localStorage watchlist", e);
    }
    return ["NIFTY", "RELIANCE", "TCS", "INFY", "HDFCBANK", "BTC"];
  });

  const [watchlistData, setWatchlistData] = useState<WatchlistItem[]>([]);
  const [loadingWatchlist, setLoadingWatchlist] = useState<boolean>(false);
  const [showWatchlistModal, setShowWatchlistModal] = useState<boolean>(false);
  const [newWatchlistInput, setNewWatchlistInput] = useState<string>("");
  const [watchlistFilterText, setWatchlistFilterText] = useState<string>("");

  // Active Interactive Tabs
  const [forecastHorizon, setForecastHorizon] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [activeModelView, setActiveModelView] = useState<ForecastModelId>("transformer");
  const [tableTab, setTableTab] = useState<"backtest" | "forecast">("backtest");
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  // Chart Visual Preferences
  const [showConfidenceBands, setShowConfidenceBands] = useState<boolean>(true);
  const [showRegimeShadingOnChart, setShowRegimeShadingOnChart] = useState<boolean>(true);
  const [showAnomaliesOnChart, setShowAnomaliesOnChart] = useState<boolean>(true);

  // Custom User Instructions for the AI Advisor Model
  const [aiCustomContext, setAiCustomContext] = useState<string>(
    "Focus heavily on the short-term trend reversal probability and estimate if the volatility spike is healthy consolidative behavior or a sign of macro exhaustion."
  );

  // Tooltip details
  const [hoveredDataPoint, setHoveredDataPoint] = useState<{
    date: string;
    value: number;
    regime?: string;
    isForecast?: boolean;
    upper?: number;
    lower?: number;
  } | null>(null);

  // Fetch quantitative core parameters
  const fetchForecast = async (ticker: string) => {
    setLoading(true);
    setFetchError(null);
    setHoveredDataPoint(null);
    try {
      const response = await fetch(`/api/forecast?ticker=${ticker}`);
      if (!response.ok) {
        throw new Error(`Failure extracting forecasting datasets (Status ${response.status}). Please check network/server logs.`);
      }
      const data: ForecastingResponse = await response.json();
      setForecastResponse(data);
      
      // Auto trigger AI Expert advisory analysis
      triggerAIAdvisory(data);
    } catch (err: any) {
      console.error(err);
      setFetchError(err.message || "Failed to communicate with backtest servers. Please check if server is active and retry.");
    } finally {
      setLoading(false);
    }
  };

  // Process Custom Paste Values
  const handleCustomSubmit = async () => {
    setCustomError(null);
    try {
      const lines = customDataText.split("\n");
      const points: any[] = [];
      let parsedIdx = 0;

      for (let line of lines) {
        const cleaned = line.trim();
        if (!cleaned) continue;

        const parts = cleaned.split(/,|\t/);
        if (parts.length >= 2) {
          const rawDate = parts[0].trim();
          const rawVal = parts[1].trim();
          const valNum = parseFloat(rawVal);

          if (!isNaN(valNum)) {
            // standard validations
            points.push({
              date: rawDate,
              value: valNum,
            });
          }
        } else if (parts.length === 1) {
          // Just parsed values, generate virtual calendar date increments
          const valNum = parseFloat(parts[0].trim());
          if (!isNaN(valNum)) {
            points.push({
              value: valNum,
            });
          }
        }
      }

      if (points.length < 15) {
        setCustomError("Please paste at least 15 valid consecutive values to populate mathematical state layers.");
        return;
      }

      setLoading(true);
      setShowCustomModal(false);
      setHoveredDataPoint(null);

     const response = await fetch("/api/forecast/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points }),
      });

      if (!response.ok) {
        const errPayload = await response.json();
        throw new Error(errPayload.error || "Failed processing custom timeseries.");
      }

      const data: ForecastingResponse = await response.json();
      setSelectedTicker("CUSTOM");
      setForecastResponse(data);

      // Trigger AI
      triggerAIAdvisory(data);
    } catch (err: any) {
      setCustomError(err.message || "Syntactical failure pasting points.");
    } finally {
      setLoading(false);
    }
  };

  // AI Expert Advisor formulation request
  const triggerAIAdvisory = async (currentPayload: ForecastingResponse) => {
    setAnalyzingAI(true);
    try {
      // Package query options
      const copyPayload = { ...currentPayload };
      // Strip exceptionally large details if needed to remain green on prompt limits
      if (copyPayload.historicalData.length > 100) {
        copyPayload.historicalData = copyPayload.historicalData.slice(-100);
      }

      const aiResponse = await fetch("/api/analyze-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...copyPayload,
          instruction: aiCustomContext
        }),
      });

      if (!aiResponse.ok) {
        throw new Error("Expert AI analyzer response issue.");
      }

      const report: GeminiExpertReport = await aiResponse.json();
      
      setForecastResponse(prev => {
        if (!prev) return null;
        return {
          ...prev,
          expertReport: report
        };
      });
    } catch (err) {
      console.error("AI report failed. Utilizing high fidelity math backup.", err);
    } finally {
      setAnalyzingAI(false);
    }
  };

  // Initial Seed On Mount
  useEffect(() => {
    fetchForecast("NIFTY");
  }, []);

  // Fetch batch Watchlist summary metrics
  const fetchWatchlistSummary = async (tickers: string[]) => {
    if (tickers.length === 0) {
      setWatchlistData([]);
      return;
    }
    setLoadingWatchlist(true);
    try {
      const res = await fetch(`/api/watchlist/summary?tickers=${tickers.join(",")}`);
      if (res.ok) {
        const json = await res.json();
        if (json.watchlist) {
          setWatchlistData(json.watchlist);
        }
      }
    } catch (err) {
      console.error("Failed fetching watchlist summary:", err);
    } finally {
      setLoadingWatchlist(false);
    }
  };

  // Sync watchlist tickers to localStorage and refresh
  useEffect(() => {
    try {
      localStorage.setItem("vortex_user_watchlist", JSON.stringify(watchlistTickers));
    } catch (e) {
      console.error(e);
    }
    fetchWatchlistSummary(watchlistTickers);
  }, [watchlistTickers]);

  const addTickerToWatchlist = (ticker: string) => {
    const formatted = ticker.trim().toUpperCase();
    if (!formatted) return;
    if (!watchlistTickers.includes(formatted)) {
      const updated = [...watchlistTickers, formatted];
      setWatchlistTickers(updated);
    }
    setNewWatchlistInput("");
  };

  const removeTickerFromWatchlist = (ticker: string) => {
    const updated = watchlistTickers.filter(t => t !== ticker);
    setWatchlistTickers(updated);
  };

  // Download Watchlist CSV
  const downloadWatchlistCSV = () => {
    if (watchlistData.length === 0) return;

    const headers = [
      "Ticker",
      "Company Name",
      "Actual Price Index",
      "T+1 Daily Forecast",
      "T+7 Weekly Forecast",
      "T+30 Monthly Forecast",
      "Expected 30D Return Pct",
      "Market Regime",
      "Accuracy R2 Score",
      "Last Price Date"
    ];

    const rows = watchlistData.map(item => [
      `"${item.ticker}"`,
      `"${item.name.replace(/"/g, '""')}"`,
      item.lastPrice.toFixed(2),
      item.dailyForecast.toFixed(2),
      item.weeklyForecast.toFixed(2),
      item.monthlyForecast.toFixed(2),
      `"${item.return30dPct >= 0 ? "+" : ""}${item.return30dPct.toFixed(2)}%"`,
      `"${item.currentRegime}"`,
      item.r2.toFixed(4),
      `"${item.lastDate}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Watchlist_Forecasts_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Download Watchlist PDF Report
  const downloadWatchlistPDF = () => {
    if (watchlistData.length === 0) return;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "pt",
      format: "a4"
    });

    // Dark Background theme for executive presentation
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, doc.internal.pageSize.width, doc.internal.pageSize.height, "F");

    // Header Title
    doc.setTextColor(245, 158, 11); // amber-500
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("VORTEX QUANTITATIVE INTELLIGENCE - PERSONAL WATCHLIST", 40, 42);

    // Subtitle & Metadata
    doc.setTextColor(148, 163, 184); // slate-400
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    const dateStr = new Date().toLocaleDateString("en-US", { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    doc.text(`Report Generated: ${dateStr} | Total Tracked Assets: ${watchlistData.length} | Settled Market Closes + Multi-Model Forecasts`, 40, 60);

    const tableHeaders = [
      "Symbol",
      "Asset / Company Name",
      "Actual Close (₹)",
      "T+1 Target",
      "T+7 Target",
      "T+30 Target",
      "30D Return %",
      "Market Regime",
      "R² Score",
      "Settled Date"
    ];

    const tableRows = watchlistData.map(item => [
      item.ticker,
      item.name,
      `₹${item.lastPrice.toFixed(2)}`,
      `₹${item.dailyForecast.toFixed(2)}`,
      `₹${item.weeklyForecast.toFixed(2)}`,
      `₹${item.monthlyForecast.toFixed(2)}`,
      `${item.return30dPct >= 0 ? "+" : ""}${item.return30dPct.toFixed(2)}%`,
      item.currentRegime.split(" ")[0],
      item.r2.toFixed(4),
      item.lastDate
    ]);

    autoTable(doc, {
      head: [tableHeaders],
      body: tableRows,
      startY: 75,
      theme: "grid",
      headStyles: {
        fillColor: [30, 41, 59], // slate-800
        textColor: [251, 191, 36], // amber-400
        fontSize: 8.5,
        fontStyle: "bold",
        halign: "center"
      },
      bodyStyles: {
        fillColor: [15, 23, 42],
        textColor: [241, 245, 249],
        fontSize: 8,
        halign: "center"
      },
      alternateRowStyles: {
        fillColor: [24, 34, 53]
      },
      columnStyles: {
        0: { fontStyle: "bold", textColor: [255, 255, 255] },
        1: { halign: "left" },
        6: { fontStyle: "bold" }
      },
      margin: { left: 40, right: 40 }
    });

    // Footer copyright / confidentiality
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(8);
      doc.text(`Page ${i} of ${pageCount} - Confidential Financial Forecast Ledger - Vortex AI Analytics`, 40, doc.internal.pageSize.height - 18);
    }

    doc.save(`Watchlist_Forecast_Report_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  const changeTicker = (ticker: string) => {
    setSelectedTicker(ticker);
    fetchForecast(ticker);
  };

  // Retrieve current parsed prices
  const historical = forecastResponse?.historicalData || [];
  const regimes = forecastResponse?.regimes || [];
  const currentRegime = forecastResponse?.currentRegime || "Consolidation (Stable)";
  const alerts = forecastResponse?.alerts || [];
  
  const currentPrice = historical.length > 0 ? historical[historical.length - 1].value : 0.0;
  const prevPrice = historical.length > 1 ? historical[historical.length - 2].value : currentPrice;
  const priceChange = currentPrice - prevPrice;
  const priceChangePercent = ((currentPrice - prevPrice) / (prevPrice || 1)) * 100;

  // Active chosen forecast output model details
  const activeModelStats = forecastResponse?.multiModelForecasts[activeModelView];

  // Combine historical and projected data points for custom high-fidelity chart coordinates
  const pointsToShowOnChart = [...historical];
  const predictedPath = activeModelStats?.predictedPath || [];

  // Find boundaries to lay out SVG chart coordinates auto-scaling
  const allSubValues = [
    ...historical.map(d => d.value),
    ...predictedPath.map(d => d.value),
    ...(showConfidenceBands && activeModelStats ? activeModelStats.confidenceUpper : []),
    ...(showConfidenceBands && activeModelStats ? activeModelStats.confidenceLower : [])
  ].filter(v => typeof v === "number" && !isNaN(v));

  const maxVal = allSubValues.length > 0 ? Math.max(...allSubValues) : 100;
  const minVal = allSubValues.length > 0 ? Math.min(...allSubValues) : 0;
  
  // Padding for margins
  const axisMax = maxVal + (maxVal - minVal) * 0.12;
  const axisMin = Math.max(0, minVal - (maxVal - minVal) * 0.1);

  // SVG dimensions
  const chartWidth = 720;
  const chartHeight = 280;

  // Render projection paths mapped to historical scale
  const totalLength = historical.length + predictedPath.length;

  const getX = (idx: number) => {
    return (idx / (totalLength - 1)) * (chartWidth - 60) + 40;
  };

  const getY = (val: number) => {
    const range = axisMax - axisMin || 1;
    return chartHeight - ((val - axisMin) / range) * (chartHeight - 40) - 20;
  };

  // SVG lines generators
  let histPathStr = "";
  if (historical.length > 0) {
    histPathStr = `M ${getX(0)} ${getY(historical[0].value)} ` + 
      historical.slice(1).map((d, i) => `L ${getX(i + 1)} ${getY(d.value)}`).join(" ");
  }

  let fittedPathStr = "";
  if (activeModelStats?.historicalFit && activeModelStats.historicalFit.length > 0) {
    fittedPathStr = `M ${getX(0)} ${getY(activeModelStats.historicalFit[0].value)} ` +
      activeModelStats.historicalFit.slice(1).map((d, i) => `L ${getX(i + 1)} ${getY(d.value)}`).join(" ");
  }

  let predPathStr = "";
  if (predictedPath.length > 0 && historical.length > 0) {
    const startX = getX(historical.length - 1);
    const startY = getY(historical[historical.length - 1].value);
    predPathStr = `M ${startX} ${startY} ` +
      predictedPath.map((d, i) => `L ${getX(historical.length + i)} ${getY(d.value)}`).join(" ");
  }

  // Generate Confidence Envelope Area Polygon Path
  let confidencePathStr = "";
  if (showConfidenceBands && activeModelStats && historical.length > 0 && predictedPath.length > 0) {
    const upperPoints: string[] = [];
    const lowerPoints: string[] = [];

    // anchor to last historical point
    const startX = getX(historical.length - 1);
    const startY = getY(historical[historical.length - 1].value);

    predictedPath.forEach((pt, i) => {
      const u = activeModelStats.confidenceUpper[i];
      const l = activeModelStats.confidenceLower[i];
      const x = getX(historical.length + i);
      upperPoints.push(`${x},${getY(u)}`);
      lowerPoints.unshift(`${x},${getY(l)}`); // reverse order to form a closed polygon
    } );

    confidencePathStr = `M ${startX},${startY} L ${upperPoints.join(" L ")} L ${lowerPoints.join(" L ")} Z`;
  }

  // Simple Helper for Regime Theme Colors
  const getRegimeColor = (regime: MarketRegimeType) => {
    switch(regime) {
      case "Expansion (Bullish)":
        return { text: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", pill: "bg-emerald-500", rawHex: "#34d399" };
      case "Contraction (Bearish)":
        return { text: "text-rose-400", bg: "bg-rose-500/10", border: "border-rose-500/20", pill: "bg-rose-500", rawHex: "#f43f5e" };
      case "Consolidation (Stable)":
        return { text: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20", pill: "bg-amber-500", rawHex: "#fbbf24" };
      case "Extreme Volatility (High Risk)":
        return { text: "text-fuchsia-400", bg: "bg-fuchsia-500/10", border: "border-fuchsia-500/20", pill: "bg-fuchsia-500", rawHex: "#e879f9" };
      case "Speculative Bubble":
        return { text: "text-cyan-400", bg: "bg-cyan-500/10", border: "border-cyan-500/20", pill: "bg-cyan-500", rawHex: "#22d3ee" };
      default:
        return { text: "text-indigo-400", bg: "bg-indigo-500/10", border: "border-indigo-500/20", pill: "bg-indigo-500", rawHex: "#818cf8" };
    }
  };

  const currentRegimeMeta = getRegimeColor(currentRegime);

  return (
    <div id="frosted-glass-workspace" class="relative min-h-screen bg-slate-950 overflow-x-hidden text-slate-100 flex flex-col font-sans">
      
      {/* Background Glowing Ambient Orbs */}
      <div className="print:hidden absolute top-[-10%] left-[-10%] w-[45%] h-[40%] bg-indigo-600/15 rounded-full blur-[130px] pointer-events-none z-0"></div>
      <div className="print:hidden absolute bottom-[20%] right-[-5%] w-[40%] h-[45%] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none z-0"></div>
      <div className="print:hidden absolute top-[30%] left-[30%] w-[35%] h-[35%] bg-emerald-600/5 rounded-full blur-[100px] pointer-events-none z-0"></div>

      {/* Main Container Frame */}
      <div className="print:hidden relative flex-1 flex flex-col xl:flex-row z-10 w-full max-w-7xl mx-auto px-4 py-6 gap-6">

        {/* SIDEBAR: CONTROL CONSOLE PANEL */}
        <aside class="w-full xl:w-80 flex-shrink-0 flex flex-col gap-5 z-20">
          
          {/* Logo Branding */}
          <div class="p-5 rounded-2xl frosted-glass flex items-center justify-between shadow-xl animate-fade-in">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <Cpu class="w-5 h-5 text-white animate-pulse" />
              </div>
              <div>
                <h1 id="brand-title" class="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">Hero Trader</h1>
                <span class="text-[10px] text-indigo-400 uppercase tracking-widest font-bold">Indian Market Engine</span>
              </div>
            </div>
            
            <div class={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${loading ? 'bg-indigo-500/20 text-indigo-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
              <span class={`w-1.5 h-1.5 rounded-full ${loading ? 'bg-indigo-400 animate-pulse' : 'bg-emerald-400'}`}></span>
              {loading ? 'Crunching' : 'Engine Ready'}
            </div>
          </div>

          {/* Benchmark Assets / Tickers Panel */}
          <div class="p-5 rounded-2xl frosted-glass flex flex-col gap-4 shadow-xl">
            <div>
              <div class="flex items-center justify-between mb-1">
                <h4 class="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono">Stock Selection Desk</h4>
                <Database class="w-3.5 h-3.5 text-indigo-400" />
              </div>
              <p class="text-[11px] text-slate-500 leading-relaxed">Choose an Indian stock asset or input a custom NSE equity ticket to run multi-head attention forecasting models.</p>
            </div>

            <div class="flex flex-col gap-3">
              {/* Select dropdown container */}
              <div class="flex flex-col gap-1">
                <label class="text-[10px] uppercase font-bold text-slate-500">Preset Indian Assets</label>
                <select
                  id="stock-selector-select"
                  value={selectedTicker === "CUSTOM" ? "NIFTY" : selectedTicker}
                  onChange={(e) => changeTicker(e.target.value)}
                  class="w-full bg-slate-900 border border-white/10 rounded-xl p-2.5 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="NIFTY">🇮🇳 NIFTY 50 Index (NSE Benchmark)</option>
                  <option value="RELIANCE">🇮🇳 Reliance Industries (RELIANCE)</option>
                  <option value="TCS">🇮🇳 Tata Consultancy Services (TCS)</option>
                  <option value="INFY">🇮🇳 Infosys Ltd. (INFY)</option>
                  <option value="HDFCBANK">🇮🇳 HDFC Bank Ltd. (HDFCBANK)</option>
                  <option value="JIOFIN">🇮🇳 Jio Financial Services (JIOFIN)</option>
                  <option value="ICICIBANK">🇮🇳 ICICI Bank Ltd. (ICICIBANK)</option>
                  <option value="TATAMOTORS">🇮🇳 Tata Motors Ltd. (TATAMOTORS)</option>
                  <option value="SBIN">🇮🇳 State Bank of India (SBIN)</option>
                  <option value="ADANIENT">🇮🇳 Adani Enterprises Ltd. (ADANIENT)</option>
                  <option value="SPX">🌐 S&P 500 Index (SPX)</option>
                  <option value="BTC">🪙 Bitcoin / Digital Base (BTC)</option>
                  <option value="NVDA">💻 Nvidia Tech Surge (NVDA)</option>
                  <option value="GOLD">✨ Spot Gold GLD (GOLD)</option>
                </select>
              </div>

              {/* Direct custom input for search */}
              <div class="flex flex-col gap-1 bg-slate-950/40 p-2.5 rounded-xl border border-white/5">
                <label class="text-[10px] uppercase font-bold text-slate-500">Custom NSE Stock Ticker</label>
                <div class="flex gap-2">
                  <input
                    id="custom-ticker-search-input"
                    type="text"
                    placeholder="e.g. RELIANCE, TCS, INFY"
                    value={customSearchTicker}
                    onChange={(e) => setCustomSearchTicker(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && customSearchTicker.trim()) {
                        changeTicker(customSearchTicker.trim());
                      }
                    }}
                    class="flex-1 min-w-0 bg-slate-900/80 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-slate-100 placeholder-slate-500 font-mono tracking-wider focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    id="search-custom-ticker-btn"
                    onClick={() => {
                      if (customSearchTicker.trim()) {
                        changeTicker(customSearchTicker.trim());
                      }
                    }}
                    class="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg px-2.5 py-1 tracking-wide transition-all shadow"
                  >
                    Go
                  </button>
                </div>
              </div>
            </div>

            <div class="h-px bg-white/5 w-full my-1"></div>

            {/* Watchlist Open Trigger Button */}
            <button 
              id="open-watchlist-modal-btn"
              onClick={() => {
                setShowWatchlistModal(true);
                fetchWatchlistSummary(watchlistTickers);
              }}
              class="w-full py-2.5 bg-gradient-to-r from-amber-500/20 via-indigo-500/20 to-purple-500/20 hover:from-amber-500/30 hover:to-purple-500/30 border border-amber-500/30 text-amber-300 text-xs font-bold rounded-xl flex items-center justify-between px-3.5 transition-all shadow-md group cursor-pointer"
            >
              <div class="flex items-center gap-2">
                <Star class="w-4 h-4 text-amber-400 fill-amber-400/30 group-hover:scale-110 transition-transform" />
                <span>My Personal Watchlist</span>
              </div>
              <span class="bg-amber-500/20 text-amber-300 text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-full border border-amber-500/30">
                {watchlistTickers.length} Assets
              </span>
            </button>

            {/* Custom File/Paste Dataset Upload Trigger button */}
            <button 
              id="custom-paste-trigger"
              onClick={() => {
                setCustomError(null);
                setShowCustomModal(true);
              }}
              class="w-full py-2.5 bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-md group cursor-pointer"
            >
              <Upload class="w-4 h-4 group-hover:scale-110 transition-transform text-indigo-400" />
              Feed Custom Timeseries
            </button>
          </div>

          {/* Model Parametric Weights tuning widgets */}
          <div class="p-5 rounded-2xl frosted-glass flex flex-col gap-4 shadow-xl">
            <div class="flex items-center justify-between">
              <h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider">Algorithmic Toggles</h4>
              <Sliders class="w-3.5 h-3.5 text-slate-500" />
            </div>

            {/* Step Selection Tabs */}
            <div class="bg-slate-900/50 p-1.5 rounded-xl border border-white/5 flex gap-1 justify-between">
              <button 
                onClick={() => setForecastHorizon("daily")}
                class={`flex-1 py-1 px-1.5 rounded-lg text-[9px] font-bold uppercase transition-all tracking-wide ${forecastHorizon === "daily" ? 'bg-indigo-500 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              >
                Daily
              </button>
              <button 
                onClick={() => setForecastHorizon("weekly")}
                class={`flex-1 py-1 px-1.5 rounded-lg text-[9px] font-bold uppercase transition-all tracking-wide ${forecastHorizon === "weekly" ? 'bg-indigo-500 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              >
                Weekly
              </button>
              <button 
                onClick={() => setForecastHorizon("monthly")}
                class={`flex-1 py-1 px-1.5 rounded-lg text-[9px] font-bold uppercase transition-all tracking-wide ${forecastHorizon === "monthly" ? 'bg-indigo-500 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
              >
                Monthly
              </button>
            </div>

            <div class="text-[11px] text-slate-400 space-y-3">
              <div class="flex items-center justify-between">
                <span>Horizon Limit</span>
                <span class="font-mono text-xs font-bold text-indigo-300">
                  {forecastHorizon === "daily" ? "1-Day ahead" : forecastHorizon === "weekly" ? "7-Days tactical" : "30-Days secular"}
                </span>
              </div>

              <div>
                <label class="flex items-center justify-between text-[11px] text-slate-400 select-none mb-1 cursor-pointer">
                  <span>Display Probable Bands</span>
                  <input 
                    type="checkbox" 
                    checked={showConfidenceBands} 
                    onChange={(e) => setShowConfidenceBands(e.target.checked)}
                    class="accent-indigo-500 w-3.5 h-3.5 rounded border-slate-700 bg-slate-900"
                  />
                </label>
              </div>

              <div>
                <label class="flex items-center justify-between text-[11px] text-slate-400 select-none mb-1 cursor-pointer">
                  <span>Show Regime Shades</span>
                  <input 
                    type="checkbox" 
                    checked={showRegimeShadingOnChart} 
                    onChange={(e) => setShowRegimeShadingOnChart(e.target.checked)}
                    class="accent-indigo-500 w-3.5 h-3.5 rounded border-slate-700 bg-slate-900"
                  />
                </label>
              </div>

              <div>
                <label class="flex items-center justify-between text-[11px] text-slate-400 select-none cursor-pointer">
                  <span>Plot Warnings Inline</span>
                  <input 
                    type="checkbox" 
                    checked={showAnomaliesOnChart} 
                    onChange={(e) => setShowAnomaliesOnChart(e.target.checked)}
                    class="accent-indigo-500 w-3.5 h-3.5 rounded border-slate-700 bg-slate-900"
                  />
                </label>
              </div>
            </div>
            
            <div class="h-px bg-white/5 w-full my-0.5"></div>
            
            <div class="bg-indigo-950/20 border border-indigo-500/10 p-3.5 rounded-xl">
              <span class="text-[10px] text-indigo-400 font-extrabold uppercase tracking-wider block mb-1">Backtest Metric Consensus</span>
              <div class="text-[11px] text-slate-300 space-y-1 font-mono">
                <div class="flex justify-between">
                  <span>Model Similarity (R²):</span>
                  <span class="font-bold text-emerald-400">{formatNumber(activeModelStats?.accuracyMetric.r2, 4)}</span>
                </div>
                <div class="flex justify-between">
                  <span>Mean Abs Error (MAE):</span>
                  <span class="font-bold text-slate-100">{formatNumber(activeModelStats?.accuracyMetric.mae, 2)}</span>
                </div>
                <div class="flex justify-between">
                  <span>RMSE Variance:</span>
                  <span class="font-bold text-fuchsia-400">{formatNumber(activeModelStats?.accuracyMetric.rmse, 2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Prompt Tuning Widget for custom AI Expert Instruction feedback */}
          <div class="p-5 rounded-2xl frosted-glass flex flex-col gap-3 shadow-xl">
            <div class="flex items-center justify-between">
              <h4 class="text-xs font-bold text-indigo-300 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                <Sparkles class="w-3.5 h-3.5 animate-spin" />
                AI Custom Focus
              </h4>
            </div>
            <p class="text-[10px] text-slate-400">Direct our server-side expert on raw criteria.</p>
            <textarea
              id="ai-prompt-tuning"
              value={aiCustomContext}
              onChange={(e) => setAiCustomContext(e.target.value)}
              placeholder="e.g. Focus on downside risk levels..."
              class="w-full h-16 bg-slate-900/60 border border-white/10 rounded-xl p-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 custom-scrollbar resize-none"
            />
            {forecastResponse && (
              <button
                id="rerun-ai-advisor"
                onClick={() => triggerAIAdvisory(forecastResponse)}
                disabled={analyzingAI}
                class="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-[10px] font-extrabold text-slate-300 rounded-lg uppercase tracking-wide flex items-center justify-center gap-1.5 border border-white/10"
              >
                {analyzingAI ? <RefreshCw class="w-3 h-3 animate-spin text-indigo-400" /> : <Sparkles class="w-3 h-3 text-indigo-400" />}
                Re-Evaluate Advisor Report
              </button>
            )}
          </div>

          {/* Quick Uptime Banner */}
          <div class="bg-indigo-950/20 border border-indigo-500/10 p-4 rounded-xl flex items-center gap-3">
            <div class="flex-1">
              <p class="text-[10px] text-slate-400 uppercase tracking-wider mb-0.5">Stream Integrity</p>
              <h5 class="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                <ShieldCheck class="w-3.5 h-3.5 text-emerald-400" />
                Valid encrypted node
              </h5>
            </div>
            <div class="w-px h-8 bg-white/10"></div>
            <div class="text-[9px] font-mono text-slate-400 text-right">
              <div>LATENCY</div>
              <div class="font-bold text-emerald-400">12ms</div>
            </div>
          </div>

        </aside>

        {/* WORKSPACE AREA */}
        <main className="flex-1 flex flex-col gap-6 min-w-0">

          {fetchError && (
            <section className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 animate-fade-in shadow-xl select-none">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
                <div>
                  <span className="font-extrabold block text-rose-200">System Extraction Advisory</span>
                  <span className="opacity-95">{fetchError}</span>
                </div>
              </div>
              <button 
                onClick={() => fetchForecast(selectedTicker)}
                className="px-3.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 rounded-lg font-bold font-mono text-[9px] uppercase transition-all tracking-wider flex items-center gap-1 border border-rose-500/30 cursor-pointer shadow-sm"
              >
                <RefreshCw className="w-3 h-3 animate-spin" />
                Retry Fetch
              </button>
            </section>
          )}

          {/* DYNAMIC HEADER STRIP */}
          <header class="p-5 rounded-2xl frosted-glass flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
            <div class="flex items-center gap-4">
              <div class="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 shadow-lg">
                <Activity class="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <span class="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">{forecastResponse?.name || "Initializing Asset Stream..."}</span>
                <div class="flex items-center gap-2.5">
                  <h2 id="asset-label" class="text-2xl font-black text-white leading-none">{selectedTicker === "CUSTOM" ? "Active Custom ledger" : `${selectedTicker} benchmark`}</h2>
                  <span class="text-xs font-bold text-indigo-400 font-mono tracking-wider">{selectedTicker}</span>
                  
                  {/* Star Toggle for Watchlist */}
                  {selectedTicker !== "CUSTOM" && (
                    <button
                      onClick={() => {
                        if (watchlistTickers.includes(selectedTicker)) {
                          removeTickerFromWatchlist(selectedTicker);
                        } else {
                          addTickerToWatchlist(selectedTicker);
                        }
                      }}
                      title={watchlistTickers.includes(selectedTicker) ? "Remove from Watchlist" : "Add to Watchlist"}
                      class={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                        watchlistTickers.includes(selectedTicker)
                          ? "bg-amber-500/20 border-amber-500/40 text-amber-400"
                          : "bg-slate-900 border-white/10 text-slate-500 hover:text-amber-400"
                      }`}
                    >
                      <Star class={`w-4 h-4 ${watchlistTickers.includes(selectedTicker) ? "fill-amber-400" : ""}`} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Spot Pricing Indicator & Watchlist Quick Launch */}
            <div class="flex items-center gap-4 sm:gap-6 w-full sm:w-auto justify-between sm:justify-start border-t sm:border-t-0 p-3 sm:p-0 border-white/5">
              <div className="text-left sm:text-right">
                <span className="text-[9px] text-slate-400 uppercase font-bold tracking-wider block">Spot Price Index</span>
                <div className="text-2xl font-black text-slate-100 font-mono tracking-tight">
                  ₹{formatNumber(currentPrice, 2)}
                </div>
              </div>

              <div class="flex items-center gap-2">
                <div class={`p-2.5 rounded-xl ${priceChange >= 0 ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"} flex items-center justify-center border border-white/5`}>
                  {priceChange >= 0 ? <TrendingUp class="w-5 h-5" /> : <TrendingDown class="w-5 h-5" />}
                </div>
                <div>
                  <span class="text-[9px] text-slate-400 uppercase font-bold tracking-wider block">24H change</span>
                  <span class={`text-sm font-extrabold font-mono ${priceChange >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {priceChange >= 0 ? "+" : ""}{formatNumber(priceChange, 2)} ({priceChangePercent >= 0 ? "+" : ""}{formatNumber(priceChangePercent, 2)}%)
                  </span>
                </div>
              </div>

              <button
                id="header-open-watchlist-btn"
                onClick={() => {
                  setShowWatchlistModal(true);
                  fetchWatchlistSummary(watchlistTickers);
                }}
                class="px-3 py-2 bg-gradient-to-r from-amber-500/20 to-purple-500/20 hover:from-amber-500/30 hover:to-purple-500/30 border border-amber-500/30 rounded-xl text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              >
                <Star class="w-3.5 h-3.5 text-amber-400 fill-amber-400/30" />
                <span class="hidden md:inline">Watchlist</span>
                <span class="bg-amber-500/20 px-1.5 py-0.2 rounded text-[10px] font-mono">{watchlistTickers.length}</span>
              </button>
            </div>
          </header>

          {/* ----------------------------------------------------- */}
          {/* NLP NEWS SENTIMENT & QUALIFICATION DECISION DESK */}
          {/* ----------------------------------------------------- */}
          {forecastResponse?.newsNlp && (
            <section id="news-nlp-sentiment-panel" class="p-5 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-xl flex flex-col gap-4 animate-fade-in relative z-20">
              <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-3 border-b border-white/5">
                <div class="flex items-center gap-2.5">
                  <div class="w-8 h-8 rounded-xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/25">
                    <Sparkles class="w-4 h-4 text-indigo-400" />
                  </div>
                  <div>
                    <h3 class="text-sm font-extrabold tracking-wider text-slate-200 uppercase font-mono">NLP NEWS SENTIMENT INDEX</h3>
                    <p class="text-[10px] text-slate-400">Natural language evaluation recommends if we should proceed with forecasting bounds</p>
                  </div>
                </div>

                {/* Qualification Badge */}
                <div class="flex items-center gap-2">
                  {forecastResponse.newsNlp.shouldGoForForecast ? (
                    <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 shadow-sm shadow-emerald-500/5">
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                      Go For Forecast - Approved
                    </span>
                  ) : (
                    <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/25 shadow-sm shadow-amber-500/5 animate-pulse">
                      <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                      Caution Advised - Hold/Limit
                    </span>
                  )}
                </div>
              </div>

              {/* Grid content */}
              <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                
                {/* Left Metric side (5cols) */}
                <div class="lg:col-span-5 bg-slate-950/40 rounded-xl p-4 border border-white/5 flex flex-col justify-between gap-4 min-h-[170px]">
                  <div class="flex items-center justify-between">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Sentiment Analysis Quotient</span>
                    <span class={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      forecastResponse.newsNlp.sentimentLabel === "Bullish" ? "bg-emerald-500/20 text-emerald-400" :
                      forecastResponse.newsNlp.sentimentLabel === "Bearish" ? "bg-rose-500/20 text-rose-400" :
                      forecastResponse.newsNlp.sentimentLabel === "Highly Unstable" ? "bg-fuchsia-500/20 text-fuchsia-400" :
                      "bg-slate-500/20 text-slate-400"
                    }`}>
                      {forecastResponse.newsNlp.sentimentLabel}
                    </span>
                  </div>

                  <div class="flex items-center gap-6 my-1">
                    <div class="text-left">
                      <span class="text-[9px] text-slate-500 uppercase font-black block tracking-widest leading-none mb-1">Score Avg</span>
                      <div class="text-3xl font-black font-mono tracking-tighter text-slate-100">
                        {forecastResponse.newsNlp.sentimentScoreAverage > 0 ? "+" : ""}{formatNumber(forecastResponse.newsNlp.sentimentScoreAverage, 2)}
                      </div>
                    </div>
                    
                    {/* Visual Meter bar ranging from -1.0 to +1.0 */}
                    <div class="flex-1">
                      <div class="flex justify-between text-[9px] text-slate-500 font-mono mb-1">
                        <span>BEARISH (-1.0)</span>
                        <span>BULLISH (+1.0)</span>
                      </div>
                      <div class="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-white/5 relative">
                        <div 
                          style={{ 
                            left: "50%", 
                            width: `${Math.abs(forecastResponse.newsNlp.sentimentScoreAverage) * 50}%`,
                            transform: forecastResponse.newsNlp.sentimentScoreAverage < 0 ? "translateX(-100%)" : "none"
                          }}
                          class={`absolute top-0 h-full rounded-full transition-all duration-300 ${
                            forecastResponse.newsNlp.sentimentScoreAverage >= 0 ? "bg-gradient-to-r from-indigo-500 to-emerald-400" : "bg-gradient-to-l from-indigo-500 to-rose-400"
                          }`}
                        ></div>
                        <div class="absolute left-1/2 top-0 w-0.5 h-full bg-slate-400/40"></div>
                      </div>
                    </div>
                  </div>

                  {/* Decision Explanation detail statement */}
                  <div class="bg-indigo-950/20 border border-indigo-500/15 p-3 rounded-xl mt-1">
                    <span class="text-[9px] uppercase font-bold text-indigo-300 tracking-wider block mb-0.5">Automated Desk Recommendation</span>
                    <p class="text-[11px] text-slate-300 leading-relaxed font-sans font-medium">
                      {forecastResponse.newsNlp.decisionRationality}
                    </p>
                  </div>
                </div>

                {/* News feed list side (7cols) */}
                <div class="lg:col-span-7 flex flex-col gap-2.5">
                  <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Recent NLP News Feed for {forecastResponse.ticker}</span>
                  
                  <div class="space-y-2 max-h-[178px] overflow-y-auto custom-scrollbar pr-1">
                    {forecastResponse.newsNlp.news.map((item, nIdx) => (
                      <div key={nIdx} class="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 hover:bg-white/[0.04] transition-all">
                        <div class="flex-1 min-w-0 pr-1">
                          <p class="text-[11px] text-slate-200 leading-relaxed font-semibold">{item.headline}</p>
                          <div class="flex items-center gap-2 mt-1 text-[9px] text-slate-500">
                            <span class="font-bold text-indigo-400">{item.source}</span>
                            <span>•</span>
                            <span>{item.timeAgo}</span>
                          </div>
                        </div>
                        
                        {/* Tag score */}
                        <span class={`flex-shrink-0 text-[10px] font-mono font-bold px-2 py-0.5 rounded leading-none ${
                          item.sentimentScore > 0.4 ? "bg-emerald-500/10 text-emerald-400" :
                          item.sentimentScore < -0.2 ? "bg-rose-500/10 text-rose-400" :
                          "bg-slate-800 text-slate-400"
                        }`}>
                          {item.sentimentScore > 0 ? "+" : ""}{item.sentimentScore.toFixed(1)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </section>
          )}

          {/* CORE CHARTS STAGE WINDOW */}
          <div class="p-6 rounded-3xl frosted-glass flex flex-col shadow-2xl relative">
            
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-lg font-black bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">Multi-Model Trajectory Forecast</h3>
                <p className="text-xs text-slate-400">Combines historical regime limits with autoregressive predicted paths.</p>
              </div>

              {/* Model Select Options */}
              <div className="flex flex-wrap bg-slate-900/50 p-1 rounded-xl border border-white/10 self-stretch md:self-auto gap-1">
                <button
                  id="tab-btn-transformer"
                  onClick={() => setActiveModelView("transformer")}
                  className={`flex-1 md:flex-none px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all flex items-center gap-1.5 justify-center ${activeModelView === "transformer" ? "bg-indigo-500 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  Transformer
                </button>
                <button
                  id="tab-btn-lstm"
                  onClick={() => setActiveModelView("lstm")}
                  className={`flex-1 md:flex-none px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all flex items-center gap-1.5 justify-center ${activeModelView === "lstm" ? "bg-indigo-500 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}
                >
                  <Brain className="w-3.5 h-3.5" />
                  LSTM Feed
                </button>
                <button
                  id="tab-btn-svr"
                  onClick={() => setActiveModelView("arima_expo")}
                  className={`flex-1 md:flex-none px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all flex items-center gap-1.5 justify-center ${activeModelView === "arima_expo" ? "bg-indigo-500 text-white shadow" : "text-slate-400 hover:text-slate-200"}`}
                >
                  <Workflow className="w-3.5 h-3.5" />
                  SVR Residual
                </button>
                <button
                  id="tab-btn-arima-lstm"
                  onClick={() => setActiveModelView("arima_lstm")}
                  className={`flex-1 md:flex-none px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all flex items-center gap-1.5 justify-center ${activeModelView === "arima_lstm" ? "bg-gradient-to-r from-indigo-500 via-purple-500 to-fuchsia-500 text-white shadow-lg shadow-purple-500/20" : "text-purple-300/80 hover:text-purple-200"}`}
                >
                  <Layers3 className="w-3.5 h-3.5 text-purple-300 animate-pulse" />
                  ARIMA-LSTM
                </button>
              </div>
            </div>

            {/* Interactive SVG Render Stage */}
            <div className="relative w-full overflow-hidden mb-4 bg-slate-950/70 rounded-2xl border border-white/10 p-2 select-none group">
              
              {/* Prominent BIG Forecast Value overlay at the top-right of the chart */}
              {activeModelStats && (
                <div className="absolute top-4 right-4 flex items-center gap-3 frosted-glass-intense p-3.5 rounded-2xl border border-indigo-500/30 shadow-2xl z-30 pointer-events-none animate-fade-in">
                  <div className="text-left font-mono">
                    <span className="text-[9px] text-indigo-300 uppercase font-black block tracking-widest leading-none mb-1">
                      🔮 {activeModelStats.modelId === "arima_lstm" ? "ARIMA-LSTM Hybrid" : activeModelStats.modelId === "arima_expo" ? "SVR Residual model" : activeModelStats.modelId === "transformer" ? "Attention model" : "LSTM model"} T+30 Forecast
                    </span>
                    <div className="text-xl font-black tracking-tight text-white flex items-baseline gap-1.5 leading-none">
                      ₹{formatNumber(activeModelStats.monthlyForecast, 2)}
                      <span className={`text-[10px] font-bold ${activeModelStats.monthlyForecast >= currentPrice ? "text-emerald-400" : "text-rose-400"}`}>
                        {activeModelStats.monthlyForecast >= currentPrice ? "▲" : "▼"}{formatNumber(Math.abs(((activeModelStats.monthlyForecast - currentPrice) / (currentPrice || 1)) * 100), 2)}%
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Regime Shading Overlay Background (Absolute Coordinates block matched to grid) */}
              {showRegimeShadingOnChart && (
                <div class="absolute inset-0 flex pointer-events-none opacity-[0.06] z-10">
                  {historical.map((pt, i) => {
                    const rType = regimes[i]?.regime || "Consolidation (Stable)";
                    const meta = getRegimeColor(rType);
                    const widthFraction = 100 / totalLength;
                    return (
                      <div 
                        key={i} 
                        style={{ width: `${widthFraction}%`, backgroundColor: meta.rawHex }}
                        class="h-full"
                      />
                    );
                  })}
                  {/* Forecast span is given standard indigo shading */}
                  {predictedPath.map((_, i) => {
                    const widthFraction = 100 / totalLength;
                    return (
                      <div 
                        key={i} 
                        style={{ width: `${widthFraction}%` }}
                        class="h-full bg-indigo-500"
                      />
                    );
                  })}
                </div>
              )}

              {/* Custom SVG Drawing canvas */}
              <svg 
                viewBox={`0 0 ${chartWidth} ${chartHeight}`} 
                class="w-full h-auto overflow-visible z-20 relative font-sans"
              >
                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((p, idx) => {
                  const val = axisMin + (axisMax - axisMin) * p;
                  const hY = getY(val);
                  return (
                    <g key={idx} class="opacity-30">
                      <line x1="40" y1={hY} x2={chartWidth - 20} y2={hY} stroke="rgba(255,255,255,0.1)" stroke-dasharray="3 3" />
                      <text x="35" y={hY + 3} textAnchor="end" fill="rgba(255,255,255,0.45)" className="text-[9px] font-mono">₹{formatNumber(val, 0)}</text>
                    </g>
                  );
                })}

                {/* Shading Separator line for forecast interface transition */}
                {historical.length > 0 && (
                  <g class="z-20">
                    <line 
                      x1={getX(historical.length - 1)} 
                      y1="10" 
                      x2={getX(historical.length - 1)} 
                      y2={chartHeight - 15} 
                      stroke="#818cf8" 
                      stroke-width="1.5" 
                      stroke-dasharray="4 2" 
                      class="opacity-60"
                    />
                    <rect 
                      x={getX(historical.length - 1) + 4} 
                      y="15" 
                      width="92" 
                      height="18" 
                      rx="4" 
                      fill="rgba(15, 23, 42, 0.9)" 
                      stroke="rgba(129, 140, 248, 0.4)" 
                      stroke-width="1"
                    />
                    <text 
                      x={getX(historical.length - 1) + 12} 
                      y="27" 
                      fill="#a5b4fc" 
                      class="text-[8px] font-mono font-bold tracking-widest uppercase"
                    >
                      🔮 FORECAST ERA
                    </text>
                  </g>
                )}

                {/* Plot Confidence Bands Area */}
                {showConfidenceBands && confidencePathStr && (
                  <path 
                    d={confidencePathStr} 
                    fill="rgba(99, 102, 241, 0.08)" 
                    stroke="rgba(99, 102, 241, 0.12)" 
                    stroke-width="1"
                    class="transition-all"
                  />
                )}

                {/* Plot Backtest Model Fitted Line (Actual vs Forecast comparison) */}
                {fittedPathStr && (
                  <path 
                    d={fittedPathStr} 
                    fill="none" 
                    stroke="#fbbf24" 
                    strokeWidth="1.8" 
                    strokeDasharray="4 4"
                    className="transition-all opacity-80"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Plot Historical Line */}
                {histPathStr && (
                  <path 
                    d={histPathStr} 
                    fill="none" 
                    stroke="url(#historicalGrad)" 
                    strokeWidth="2.5" 
                    className="transition-all"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Plot Forecasting Projective Line */}
                {predPathStr && (
                  <path 
                    d={predPathStr} 
                    fill="none" 
                    stroke="#a855f7" 
                    strokeWidth="3" 
                    strokeDasharray="3 2" 
                    className="transition-all animate-dash"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Inline plot mapping for active critical anomaly warnings on chart */}
                {showAnomaliesOnChart && alerts.map((warning, wIdx) => {
                  const histIdx = historical.findIndex(pt => pt.date === warning.date);
                  if (histIdx === -1) return null;
                  const x = getX(histIdx);
                  const y = getY(historical[histIdx].value);
                  const isCritical = warning.severity === "critical" || warning.severity === "high";

                  return (
                    <g key={wIdx} className="cursor-pointer group/node" onClick={() => setHoveredDataPoint({
                      date: warning.date,
                      value: historical[histIdx].value,
                      regime: regimes[histIdx]?.regime,
                      isForecast: false
                    })}>
                      <circle 
                        cx={x} 
                        cy={y} 
                        r={isCritical ? "6" : "5"} 
                        fill={isCritical ? "#ef4444" : "#f1c40f"} 
                        className="animate-ping opacity-60"
                      />
                      <circle 
                        cx={x} 
                        cy={y} 
                        r={isCritical ? "4.5" : "3.5"} 
                        fill={isCritical ? "#f43f5e" : "#f59e0b"} 
                        stroke="#0f172a" 
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}

                {/* SVG Definitions for Gradients */}
                <defs>
                  <linearGradient id="historicalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#4f46e5" />
                    <stop offset="100%" stopColor="#06b6d4" />
                  </linearGradient>
                </defs>

                {/* Mouse interaction tracking transparent bars */}
                {pointsToShowOnChart.map((d, i) => {
                  const x = getX(i);
                  const width = chartWidth / pointsToShowOnChart.length;
                  return (
                    <rect
                      key={i}
                      x={x - width/2}
                      y="10"
                      width={width}
                      height={chartHeight - 20}
                      fill="transparent"
                      class="cursor-crosshair hover:fill-indigo-500/[0.03]"
                      onMouseEnter={() => {
                        setHoveredDataPoint({
                          date: d.date,
                          value: d.value,
                          regime: regimes[i]?.regime,
                          isForecast: false
                        });
                      }}
                    />
                  );
                })}

                {/* Mouse interaction for predicted path points */}
                {predictedPath.map((pt, i) => {
                  const idx = historical.length + i;
                  const x = getX(idx);
                  const width = chartWidth / totalLength;
                  return (
                    <rect
                      key={idx}
                      x={x - width/2}
                      y="10"
                      width={width}
                      height={chartHeight - 20}
                      fill="transparent"
                      class="cursor-crosshair hover:fill-purple-500/[0.04]"
                      onMouseEnter={() => {
                        setHoveredDataPoint({
                          date: pt.date,
                          value: pt.value,
                          upper: activeModelStats?.confidenceUpper[i],
                          lower: activeModelStats?.confidenceLower[i],
                          isForecast: true
                        });
                      }}
                    />
                  );
                })}
              </svg>

              {/* Dynamic Interactive HUD Tooltip placed inside */}
              <div class="absolute bottom-4 left-4 frosted-glass-intense p-3.5 rounded-xl text-slate-200 text-xs min-w-56 pointer-events-none transition-all duration-150 shadow-xl border border-white/20">
                <div class="flex items-center justify-between gap-3 font-mono text-[10px] text-indigo-400 mb-1">
                  <span>METRIC TRACKER</span>
                  <Clock class="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                </div>
                {hoveredDataPoint ? (
                  <div class="space-y-1 font-mono">
                    <div class="flex justify-between">
                      <span class="text-slate-400">Date:</span>
                      <span class="text-white font-bold">{hoveredDataPoint.date}</span>
                    </div>
                    <div className="flex justify-between items-baseline">
                      <span className="text-slate-400">Price Pt:</span>
                      <span className="text-emerald-400 text-sm font-bold">₹{formatNumber(hoveredDataPoint.value, 2)}</span>
                    </div>
                    {hoveredDataPoint.regime && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Regime:</span>
                        <span className="text-white font-bold">{hoveredDataPoint.regime}</span>
                      </div>
                    )}
                    {hoveredDataPoint.isForecast && (
                      <div className="border-t border-white/10 pt-1.5 mt-1 text-[11px] space-y-0.5 text-indigo-300">
                        <div className="flex justify-between">
                          <span>Band High:</span>
                          <span className="text-slate-100 font-bold">₹{formatNumber(hoveredDataPoint.upper, 2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Band Low:</span>
                          <span className="text-slate-100 font-bold">₹{formatNumber(hoveredDataPoint.lower, 2)}</span>
                        </div>
                      </div>
                    )}
                    <span class="text-[9px] text-indigo-400/70 block text-right mt-1.5">
                      {hoveredDataPoint.isForecast ? "🔮 PROJECTION DATA" : "📊 HISTORICAL INDEX"}
                    </span>
                  </div>
                ) : (
                  <div class="text-slate-400 text-[11px] leading-relaxed flex items-center gap-2">
                    <Info class="w-4 h-4 text-indigo-400 flex-shrink-0" />
                    <span>Hover cursor over graph points above to query instant parameter stats inline.</span>
                  </div>
                )}
              </div>

            </div>

            {/* Quick Chart Legend */}
            <div className="flex flex-wrap items-center justify-start gap-4 text-xs font-mono text-slate-400 bg-white/[0.02] border border-white/5 p-3 rounded-xl">
              <span className="flex items-center gap-2">
                <span className="w-3 h-0.5 bg-gradient-to-r from-indigo-500 to-cyan-400 inline-block"></span>
                Historical Benchmark Close
              </span>
              <span className="flex items-center gap-2">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-500 inline-block"></span>
                Model Backtest Fit (Forecast vs Actual)
              </span>
              <span className="flex items-center gap-2">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-purple-400 inline-block"></span>
                Future Projected Horizon
              </span>
              {showConfidenceBands && (
                <span className="flex items-center gap-2">
                  <span className="w-3 h-2 bg-indigo-500/10 border border-indigo-500/20 inline-block"></span>
                  Variance Uncertainty Band
                </span>
              )}
              <span class="w-px h-4 bg-white/10 hidden md:inline"></span>
              <span class="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px] text-slate-400">
                Regimes:
              </span>
              <span class="flex items-center gap-1 text-[10px]">
                <span class="w-2 h-2 rounded-full bg-emerald-500"></span> Bullish
              </span>
              <span class="flex items-center gap-1 text-[10px]">
                <span class="w-2 h-2 rounded-full bg-rose-500"></span> Bearish
              </span>
              <span class="flex items-center gap-1 text-[10px]">
                <span class="w-2 h-2 rounded-full bg-amber-500"></span> Stable
              </span>
              <span class="flex items-center gap-1 text-[10px]">
                <span class="w-2 h-2 rounded-full bg-fuchsia-500"></span> Volatile
              </span>
            </div>

          </div>

          {/* ACTIVE REGIME STATE TRACKER */}
          <section class="grid grid-cols-1 md:grid-cols-4 gap-4">
            
            <article class="p-5 rounded-2xl border bg-white/5 backdrop-blur-md shadow-lg flex flex-col justify-between" style={{ borderColor: currentRegimeMeta.rawHex + "40" }}>
              <div>
                <span class="text-[10px] text-slate-400 uppercase tracking-wider block font-bold mb-1">Identified Phase</span>
                <h4 id="regime-status" class={`text-lg font-black tracking-wide leading-tight ${currentRegimeMeta.text}`}>{currentRegime}</h4>
              </div>
              <p class="text-[11px] text-slate-400 mt-2 leading-relaxed">
                Volatilities & structural indicators mapping classifies current pricing boundaries as {currentRegime}.
              </p>
            </article>

            {/* Daily target projection summary Card */}
            <article className="p-5 rounded-2xl frosted-glass shadow-lg flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">T+1 Daily Outlook</span>
                <h4 className="text-2xl font-black text-white font-mono tracking-tight">₹{formatNumber(activeModelStats?.dailyForecast, 2)}</h4>
              </div>
              <div className="flex items-center justify-between text-xs mt-2">
                <span className="text-[10px] text-indigo-300">Variance Shift</span>
                <span className={`font-extrabold font-mono ${((activeModelStats?.dailyForecast || 0) >= currentPrice) ? "text-emerald-400" : "text-rose-400"}`}>
                  {((activeModelStats?.dailyForecast || 0) >= currentPrice) ? "+" : ""}{formatNumber((((activeModelStats?.dailyForecast || 0) - currentPrice)/currentPrice)*100, 2)}%
                </span>
              </div>
            </article>

            {/* Weekly target projection summary Card */}
            <article className="p-5 rounded-2xl frosted-glass shadow-lg flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">T+7 Weekly Forecast</span>
                <h4 className="text-2xl font-black text-white font-mono tracking-tight">₹{formatNumber(activeModelStats?.weeklyForecast, 2)}</h4>
              </div>
              <div className="flex items-center justify-between text-xs mt-2">
                <span className="text-[10px] text-indigo-300">Tactical Momentum</span>
                <span className={`font-extrabold font-mono ${((activeModelStats?.weeklyForecast || 0) >= currentPrice) ? "text-emerald-400" : "text-rose-400"}`}>
                  {((activeModelStats?.weeklyForecast || 0) >= currentPrice) ? "+" : ""}{formatNumber((((activeModelStats?.weeklyForecast || 0) - currentPrice)/currentPrice)*100, 2)}%
                </span>
              </div>
            </article>

            {/* Monthly target projection summary Card */}
            <article className="p-5 rounded-2xl bg-indigo-950/25 border border-indigo-500/20 shadow-lg shadow-indigo-950/30 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest block mb-1">T+30 Monthly target</span>
                <h4 className="text-2xl font-black text-white font-mono tracking-tight">₹{formatNumber(activeModelStats?.monthlyForecast, 2)}</h4>
              </div>
              <div className="flex items-center justify-between text-xs mt-2">
                <span className="text-[10px] text-indigo-400">Consensus</span>
                <span className={`font-extrabold font-mono ${((activeModelStats?.monthlyForecast || 0) >= currentPrice) ? "text-emerald-400" : "text-rose-400"}`}>
                  {((activeModelStats?.monthlyForecast || 0) >= currentPrice) ? "+" : ""}{formatNumber((((activeModelStats?.monthlyForecast || 0) - currentPrice)/currentPrice)*100, 2)}%
                </span>
              </div>
            </article>

          </section>

          {/* TWO COLUMN GRID BELOW CHARTS */}
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* LEFT COLUMN: CRITICAL SYSTEM ALERTS INBOX (5 Columns) */}
            <section class="lg:col-span-5 flex flex-col gap-4">
              <div class="p-5 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md flex flex-col h-full shadow-xl">
                
                <div class="flex items-center justify-between mb-4">
                  <div class="flex items-center gap-2">
                    <span class="relative flex h-3 w-3">
                      <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      <span class="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
                    </span>
                    <h3 id="alerts-title" class="text-sm font-bold text-slate-200 uppercase tracking-wider">Automated Warnings & Alerts Inbox</h3>
                  </div>
                  <span class="text-[10px] font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded-md border border-white/5 font-extrabold">{alerts.length} Alerts</span>
                </div>

                {/* Sub scrolling window */}
                <div class="space-y-3 max-h-[380px] overflow-y-auto custom-scrollbar pr-1.5">
                  {alerts.length === 0 ? (
                    <div class="text-center py-10 border border-dashed border-slate-700/60 rounded-xl bg-slate-900/10">
                      <ShieldCheck class="w-8 h-8 text-slate-500 mx-auto mb-2" />
                      <p class="text-xs text-slate-400">Structural integrity stable. No volatility outliers found.</p>
                    </div>
                  ) : (
                    alerts.map((warning, index) => {
                      const isCritical = warning.severity === "critical" || warning.severity === "high";
                      return (
                        <div 
                          key={warning.id || index}
                          class={`p-3.5 rounded-xl border flex gap-3 transition-opacity duration-200 hover:bg-white/[0.02] ${isCritical ? "bg-rose-500/5 border-rose-500/20 text-rose-100" : "bg-amber-500/5 border-amber-500/20 text-amber-100"}`}
                        >
                          <div class="flex-shrink-0 mt-0.5">
                            {isCritical ? (
                              <AlertTriangle class="w-4 h-4 text-rose-400 animate-pulse" />
                            ) : (
                              <Info class="w-4 h-4 text-amber-400" />
                            )}
                          </div>
                          <div class="flex-1 min-w-0">
                            <div class="flex justify-between items-baseline mb-1">
                              <h5 class="text-xs font-extrabold tracking-tight truncate">{warning.title}</h5>
                              <span class="text-[8px] font-mono opacity-60 ml-2 whitespace-nowrap">{warning.date}</span>
                            </div>
                            <p class="text-[11px] text-slate-400 leading-relaxed mb-1.5">{warning.description}</p>
                            <div class="flex items-center gap-2">
                              <span class={`text-[8px] font-mono px-1.5 py-0.5 rounded uppercase font-extrabold ${isCritical ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                {warning.severity}
                              </span>
                              {warning.metricValue !== 0 && (
                                <span class="text-[9px] font-mono text-slate-500">
                                  Metric: {formatNumber(warning.metricValue, 2)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

              </div>
            </section>

            {/* RIGHT COLUMN: AI EXPERT ADVISOR (7 Columns) */}
            <section class="lg:col-span-7 flex flex-col gap-4">
              <div class="p-6 rounded-3xl bg-indigo-950/20 border border-indigo-500/20 backdrop-blur-md shadow-2xl relative overflow-hidden flex flex-col min-h-[380px]">
                
                {/* Decorative purple accent box line */}
                <div class="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl pointer-events-none"></div>

                <div class="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
                  <div class="flex items-center gap-2.5">
                    <div class="w-7 h-7 bg-indigo-500/20 rounded-lg flex items-center justify-center border border-indigo-500/30">
                      <Sparkles class="w-4 h-4 text-indigo-400" />
                    </div>
                    <div>
                      <h3 class="text-sm font-extrabold tracking-wider uppercase text-indigo-300 font-mono">Macro Institutional Advisory Report</h3>
                      <p class="text-[10px] text-slate-400">Formulated by Gemini AI Research Core</p>
                    </div>
                  </div>

                  <div class="flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-full text-[10px] font-bold uppercase font-mono">
                    <span class="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping"></span>
                    Gemini Live
                  </div>
                </div>

                {/* Main analysis text */}
                {analyzingAI ? (
                  <div class="flex-1 flex flex-col items-center justify-center py-12 text-center text-slate-400 gap-3">
                    <RefreshCw class="w-8 h-8 text-indigo-400 animate-spin" />
                    <div>
                      <p class="text-xs font-bold text-white">Consolidating statistical multi-model targets...</p>
                      <p class="text-[10px] text-slate-500 mt-1">Executing mathematical backtest evaluations via GenAI proxy...</p>
                    </div>
                  </div>
                ) : forecastResponse?.expertReport ? (
                  <div class="flex-1 space-y-4 text-xs">
                    
                    {/* Executive Summary */}
                    <div class="p-3.5 rounded-xl bg-indigo-500/5 border border-indigo-500/10">
                      <span class="text-[10px] text-indigo-400 font-bold uppercase tracking-wider font-mono block mb-1">Executive Summary</span>
                      <p class="text-slate-100 font-medium leading-relaxed italic">
                        &ldquo;{forecastResponse.expertReport.summary}&rdquo;
                      </p>
                    </div>

                    {/* Insights Block */}
                    <div>
                      <span class="text-[10px] text-slate-400 font-bold uppercase tracking-widest font-mono block mb-2">Model Convergence & Crossovers</span>
                      <ul class="space-y-1.5 text-slate-300">
                        {forecastResponse.expertReport.insights.map((insight, idx) => (
                          <li key={idx} class="flex items-start gap-2 leading-relaxed">
                            <span class="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 flex-shrink-0"></span>
                            <span>{insight}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Volatilities & Anomalies analysis */}
                    <div>
                      <span class="text-[10px] text-slate-400 font-bold uppercase tracking-widest font-mono block mb-2">Volatility & Outlier Assessment</span>
                      <ul class="space-y-1.5 text-slate-300">
                        {forecastResponse.expertReport.anomaliesDetected.map((anom, idx) => (
                          <li key={idx} class="flex items-start gap-2 leading-relaxed">
                            <span class="w-1.5 h-1.5 rounded-full bg-fuchsia-400 mt-1.5 flex-shrink-0"></span>
                            <span>{anom}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Projected Trends layout side-by-side */}
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                      <div class="p-3 rounded-xl bg-slate-900/40 border border-white/5">
                        <span class="text-[9px] text-indigo-300 font-bold uppercase tracking-widest block mb-1 font-mono">T+7 Days Horizon</span>
                        <p class="text-[11px] text-slate-300 leading-relaxed">{forecastResponse.expertReport.projectedTrends.shortTerm}</p>
                      </div>
                      <div class="p-3 rounded-xl bg-slate-900/40 border border-white/5">
                        <span class="text-[9px] text-purple-300 font-bold uppercase tracking-widest block mb-1 font-mono">T+30 Days Horizon</span>
                        <p class="text-[11px] text-slate-300 leading-relaxed">{forecastResponse.expertReport.projectedTrends.mediumTerm}</p>
                      </div>
                    </div>

                    {/* Recommended hedging posture */}
                    <div class="pt-2 border-t border-white/5 flex flex-col md:flex-row items-start md:items-center gap-3 bg-indigo-500/5 p-3 rounded-xl">
                      <div class="p-1.5 bg-indigo-500/10 rounded-lg border border-indigo-500/20 text-indigo-300">
                        <ShieldCheck class="w-5 h-5 text-indigo-400" />
                      </div>
                      <div class="min-w-0">
                        <span class="text-[9px] text-indigo-300 font-bold uppercase tracking-wider block font-mono">Hedging & Capital Allocation Posture</span>
                        <p class="text-[11px] text-slate-200 font-semibold">{forecastResponse.expertReport.recommendingActions}</p>
                      </div>
                    </div>

                  </div>
                ) : (
                  <div class="flex-1 flex flex-col items-center justify-center py-12 text-slate-500 text-center text-xs">
                    <Info class="w-8 h-8 text-slate-600 mb-2" />
                    <span>No active advisory report yet. Connect Gemini on startup.</span>
                  </div>
                )}

              </div>
            </section>

          </div>

          {/* COMPREHENSIVE ALL-MODEL BACKTEST PERFORMANCE MATRIX */}
          <section id="model-comparison-matrix" className="p-5 rounded-2xl frosted-glass shadow-xl select-none mb-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Multi-Model Backtest Performance Comparison Matrix</h4>
                <p className="text-[11px] text-slate-400">Side-by-side accuracy validation and dynamic bias telemetry.</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {forecastResponse && [
                forecastResponse.multiModelForecasts.transformer,
                forecastResponse.multiModelForecasts.lstm,
                forecastResponse.multiModelForecasts.arima_expo,
                forecastResponse.multiModelForecasts.arima_lstm
              ].filter(Boolean).map((mStatsClassNameHelper) => {
                const mStats = mStatsClassNameHelper as ModelForecastResult;
                const isActive = activeModelView === mStats.modelId;
                return (
                  <button 
                    id={`matrix-btn-${mStats.modelId}`}
                    key={mStats.modelId}
                    onClick={() => setActiveModelView(mStats.modelId as ForecastModelId)}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      isActive 
                        ? "bg-indigo-600/15 border-indigo-500/40 shadow-lg shadow-indigo-600/5 ring-1 ring-indigo-500/30" 
                        : "bg-slate-900/30 border-white/5 hover:bg-slate-900/50 hover:border-white/10"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[9px] uppercase font-bold text-indigo-400 font-mono tracking-wider">
                        {mStats.modelId === "arima_lstm" ? "ARIMA + LSTM Hybrid" : mStats.modelId === "arima_expo" ? "SVR + Residual Core" : mStats.modelId === "transformer" ? "Attention Feed" : "RNN Cell Feed"}
                      </span>
                      <span className={`text-[8.5px] px-1.5 py-0.5 rounded font-bold font-mono ${
                        mStats.modelId === "arima_lstm" ? "bg-purple-500/20 text-purple-300 border border-purple-500/30" : mStats.accuracyMetric.r2 > 0.94 ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"
                      }`}>
                        {mStats.modelId === "arima_lstm" ? "ADVANCED" : mStats.accuracyMetric.r2 > 0.94 ? "PRO GRADE" : "STABLE"}
                      </span>
                    </div>

                    <h5 className="text-xs font-extrabold text-slate-100 truncate mb-3">{mStats.modelName}</h5>

                    <div className="grid grid-cols-3 gap-1.5 text-center bg-slate-950/40 p-2 rounded-lg border border-white/5 mb-3 font-mono">
                      <div>
                        <span className="text-[8px] text-slate-500 uppercase block">R² Score</span>
                        <span className="text-xs font-bold text-emerald-400">{formatNumber(mStats.accuracyMetric.r2, 4)}</span>
                      </div>
                      <div>
                        <span className="text-[8px] text-slate-500 uppercase block">MAE Price</span>
                        <span className="text-xs font-bold text-slate-200">{formatNumber(mStats.accuracyMetric.mae, 2)}</span>
                      </div>
                      <div>
                        <span className="text-[8px] text-slate-500 uppercase block">RMSE Var</span>
                        <span className="text-xs font-bold text-fuchsia-400">{formatNumber(mStats.accuracyMetric.rmse, 2)}</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
                      <span>T+1 Forecast Target:</span>
                      <span className="text-white font-bold">₹{formatNumber(mStats.dailyForecast, 2)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* DYNAMIC TIMELINE POINTS GRID VIEW */}
          <section id="timeline-ledger" className="p-5 rounded-2xl frosted-glass shadow-xl select-none">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Dynamic Timeline Ledger</h4>
                <p className="text-[11px] text-slate-400">Deep tabular indices matching the core mathematical outputs.</p>
              </div>
              
              <div className="flex items-center gap-1.5 bg-slate-950/60 p-1 rounded-xl border border-white/5">
                <button
                  id="tab-btn-backtest"
                  onClick={() => setTableTab("backtest")}
                  className={`px-3 py-1 text-[10px] uppercase tracking-wider font-extrabold rounded-lg font-mono transition-all cursor-pointer ${
                    tableTab === "backtest" 
                      ? "bg-indigo-600/30 text-white border-b-2 border-indigo-400" 
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Backtest Fit (Actual vs Model)
                </button>
                <button
                  id="tab-btn-forecast"
                  onClick={() => setTableTab("forecast")}
                  className={`px-3 py-1 text-[10px] uppercase tracking-wider font-extrabold rounded-lg font-mono transition-all cursor-pointer ${
                    tableTab === "forecast" 
                      ? "bg-indigo-600/30 text-white border-b-2 border-indigo-400" 
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  30-Day Outlook Forecast
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="bg-slate-900/90 text-slate-300 text-[10px] uppercase tracking-wider border-b border-white/10">
                    <th className="p-3">Reference Date</th>
                    <th className="p-3 text-right">Historical Close (₹)</th>
                    <th className="p-3 text-right">Model Prediction (₹)</th>
                    <th className="p-3 text-right">Spread Confidence Low</th>
                    <th className="p-3 text-right">Spread Confidence High</th>
                    <th className="p-3 text-right">Local Variance (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  {tableTab === "backtest" ? (
                    historical.slice(-8).map((pt, i) => {
                      const actualIdx = historical.length - 8 + i;
                      const regimeData = regimes[actualIdx];
                      const modelVal = activeModelStats?.historicalFit?.[actualIdx]?.value;
                      const vol = regimeData?.volatility || 0.012;

                      return (
                        <tr key={i} className="hover:bg-white/[0.02]">
                          <td className="p-3 font-semibold text-slate-100 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                            {pt.date}
                          </td>
                          <td className="p-3 text-right font-bold text-emerald-400">₹{formatNumber(pt.value, 2)}</td>
                          <td className="p-3 text-right text-indigo-300 font-bold">
                            {modelVal ? `₹${formatNumber(modelVal, 2)}` : "--"}
                          </td>
                          <td className="p-3 text-right opacity-80 text-rose-300">
                            {modelVal ? `₹${formatNumber(modelVal * (1 - vol), 2)}` : "--"}
                          </td>
                          <td className="p-3 text-right opacity-80 text-emerald-300">
                            {modelVal ? `₹${formatNumber(modelVal * (1 + vol), 2)}` : "--"}
                          </td>
                          <td className="p-3 text-right text-indigo-400">{formatNumber(vol * 100, 3)}%</td>
                        </tr>
                      );
                    })
                  ) : (
                    predictedPath.slice(0, 8).map((pt, i) => {
                      const lower = activeModelStats?.confidenceLower?.[i];
                      const upper = activeModelStats?.confidenceUpper?.[i];

                      return (
                        <tr key={i} className="hover:bg-white/[0.02]">
                          <td className="p-3 font-semibold text-slate-100 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-fuchsia-400 animate-pulse" />
                            {pt.date}
                          </td>
                          <td className="p-3 text-right opacity-40 text-slate-500">-- (Future)</td>
                          <td className="p-3 text-right font-bold text-fuchsia-400">₹{formatNumber(pt.value, 2)}</td>
                          <td className="p-3 text-right text-rose-300 font-semibold">
                            {lower ? `₹${formatNumber(lower, 2)}` : "--"}
                          </td>
                          <td className="p-3 text-right text-emerald-300 font-semibold">
                            {upper ? `₹${formatNumber(upper, 2)}` : "--"}
                          </td>
                          <td className="p-3 text-right opacity-40 text-slate-500">--</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

          </section>

          {/* FOOTER METADATA BANNER */}
          <footer class="h-12 flex items-center justify-between text-[10px] font-mono text-slate-500 border-t border-white/5 py-8 mt-4 select-none">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Encrypted Node Sync Active</span>
            </div>
            <span>© 2026 VORTEX ANALYTICS CO. &bull; DEEP REGIME TRACING</span>
          </footer>

        </main>

      </div>

      {/* MODAL WINDOW FOR CUSTOM DATA PASTE FEEDER */}
      {showCustomModal && (
        <div class="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div 
            id="custom-data-feeder-modal"
            class="w-full max-w-lg bg-slate-900 border border-white/10 rounded-3xl p-6 shadow-2xl relative frosted-glass-intense"
          >
            
            <button 
              onClick={() => setShowCustomModal(false)}
              class="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors"
            >
              <X class="w-5 h-5" />
            </button>

            <div class="flex items-center gap-3 mb-4">
              <div class="w-9 h-9 bg-indigo-500/20 rounded-xl flex items-center justify-center border border-indigo-500/30">
                <Database class="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <h3 class="text-sm font-bold text-white uppercase tracking-wider">Custom Timeseries Feeder</h3>
                <p class="text-[11px] text-slate-400">Paste your raw daily dataset directly into the Vortex.AI matrix engine.</p>
              </div>
            </div>

            {customError && (
              <div class="p-3.5 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle class="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>{customError}</span>
              </div>
            )}

            <div class="space-y-4">
              <div>
                <label class="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Usage Guidelines</label>
                <div class="text-[11px] text-slate-400 bg-slate-950/50 p-3 rounded-xl space-y-1 leading-relaxed">
                  <p>&bull; Format: <strong>DATE, PRICE_VALUE</strong> on each consecutive line.</p>
                  <p>&bull; Delimiters: Comma (<kbd>,</kbd>) or tab (<kbd>\t</kbd>).</p>
                  <p>&bull; E.g: <span class="font-mono text-indigo-300">2026-06-01, 142.50</span></p>
                </div>
              </div>

              <div>
                <textarea
                  id="custom-timeseries-paste"
                  value={customDataText}
                  onChange={(e) => setCustomDataText(e.target.value)}
                  class="w-full h-48 bg-slate-950/80 border border-white/10 rounded-xl p-3 text-xs font-mono text-emerald-400 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500 custom-scrollbar"
                />
              </div>

              <div class="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowCustomModal(false)}
                  class="px-4 py-2 hover:bg-white/5 rounded-xl text-xs font-semibold text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  id="process-custom-data"
                  onClick={handleCustomSubmit}
                  class="px-5 py-2 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 rounded-xl text-xs font-bold text-white transition-all shadow-lg shadow-indigo-500/20"
                >
                  Process Matrix
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* WATCHLIST MODAL OVERLAY */}
      {showWatchlistModal && (
        <div class="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-3 md:p-6 overflow-y-auto">
          <div 
            id="watchlist-modal"
            class="w-full max-w-5xl bg-slate-900 border border-amber-500/30 rounded-3xl p-5 md:p-7 shadow-2xl relative frosted-glass-intense my-auto max-h-[92vh] flex flex-col"
          >
            {/* Close button */}
            <button 
              id="close-watchlist-modal-btn"
              onClick={() => setShowWatchlistModal(false)}
              class="absolute top-5 right-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer z-10"
            >
              <X class="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pr-8 pb-4 border-b border-white/10">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 bg-amber-500/20 rounded-2xl flex items-center justify-center border border-amber-500/40 shadow-lg shadow-amber-500/10">
                  <Star class="w-6 h-6 text-amber-400 fill-amber-400/40" />
                </div>
                <div>
                  <h3 class="text-lg font-black text-white uppercase tracking-wide flex items-center gap-2">
                    My Personal Watchlist
                    <span class="text-xs bg-amber-500/20 text-amber-300 font-mono px-2 py-0.5 rounded-full border border-amber-500/30 font-extrabold">
                      {watchlistData.length} Tracked
                    </span>
                  </h3>
                  <p class="text-xs text-slate-400">Actual settled market close prices vs ARIMA-LSTM & multi-model forecast projections.</p>
                </div>
              </div>

              {/* Download and Refresh Controls */}
              <div class="flex flex-wrap items-center gap-2">
                <button
                  id="refresh-watchlist-btn"
                  onClick={() => fetchWatchlistSummary(watchlistTickers)}
                  disabled={loadingWatchlist}
                  class="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw class={`w-3.5 h-3.5 text-indigo-400 ${loadingWatchlist ? "animate-spin" : ""}`} />
                  Refresh
                </button>

                <button
                  id="download-watchlist-csv-btn"
                  onClick={downloadWatchlistCSV}
                  disabled={watchlistData.length === 0}
                  class="px-3.5 py-2 bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-md cursor-pointer disabled:opacity-50"
                >
                  <FileSpreadsheet class="w-3.5 h-3.5" />
                  CSV
                </button>

                <button
                  id="download-watchlist-pdf-btn"
                  onClick={downloadWatchlistPDF}
                  disabled={watchlistData.length === 0}
                  class="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 text-slate-950 font-black rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50"
                >
                  <FileText class="w-3.5 h-3.5 fill-slate-950/20" />
                  Download PDF
                </button>
              </div>
            </div>

            {/* Add New Ticker Controls & Filter Bar */}
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 mb-5">
              {/* Add Input */}
              <div class="md:col-span-7 flex gap-2 bg-slate-950/60 p-2 rounded-2xl border border-white/10">
                <div class="relative flex-1">
                  <input
                    id="add-watchlist-input"
                    type="text"
                    placeholder="Add ticker symbol (e.g. RELIANCE, TATAMOTORS, SBIN, NVDA)..."
                    value={newWatchlistInput}
                    onChange={(e) => setNewWatchlistInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        addTickerToWatchlist(newWatchlistInput);
                      }
                    }}
                    class="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <button
                  id="add-watchlist-btn"
                  onClick={() => addTickerToWatchlist(newWatchlistInput)}
                  class="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-md"
                >
                  <Plus class="w-4 h-4 stroke-[3]" />
                  Add Ticker
                </button>
              </div>

              {/* Filter Watchlist */}
              <div class="md:col-span-5 flex items-center gap-2 bg-slate-950/60 p-2 rounded-2xl border border-white/10">
                <Search class="w-4 h-4 text-slate-400 ml-2" />
                <input
                  id="filter-watchlist-input"
                  type="text"
                  placeholder="Filter watchlist..."
                  value={watchlistFilterText}
                  onChange={(e) => setWatchlistFilterText(e.target.value)}
                  class="w-full bg-transparent border-none text-xs font-mono text-white placeholder-slate-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Quick preset chips */}
            <div class="flex items-center gap-2 overflow-x-auto pb-2 mb-4 text-[10px] custom-scrollbar">
              <span class="text-slate-500 font-bold uppercase tracking-wider whitespace-nowrap">Presets:</span>
              {["NIFTY", "RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "TATAMOTORS", "SBIN", "JIOFIN", "BTC", "NVDA", "GOLD"].map(ticker => {
                const isAdded = watchlistTickers.includes(ticker);
                return (
                  <button
                    key={ticker}
                    onClick={() => {
                      if (isAdded) {
                        removeTickerFromWatchlist(ticker);
                      } else {
                        addTickerToWatchlist(ticker);
                      }
                    }}
                    class={`px-2.5 py-1 rounded-lg font-mono font-bold transition-all whitespace-nowrap flex items-center gap-1 border cursor-pointer ${
                      isAdded 
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40" 
                        : "bg-slate-900 text-slate-400 border-white/5 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    {isAdded ? <Star class="w-3 h-3 fill-amber-400 text-amber-400" /> : <Plus class="w-3 h-3 text-slate-500" />}
                    {ticker}
                  </button>
                );
              })}
            </div>

            {/* Watchlist Main Table */}
            <div class="flex-1 overflow-y-auto custom-scrollbar rounded-2xl border border-white/10 bg-slate-950/50 min-h-[220px]">
              {loadingWatchlist && watchlistData.length === 0 ? (
                <div class="p-12 text-center text-slate-400 space-y-3">
                  <RefreshCw class="w-8 h-8 text-amber-400 animate-spin mx-auto" />
                  <p class="text-xs font-bold text-slate-200">Processing NSE Settled Closes & ARIMA-LSTM Forecast Matrix...</p>
                </div>
              ) : watchlistData.length === 0 ? (
                <div class="p-12 text-center text-slate-500 space-y-2">
                  <Star class="w-8 h-8 text-slate-600 mx-auto opacity-50" />
                  <p class="text-xs text-slate-400">Your personal watchlist is currently empty.</p>
                  <p class="text-[11px] text-slate-500">Type a ticker symbol above or click presets to build your tracking matrix.</p>
                </div>
              ) : (
                <table className="w-full text-left text-xs font-mono">
                  <thead class="sticky top-0 bg-slate-950 z-10">
                    <tr className="text-slate-400 text-[10px] uppercase tracking-wider border-b border-white/10 bg-slate-900/90">
                      <th className="p-3">Asset / Symbol</th>
                      <th className="p-3 text-right">Actual Close (₹)</th>
                      <th className="p-3 text-right">T+1 Daily Target</th>
                      <th className="p-3 text-right">T+7 Weekly Target</th>
                      <th className="p-3 text-right">T+30 Monthly Target</th>
                      <th className="p-3 text-center">30D Expected Return</th>
                      <th className="p-3 text-center">Regime</th>
                      <th className="p-3 text-right">R² Precision</th>
                      <th className="p-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-300">
                    {watchlistData
                      .filter(item => 
                        item.ticker.toLowerCase().includes(watchlistFilterText.toLowerCase()) || 
                        item.name.toLowerCase().includes(watchlistFilterText.toLowerCase())
                      )
                      .map((item) => {
                        const isGain = item.return30dPct >= 0;
                        const dailyGain = item.dailyForecast >= item.lastPrice;
                        return (
                          <tr key={item.ticker} className="hover:bg-white/[0.03] transition-colors">
                            <td className="p-3 font-semibold text-slate-100">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => removeTickerFromWatchlist(item.ticker)}
                                  title="Remove from Watchlist"
                                  className="text-amber-400 hover:text-rose-400 transition-colors p-1 rounded cursor-pointer"
                                >
                                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                                </button>
                                <div>
                                  <div className="font-extrabold text-white text-xs">{item.ticker}</div>
                                  <div className="text-[10px] text-slate-400 truncate max-w-[140px]">{item.name}</div>
                                </div>
                              </div>
                            </td>

                            <td className="p-3 text-right font-bold text-slate-100">
                              ₹{formatNumber(item.lastPrice, 2)}
                              <span className="block text-[9px] text-slate-500 font-normal">Settled: {item.lastDate}</span>
                            </td>

                            <td className={`p-3 text-right font-bold ${dailyGain ? "text-emerald-400" : "text-rose-400"}`}>
                              ₹{formatNumber(item.dailyForecast, 2)}
                              <span className="block text-[9px] opacity-80">
                                {dailyGain ? "+" : ""}{formatNumber(((item.dailyForecast - item.lastPrice)/item.lastPrice)*100, 2)}%
                              </span>
                            </td>

                            <td className="p-3 text-right font-semibold text-slate-200">
                              ₹{formatNumber(item.weeklyForecast, 2)}
                            </td>

                            <td className="p-3 text-right font-bold text-purple-300">
                              ₹{formatNumber(item.monthlyForecast, 2)}
                            </td>

                            <td className="p-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                isGain ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                              }`}>
                                {isGain ? "+" : ""}{formatNumber(item.return30dPct, 2)}%
                              </span>
                            </td>

                            <td className="p-3 text-center">
                              <span className="text-[10px] bg-slate-900 border border-white/10 px-2 py-0.5 rounded text-slate-300">
                                {item.currentRegime.split(" ")[0]}
                              </span>
                            </td>

                            <td className="p-3 text-right font-mono text-emerald-400 font-bold">
                              {formatNumber(item.r2, 3)}
                            </td>

                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setShowWatchlistModal(false);
                                    changeTicker(item.ticker);
                                  }}
                                  title="Inspect full model charts"
                                  className="px-2.5 py-1 bg-indigo-600/30 hover:bg-indigo-600/60 text-indigo-300 border border-indigo-500/40 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  Chart
                                </button>
                                <button
                                  onClick={() => removeTickerFromWatchlist(item.ticker)}
                                  title="Delete ticker"
                                  className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Modal Footer */}
            <div class="mt-4 pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
              <div class="flex items-center gap-2">
                <ShieldCheck class="w-4 h-4 text-emerald-400" />
                <span>ARIMA-LSTM Deep Quantitative Engine Active &bull; All Prices NSE Settled</span>
              </div>
              <div class="flex items-center gap-4">
                <button
                  onClick={downloadWatchlistCSV}
                  class="text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FileSpreadsheet class="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  onClick={downloadWatchlistPDF}
                  class="text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FileText class="w-3.5 h-3.5" />
                  Export PDF Report
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
