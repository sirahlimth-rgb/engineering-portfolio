import {
  View, Text, TextInput, StyleSheet, Pressable,
  ScrollView, Modal, Platform, ActivityIndicator,
} from "react-native";
import { useState } from "react";

const API_URL = "http://127.0.0.1:5000";

const POPULAR_STOCKS = [
  { symbol: "AAPL", name: "Apple Inc." }, { symbol: "MSFT", name: "Microsoft Corporation" },
  { symbol: "GOOGL", name: "Alphabet Inc." }, { symbol: "AMZN", name: "Amazon.com Inc." },
  { symbol: "NVDA", name: "NVIDIA Corporation" }, { symbol: "META", name: "Meta Platforms Inc." },
  { symbol: "TSLA", name: "Tesla Inc." }, { symbol: "NFLX", name: "Netflix Inc." },
  { symbol: "AMD", name: "Advanced Micro Devices" }, { symbol: "JPM", name: "JPMorgan Chase & Co." },
  { symbol: "V", name: "Visa Inc." }, { symbol: "MA", name: "Mastercard Inc." },
  { symbol: "DIS", name: "Walt Disney Company" }, { symbol: "UBER", name: "Uber Technologies" },
  { symbol: "COIN", name: "Coinbase Global Inc." }, { symbol: "PLTR", name: "Palantir Technologies" },
];

const STRATEGIES = [
  { label: "1 · Moving Average", value: "Moving Average" },
  { label: "2 · RSI", value: "RSI" },
  { label: "3 · MACD", value: "MACD" },
  { label: "4 · Bollinger Bands", value: "Bollinger Band" },
  { label: "5 · EMA Crossover", value: "EMA" },
  { label: "6 · Stochastic Oscillator", value: "Stochastic Oscillator" },
];

const SIGNAL_COLOR = { BUY: "#16a34a", SELL: "#dc2626", HOLD: "#6b7280" } as Record<string, string>;
const SIGNAL_BG    = { BUY: "#f0fdf4", SELL: "#fef2f2", HOLD: "#f9fafb" } as Record<string, string>;
const SIGNAL_EMOJI = { BUY: "🟢", SELL: "🔴", HOLD: "⏸️" } as Record<string, string>;

type Day = {
  date: string; open: number; high: number; low: number; close: number;
  signal: string; reason: string; indicators: Record<string, number | null>;
};

type TxLog = {
  date: string; action: string; price: number;
  qty: number; sharesHeld: number; cash: number; portfolioValue: number;
};

const webDateStyle: any = {
  backgroundColor: "white", borderRadius: 12, padding: 14,
  fontSize: 16, marginBottom: 14, border: "1px solid #e5e7eb",
  width: "100%", boxSizing: "border-box", fontFamily: "inherit",
  color: "#111827", cursor: "pointer", outline: "none",
};

export default function PaperScreen() {
  // Setup form
  const [stockQuery,  setStockQuery]  = useState("AAPL");
  const [stockName,   setStockName]   = useState("Apple Inc.");
  const [suggestions, setSuggestions] = useState<typeof POPULAR_STOCKS>([]);
  const [showSug,     setShowSug]     = useState(false);
  const [capital,     setCapital]     = useState("10000");
  const [startDate,   setStartDate]   = useState("2023-01-01");
  const [endDate,     setEndDate]     = useState("2024-01-01");
  const [quantity,    setQuantity]    = useState("0");
  const [strategy,    setStrategy]    = useState(STRATEGIES[0]);
  const [showModal,   setShowModal]   = useState(false);
  const [loading,     setLoading]     = useState(false);

  // Session state
  const [session,    setSession]    = useState<any>(null);   // full session from backend
  const [dayIndex,   setDayIndex]   = useState(0);
  const [cash,       setCash]       = useState(0);
  const [shares,     setShares]     = useState(0);
  const [txLog,      setTxLog]      = useState<TxLog[]>([]);
  const [sessionDone, setSessionDone] = useState(false);
  const [showLog,     setShowLog]     = useState(false);
  const [lastAction,  setLastAction]  = useState<string | null>(null);

  // ── Stock search ─────────────────────────────────────────────────────────
  const handleStockInput = (text: string) => {
    const upper = text.toUpperCase();
    setStockQuery(upper); setStockName("");
    if (text.length > 0) {
      const q = text.toLowerCase();
      const r = POPULAR_STOCKS.filter(
        s => s.symbol.toLowerCase().startsWith(q) || s.name.toLowerCase().includes(q)
      ).slice(0, 6);
      setSuggestions(r); setShowSug(r.length > 0);
    } else { setSuggestions([]); setShowSug(false); }
  };
  const selectStock = (item: typeof POPULAR_STOCKS[0]) => {
    setStockQuery(item.symbol); setStockName(item.name);
    setSuggestions([]); setShowSug(false);
  };

  // ── Start session ─────────────────────────────────────────────────────────
  const startSession = async () => {
    if (!stockQuery.trim()) { alert("Enter a stock symbol."); return; }
    try {
      setLoading(true);
      const res  = await fetch(`${API_URL}/api/paper/start`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: stockQuery, capital: Number(capital),
          start_date: startDate, end_date: endDate,
          strategy: strategy.value, quantity: Number(quantity) || 0,
        }),
      });
      const data = await res.json();
      if (data.error) { alert(data.error); return; }
      setSession(data);
      setCash(data.initial_capital);
      setShares(0);
      setTxLog([]);
      setDayIndex(0);
      setSessionDone(false);
      setLastAction(null);
    } catch {
      alert("Cannot connect to Flask backend.");
    } finally {
      setLoading(false);
    }
  };

  // ── Trading actions ───────────────────────────────────────────────────────
  const currentDay: Day | null = session ? session.days[dayIndex] : null;

  const calcPortfolio = (c: number, s: number, price: number) =>
    Math.round((c + s * price) * 100) / 100;

  const executeTrade = (override?: "BUY" | "SELL" | "HOLD") => {
    if (!currentDay || !session) return;
    const signal  = override ?? currentDay.signal;
    const price   = currentDay.close;
    const qty     = Number(quantity) || 0;
    let newCash   = cash;
    let newShares = shares;
    let tradedQty = 0;

    if (signal === "BUY" && newCash > 0 && newShares === 0) {
      const maxAffordable = Math.floor(newCash / price);
      tradedQty = qty > 0 ? Math.min(qty, maxAffordable) : maxAffordable;
      if (tradedQty > 0) { newCash -= tradedQty * price; newShares += tradedQty; }
    } else if (signal === "SELL" && newShares > 0) {
      tradedQty  = newShares;
      newCash   += newShares * price;
      newShares  = 0;
    }

    const portfolioValue = calcPortfolio(newCash, newShares, price);
    const entry: TxLog   = {
      date: currentDay.date, action: tradedQty > 0 ? signal : "HOLD",
      price, qty: tradedQty, sharesHeld: newShares, cash: Math.round(newCash * 100) / 100,
      portfolioValue,
    };

    setCash(newCash); setShares(newShares);
    setTxLog(prev => [...prev, entry]);
    setLastAction(entry.action);
    advanceDay();
  };

  const advanceDay = () => {
    if (!session) return;
    const next = dayIndex + 1;
    if (next >= session.days.length) { setSessionDone(true); }
    else { setDayIndex(next); setLastAction(null); }
  };

  const resetSession = () => {
    setSession(null); setDayIndex(0); setCash(0); setShares(0);
    setTxLog([]); setSessionDone(false); setLastAction(null);
  };

  // Final portfolio value
  const finalPortfolio = sessionDone && session
    ? calcPortfolio(cash, shares, session.days[session.days.length - 1].close)
    : 0;
  const finalPL        = finalPortfolio - Number(capital);
  const finalRet       = ((finalPL / Number(capital)) * 100).toFixed(2);

  // ── Setup screen ─────────────────────────────────────────────────────────
  if (!session) {
    return (
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={styles.title}>📋 Paper Trading</Text>
        <Text style={styles.subtitle}>Step through history day by day and test your decisions</Text>

        <Text style={styles.label}>Stock Symbol</Text>
        <View style={{ position: "relative", zIndex: 100 }}>
          <TextInput style={styles.input} value={stockQuery} onChangeText={handleStockInput}
            placeholder="Search…" autoCapitalize="characters"
            onFocus={() => suggestions.length > 0 && setShowSug(true)}
            onBlur={() => setTimeout(() => setShowSug(false), 180)} />
          {stockName ? <Text style={styles.stockHint}>✓ {stockName}</Text> : null}
          {showSug && (
            <View style={styles.suggBox}>
              {suggestions.map(item => (
                <Pressable key={item.symbol} style={styles.suggRow} onPress={() => selectStock(item)}>
                  <Text style={styles.suggSymbol}>{item.symbol}</Text>
                  <Text style={styles.suggName}>{item.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <Text style={styles.label}>Initial Capital ($)</Text>
        <TextInput style={styles.input} value={capital} onChangeText={setCapital}
          keyboardType="numeric" placeholder="e.g. 10000" />

        <Text style={styles.label}>Start Date</Text>
        {Platform.OS === "web"
          // @ts-ignore
          ? <input type="date" value={startDate} onChange={(e: any) => setStartDate(e.target.value)} style={webDateStyle} />
          : <TextInput style={styles.input} value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />}

        <Text style={styles.label}>End Date</Text>
        {Platform.OS === "web"
          // @ts-ignore
          ? <input type="date" value={endDate} onChange={(e: any) => setEndDate(e.target.value)} style={webDateStyle} />
          : <TextInput style={styles.input} value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" />}

        <Text style={styles.label}>Quantity per trade (0 = all-in)</Text>
        <TextInput style={styles.input} value={quantity} onChangeText={setQuantity}
          keyboardType="numeric" placeholder="0 = all available capital" />

        <Text style={styles.label}>Strategy</Text>
        <Pressable style={styles.dropdownButton} onPress={() => setShowModal(true)}>
          <Text style={styles.dropdownText}>{strategy.label}</Text>
          <Text style={styles.dropdownArrow}>▼</Text>
        </Pressable>

        <Modal visible={showModal} transparent animationType="fade" onRequestClose={() => setShowModal(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setShowModal(false)}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Select Strategy</Text>
              {STRATEGIES.map(s => {
                const active = s.value === strategy.value;
                return (
                  <Pressable key={s.value} style={[styles.modalOption, active && styles.modalOptionActive]}
                    onPress={() => { setStrategy(s); setShowModal(false); }}>
                    <Text style={[styles.modalOptionText, active && styles.modalOptionTextActive]}>{s.label}</Text>
                    {active && <Text style={{ color: "#16a34a", fontWeight: "700" }}>✓</Text>}
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Modal>

        <Pressable style={[styles.button, loading && styles.buttonLoading]} onPress={startSession} disabled={loading}>
          {loading
            ? <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <ActivityIndicator color="white" size="small" />
                <Text style={styles.buttonText}>Loading session…</Text>
              </View>
            : <Text style={styles.buttonText}>▶  Start Paper Trading</Text>}
        </Pressable>
      </ScrollView>
    );
  }

  // ── Session ended ─────────────────────────────────────────────────────────
  if (sessionDone) {
    const isProfit = finalPL >= 0;
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
        <Text style={styles.title}>Session Complete 🎯</Text>
        <View style={styles.summaryCard}>
          <Text style={styles.summarySymbol}>{session.symbol} · {session.strategy}</Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Initial Capital</Text>
              <Text style={styles.summaryValue}>${Number(capital).toLocaleString()}</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Final Value</Text>
              <Text style={styles.summaryValue}>${finalPortfolio.toLocaleString()}</Text>
            </View>
          </View>
          <View style={[styles.plBox, { backgroundColor: isProfit ? "#f0fdf4" : "#fef2f2" }]}>
            <Text style={[styles.plText, { color: isProfit ? "#16a34a" : "#dc2626" }]}>
              {isProfit ? "+" : ""}${finalPL.toFixed(2)}
            </Text>
            <Text style={[styles.retText, { color: isProfit ? "#16a34a" : "#dc2626" }]}>
              {isProfit ? "+" : ""}{finalRet}% return
            </Text>
          </View>
          <View style={styles.tradeCountRow}>
            {["BUY","SELL","HOLD"].map(t => {
              const count = txLog.filter(x => x.action === t).length;
              return (
                <View key={t} style={styles.tradeCountItem}>
                  <Text style={[styles.tradeCountNum, { color: SIGNAL_COLOR[t] }]}>{count}</Text>
                  <Text style={styles.tradeCountLabel}>{t}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <Pressable style={[styles.button, { backgroundColor: "#1e40af", marginBottom: 10 }]}
          onPress={() => setShowLog(true)}>
          <Text style={styles.buttonText}>📋  View Full Transaction Log</Text>
        </Pressable>
        <Pressable style={[styles.button, { backgroundColor: "#374151" }]} onPress={resetSession}>
          <Text style={styles.buttonText}>↩  New Session</Text>
        </Pressable>

        {/* Transaction log modal */}
        <Modal visible={showLog} animationType="slide" onRequestClose={() => setShowLog(false)}>
          <View style={{ flex: 1, backgroundColor: "#f4f6f8", padding: 16 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 50, marginBottom: 16 }}>
              <Text style={{ fontSize: 20, fontWeight: "800", color: "#111827" }}>Transaction Log</Text>
              <Pressable style={{ backgroundColor: "#f3f4f6", borderRadius: 20, width: 36, height: 36, alignItems: "center", justifyContent: "center" }}
                onPress={() => setShowLog(false)}>
                <Text style={{ fontSize: 16, fontWeight: "700" }}>✕</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: "row", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#e5e7eb", marginBottom: 4 }}>
              {["DATE","ACTION","PRICE","QTY","PORTFOLIO"].map(h => (
                <Text key={h} style={{ flex: 1, fontSize: 10, fontWeight: "700", color: "#9ca3af" }}>{h}</Text>
              ))}
            </View>
            <ScrollView>
              {txLog.map((t, i) => (
                <View key={i} style={{ flexDirection: "row", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#f3f4f6", backgroundColor: SIGNAL_BG[t.action] ?? "#f9fafb", borderRadius: 6, marginBottom: 2, paddingHorizontal: 4 }}>
                  <Text style={{ flex: 1, fontSize: 11, color: "#374151" }}>{t.date}</Text>
                  <View style={{ flex: 1, alignItems: "center" }}>
                    <View style={{ backgroundColor: SIGNAL_COLOR[t.action], borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 10, fontWeight: "800", color: "white" }}>{t.action}</Text>
                    </View>
                  </View>
                  <Text style={{ flex: 1, fontSize: 11, color: "#111827" }}>${t.price}</Text>
                  <Text style={{ flex: 1, fontSize: 11, color: t.action === "BUY" ? "#16a34a" : t.action === "SELL" ? "#dc2626" : "#9ca3af" }}>{t.qty > 0 ? t.qty : "-"}</Text>
                  <Text style={{ flex: 1, fontSize: 11, fontWeight: "600", color: t.portfolioValue >= Number(capital) ? "#16a34a" : "#dc2626" }}>${t.portfolioValue.toLocaleString()}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </Modal>
      </ScrollView>
    );
  }

  // ── Active trading day ────────────────────────────────────────────────────
  const progress    = ((dayIndex + 1) / session.total_days) * 100;
  const portfolioNow = calcPortfolio(cash, shares, currentDay!.close);
  const isUp         = portfolioNow >= Number(capital);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Header */}
      <View style={styles.sessionHeader}>
        <View>
          <Text style={styles.sessionSymbol}>{session.symbol}</Text>
          <Text style={styles.sessionStrategy}>{session.strategy}</Text>
        </View>
        <Pressable style={styles.quitBtn} onPress={resetSession}>
          <Text style={styles.quitBtnText}>✕ Quit</Text>
        </Pressable>
      </View>

      {/* Progress bar */}
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${progress}%` as any }]} />
      </View>
      <Text style={styles.progressLabel}>
        Day {dayIndex + 1} of {session.total_days}  ·  {currentDay!.date}
      </Text>

      {/* Portfolio status */}
      <View style={[styles.portfolioCard, { borderLeftColor: isUp ? "#16a34a" : "#dc2626" }]}>
        <View style={styles.portfolioRow}>
          <View style={styles.portfolioItem}>
            <Text style={styles.portfolioLabel}>Portfolio Value</Text>
            <Text style={[styles.portfolioValue, { color: isUp ? "#16a34a" : "#dc2626" }]}>
              ${portfolioNow.toLocaleString()}
            </Text>
          </View>
          <View style={styles.portfolioItem}>
            <Text style={styles.portfolioLabel}>Cash</Text>
            <Text style={styles.portfolioValue}>${Math.round(cash).toLocaleString()}</Text>
          </View>
          <View style={styles.portfolioItem}>
            <Text style={styles.portfolioLabel}>Shares</Text>
            <Text style={styles.portfolioValue}>{shares}</Text>
          </View>
        </View>
        <Text style={[styles.portfolioPL, { color: isUp ? "#16a34a" : "#dc2626" }]}>
          {isUp ? "+" : ""}${(portfolioNow - Number(capital)).toFixed(2)} ({isUp ? "+" : ""}{(((portfolioNow - Number(capital)) / Number(capital)) * 100).toFixed(2)}%)
        </Text>
      </View>

      {/* Today's price */}
      <View style={styles.priceCard}>
        <Text style={styles.priceDateLabel}>{currentDay!.date}</Text>
        <Text style={styles.priceClose}>${currentDay!.close}</Text>
        <View style={styles.ohlcRow}>
          {[
            { l: "Open",  v: currentDay!.open },
            { l: "High",  v: currentDay!.high },
            { l: "Low",   v: currentDay!.low  },
          ].map(x => (
            <View key={x.l} style={styles.ohlcItem}>
              <Text style={styles.ohlcLabel}>{x.l}</Text>
              <Text style={styles.ohlcValue}>${x.v}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Signal card */}
      <View style={[styles.signalCard, { backgroundColor: SIGNAL_BG[currentDay!.signal] ?? "#f9fafb",
        borderLeftColor: SIGNAL_COLOR[currentDay!.signal] }]}>
        <View style={styles.signalHeader}>
          <Text style={styles.signalEmoji}>{SIGNAL_EMOJI[currentDay!.signal]}</Text>
          <Text style={[styles.signalType, { color: SIGNAL_COLOR[currentDay!.signal] }]}>
            Strategy Signal: {currentDay!.signal}
          </Text>
        </View>
        <Text style={styles.signalReason}>{currentDay!.reason}</Text>

        {/* Indicator pills */}
        <View style={styles.indicatorRow}>
          {Object.entries(currentDay!.indicators).map(([key, val]) =>
            val != null ? (
              <View key={key} style={styles.indicatorPill}>
                <Text style={styles.indicatorKey}>{key}</Text>
                <Text style={styles.indicatorVal}>{val}</Text>
              </View>
            ) : null
          )}
        </View>
      </View>

      {/* Action buttons */}
      <Text style={styles.actionLabel}>Your Decision:</Text>
      <View style={styles.actionRow}>
        <Pressable style={[styles.actionBtn, styles.buyBtn]} onPress={() => executeTrade("BUY")}>
          <Text style={styles.actionBtnText}>▲ BUY</Text>
        </Pressable>
        <Pressable style={[styles.actionBtn, styles.holdBtn]} onPress={() => executeTrade("HOLD")}>
          <Text style={styles.actionBtnText}>⏸ HOLD</Text>
        </Pressable>
        <Pressable style={[styles.actionBtn, styles.sellBtn]} onPress={() => executeTrade("SELL")}>
          <Text style={styles.actionBtnText}>▼ SELL</Text>
        </Pressable>
      </View>

      <Pressable style={[styles.button, { backgroundColor: "#1e40af", marginTop: 8 }]}
        onPress={() => executeTrade()}>
        <Text style={styles.buttonText}>✅  Follow Strategy Signal ({currentDay!.signal})</Text>
      </Pressable>

      {/* Last action toast */}
      {lastAction && (
        <View style={[styles.lastActionToast, { backgroundColor: SIGNAL_BG[lastAction] }]}>
          <Text style={[styles.lastActionText, { color: SIGNAL_COLOR[lastAction] }]}>
            {SIGNAL_EMOJI[lastAction]}  Last action: {lastAction}
          </Text>
        </View>
      )}

      {/* Mini log */}
      {txLog.length > 0 && (
        <View style={styles.miniLog}>
          <Text style={styles.miniLogTitle}>Recent trades</Text>
          {txLog.slice(-4).reverse().map((t, i) => (
            <View key={i} style={styles.miniLogRow}>
              <View style={[styles.miniLogBadge, { backgroundColor: SIGNAL_COLOR[t.action] }]}>
                <Text style={styles.miniLogBadgeText}>{t.action}</Text>
              </View>
              <Text style={styles.miniLogDate}>{t.date}</Text>
              <Text style={styles.miniLogPrice}>${t.price}</Text>
              <Text style={[styles.miniLogPortfolio, { color: t.portfolioValue >= Number(capital) ? "#16a34a" : "#dc2626" }]}>
                ${t.portfolioValue.toLocaleString()}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f4f6f8", padding: 20 },
  title:     { fontSize: 26, fontWeight: "bold", marginTop: 40, marginBottom: 6, color: "#111827" },
  subtitle:  { fontSize: 14, color: "#6b7280", marginBottom: 24 },
  label:     { fontSize: 15, fontWeight: "600", marginBottom: 8, color: "#374151" },
  input:     { backgroundColor: "white", borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 14, borderWidth: 1, borderColor: "#e5e7eb", color: "#111827" },
  stockHint: { fontSize: 13, color: "#16a34a", fontWeight: "600", marginTop: -10, marginBottom: 12, paddingLeft: 4 },
  suggBox:   { position: "absolute", top: 54, left: 0, right: 0, backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#e5e7eb", zIndex: 999, elevation: 8 },
  suggRow:   { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f3f4f6", gap: 10 },
  suggSymbol:{ width: 58, fontSize: 14, fontWeight: "700", color: "#111827" },
  suggName:  { flex: 1, fontSize: 13, color: "#6b7280" },
  dropdownButton: { backgroundColor: "white", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, marginBottom: 20, borderWidth: 1, borderColor: "#e5e7eb", flexDirection: "row", justifyContent: "space-between" },
  dropdownText:   { fontSize: 16, color: "#111827", flex: 1 },
  dropdownArrow:  { fontSize: 11, color: "#9ca3af" },
  modalOverlay:   { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center" },
  modalCard:      { backgroundColor: "white", borderRadius: 18, paddingBottom: 8, width: "88%", maxWidth: 420 },
  modalTitle:     { fontSize: 17, fontWeight: "700", textAlign: "center", paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: "#f3f4f6", marginBottom: 6 },
  modalOption:    { flexDirection: "row", alignItems: "center", marginHorizontal: 8, paddingHorizontal: 14, paddingVertical: 14, borderRadius: 10 },
  modalOptionActive:     { backgroundColor: "#f0fdf4" },
  modalOptionText:       { flex: 1, fontSize: 15, color: "#374151" },
  modalOptionTextActive: { color: "#16a34a", fontWeight: "700" },
  button:        { backgroundColor: "#16a34a", padding: 16, borderRadius: 12, alignItems: "center", marginTop: 4 },
  buttonLoading: { backgroundColor: "#86efac" },
  buttonText:    { color: "white", fontSize: 15, fontWeight: "bold" },

  // Session header
  sessionHeader:   { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginTop: 40, marginBottom: 12 },
  sessionSymbol:   { fontSize: 26, fontWeight: "800", color: "#111827" },
  sessionStrategy: { fontSize: 14, color: "#6b7280" },
  quitBtn:         { backgroundColor: "#fee2e2", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  quitBtnText:     { color: "#dc2626", fontWeight: "700", fontSize: 13 },

  // Progress
  progressBarBg:   { height: 6, backgroundColor: "#e5e7eb", borderRadius: 3, marginBottom: 6, overflow: "hidden" },
  progressBarFill: { height: 6, backgroundColor: "#16a34a", borderRadius: 3 },
  progressLabel:   { fontSize: 12, color: "#9ca3af", marginBottom: 14, textAlign: "center" },

  // Portfolio card
  portfolioCard: { backgroundColor: "white", borderRadius: 14, padding: 16, marginBottom: 12, borderLeftWidth: 4 },
  portfolioRow:  { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  portfolioItem: { flex: 1 },
  portfolioLabel:{ fontSize: 11, color: "#9ca3af" },
  portfolioValue:{ fontSize: 17, fontWeight: "700", color: "#111827" },
  portfolioPL:   { fontSize: 14, fontWeight: "600" },

  // Price card
  priceCard:     { backgroundColor: "#111827", borderRadius: 14, padding: 16, marginBottom: 12 },
  priceDateLabel:{ fontSize: 12, color: "#9ca3af", marginBottom: 4 },
  priceClose:    { fontSize: 36, fontWeight: "800", color: "white", marginBottom: 10 },
  ohlcRow:       { flexDirection: "row", gap: 20 },
  ohlcItem:      {},
  ohlcLabel:     { fontSize: 10, color: "#9ca3af" },
  ohlcValue:     { fontSize: 14, fontWeight: "600", color: "#d1d5db" },

  // Signal card
  signalCard:    { borderRadius: 14, padding: 16, marginBottom: 12, borderLeftWidth: 4 },
  signalHeader:  { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  signalEmoji:   { fontSize: 24 },
  signalType:    { fontSize: 18, fontWeight: "800" },
  signalReason:  { fontSize: 13, color: "#374151", lineHeight: 20, marginBottom: 10 },
  indicatorRow:  { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  indicatorPill: { backgroundColor: "rgba(0,0,0,0.06)", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  indicatorKey:  { fontSize: 10, color: "#6b7280" },
  indicatorVal:  { fontSize: 14, fontWeight: "700", color: "#111827" },

  // Action buttons
  actionLabel: { fontSize: 13, color: "#9ca3af", textAlign: "center", marginBottom: 10 },
  actionRow:   { flexDirection: "row", gap: 10, marginBottom: 4 },
  actionBtn:   { flex: 1, padding: 16, borderRadius: 12, alignItems: "center" },
  buyBtn:      { backgroundColor: "#16a34a" },
  holdBtn:     { backgroundColor: "#6b7280" },
  sellBtn:     { backgroundColor: "#dc2626" },
  actionBtnText:{ color: "white", fontSize: 15, fontWeight: "800" },

  // Last action toast
  lastActionToast: { borderRadius: 12, padding: 12, marginTop: 12, alignItems: "center" },
  lastActionText:  { fontSize: 15, fontWeight: "700" },

  // Mini log
  miniLog:       { backgroundColor: "white", borderRadius: 14, padding: 14, marginTop: 14 },
  miniLogTitle:  { fontSize: 14, fontWeight: "700", color: "#111827", marginBottom: 10 },
  miniLogRow:    { flexDirection: "row", alignItems: "center", paddingVertical: 6, gap: 8, borderBottomWidth: 1, borderBottomColor: "#f3f4f6" },
  miniLogBadge:  { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 3 },
  miniLogBadgeText:{ fontSize: 10, fontWeight: "800", color: "white" },
  miniLogDate:   { flex: 1.5, fontSize: 12, color: "#6b7280" },
  miniLogPrice:  { flex: 1, fontSize: 12, color: "#111827" },
  miniLogPortfolio:{ flex: 1.5, fontSize: 12, fontWeight: "700", textAlign: "right" },

  // Summary screen
  summaryCard:    { backgroundColor: "white", borderRadius: 16, padding: 20, marginBottom: 20 },
  summarySymbol:  { fontSize: 20, fontWeight: "800", color: "#111827", marginBottom: 16 },
  summaryRow:     { flexDirection: "row", gap: 16, marginBottom: 16 },
  summaryItem:    { flex: 1 },
  summaryLabel:   { fontSize: 12, color: "#9ca3af" },
  summaryValue:   { fontSize: 18, fontWeight: "700", color: "#111827" },
  plBox:          { borderRadius: 12, padding: 16, alignItems: "center", marginBottom: 16 },
  plText:         { fontSize: 30, fontWeight: "800" },
  retText:        { fontSize: 16, fontWeight: "600", marginTop: 4 },
  tradeCountRow:  { flexDirection: "row", justifyContent: "space-around" },
  tradeCountItem: { alignItems: "center" },
  tradeCountNum:  { fontSize: 24, fontWeight: "800" },
  tradeCountLabel:{ fontSize: 11, color: "#9ca3af", marginTop: 2 },
});
