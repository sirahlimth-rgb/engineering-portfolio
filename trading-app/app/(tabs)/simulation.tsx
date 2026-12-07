import {
  View, Text, TextInput, StyleSheet,
  Pressable, ScrollView, Modal, Platform, ActivityIndicator,
} from "react-native";
import { useState, useEffect, useRef } from "react";
import { router } from "expo-router";
import { setSimulationResult } from "@/store";

const API_URL = "http://127.0.0.1:5000";

const POPULAR_STOCKS = [
  { symbol: "AAPL",  name: "Apple Inc." },
  { symbol: "MSFT",  name: "Microsoft Corporation" },
  { symbol: "GOOGL", name: "Alphabet Inc." },
  { symbol: "AMZN",  name: "Amazon.com Inc." },
  { symbol: "NVDA",  name: "NVIDIA Corporation" },
  { symbol: "META",  name: "Meta Platforms Inc." },
  { symbol: "TSLA",  name: "Tesla Inc." },
  { symbol: "NFLX",  name: "Netflix Inc." },
  { symbol: "AMD",   name: "Advanced Micro Devices" },
  { symbol: "INTC",  name: "Intel Corporation" },
  { symbol: "BABA",  name: "Alibaba Group Holding" },
  { symbol: "DIS",   name: "Walt Disney Company" },
  { symbol: "PYPL",  name: "PayPal Holdings Inc." },
  { symbol: "UBER",  name: "Uber Technologies Inc." },
  { symbol: "SPOT",  name: "Spotify Technology S.A." },
  { symbol: "SQ",    name: "Block Inc." },
  { symbol: "COIN",  name: "Coinbase Global Inc." },
  { symbol: "PLTR",  name: "Palantir Technologies" },
  { symbol: "BA",    name: "Boeing Company" },
  { symbol: "JPM",   name: "JPMorgan Chase & Co." },
  { symbol: "GS",    name: "Goldman Sachs Group" },
  { symbol: "V",     name: "Visa Inc." },
  { symbol: "MA",    name: "Mastercard Inc." },
  { symbol: "WMT",   name: "Walmart Inc." },
  { symbol: "JNJ",   name: "Johnson & Johnson" },
  { symbol: "PFE",   name: "Pfizer Inc." },
  { symbol: "KO",    name: "Coca-Cola Company" },
  { symbol: "PEP",   name: "PepsiCo Inc." },
  { symbol: "SBUX",  name: "Starbucks Corporation" },
  { symbol: "MCD",   name: "McDonald's Corporation" },
  { symbol: "SHOP",  name: "Shopify Inc." },
  { symbol: "SNAP",  name: "Snap Inc." },
  { symbol: "NET",   name: "Cloudflare Inc." },
  { symbol: "CRWD",  name: "CrowdStrike Holdings" },
  { symbol: "ZM",    name: "Zoom Video Communications" },
  { symbol: "ROKU",  name: "Roku Inc." },
  { symbol: "ABNB",  name: "Airbnb Inc." },
  { symbol: "LYFT",  name: "Lyft Inc." },
  { symbol: "RIVN",  name: "Rivian Automotive" },
  { symbol: "NIO",   name: "NIO Inc." },
  { symbol: "GM",    name: "General Motors" },
  { symbol: "F",     name: "Ford Motor Company" },
  { symbol: "XOM",   name: "ExxonMobil Corporation" },
  { symbol: "CVX",   name: "Chevron Corporation" },
  { symbol: "MRNA",  name: "Moderna Inc." },
  { symbol: "AMGN",  name: "Amgen Inc." },
  { symbol: "GILD",  name: "Gilead Sciences" },
  { symbol: "ORCL",  name: "Oracle Corporation" },
  { symbol: "CRM",   name: "Salesforce Inc." },
  { symbol: "NOW",   name: "ServiceNow Inc." },
  { symbol: "ADBE",  name: "Adobe Inc." },
];

const STRATEGIES = [
  { label: "1 · Moving Average Crossover", value: "Moving Average" },
  { label: "2 · RSI (Relative Strength Index)", value: "RSI" },
  { label: "3 · MACD", value: "MACD" },
  { label: "4 · Bollinger Bands", value: "Bollinger Band" },
  { label: "5 · EMA Crossover", value: "EMA" },
  { label: "6 · Stochastic Oscillator", value: "Stochastic Oscillator" },
];

type PriceInfo = { date: string; closing_price: number } | null;

export default function SimulationScreen() {
  const [stockQuery, setStockQuery]   = useState("AAPL");
  const [stockName,  setStockName]    = useState("Apple Inc.");
  const [suggestions, setSuggestions] = useState<typeof POPULAR_STOCKS>([]);
  const [showSuggestions, setShowSug] = useState(false);

  const [capital,   setCapital]   = useState("10000");
  const [startDate, setStartDate] = useState("2023-01-01");
  const [endDate,   setEndDate]   = useState("2024-01-01");
  const [quantity,  setQuantity]  = useState("0");
  const [strategy,  setStrategy]  = useState(STRATEGIES[0]);
  const [showModal, setShowModal] = useState(false);
  const [loading,   setLoading]   = useState(false);

  // Two separate price cards: entry (start) and exit (end)
  const [entryPrice,    setEntryPrice]    = useState<PriceInfo>(null);
  const [exitPrice,     setExitPrice]     = useState<PriceInfo>(null);
  const [entryFetching, setEntryFetching] = useState(false);
  const [exitFetching,  setExitFetching]  = useState(false);

  const entryTimer = useRef<any>(null);
  const exitTimer  = useRef<any>(null);

  const webDateStyle: any = {
    backgroundColor: "white", borderRadius: 12, padding: 14,
    fontSize: 16, marginBottom: 6, border: "1px solid #e5e7eb",
    width: "100%", boxSizing: "border-box", fontFamily: "inherit",
    color: "#111827", cursor: "pointer", outline: "none",
  };

  // ── Fetch entry price whenever stock or start date changes ───────────────
  useEffect(() => {
    if (!stockQuery || !startDate) return;
    clearTimeout(entryTimer.current);
    entryTimer.current = setTimeout(() => fetchPrice(stockQuery, startDate, "entry"), 700);
    return () => clearTimeout(entryTimer.current);
  }, [stockQuery, startDate]);

  // ── Fetch exit price whenever stock or end date changes ──────────────────
  useEffect(() => {
    if (!stockQuery || !endDate) return;
    clearTimeout(exitTimer.current);
    exitTimer.current = setTimeout(() => fetchPrice(stockQuery, endDate, "exit"), 700);
    return () => clearTimeout(exitTimer.current);
  }, [stockQuery, endDate]);

  const fetchPrice = async (symbol: string, date: string, kind: "entry" | "exit") => {
    try {
      if (kind === "entry") { setEntryFetching(true); setEntryPrice(null); }
      else                  { setExitFetching(true);  setExitPrice(null);  }

      const res  = await fetch(`${API_URL}/api/price?symbol=${symbol}&date=${date}`);
      const json = await res.json();

      if (json.closing_price) {
        if (kind === "entry") setEntryPrice(json);
        else                  setExitPrice(json);
      }
    } catch { /* backend not running */ }
    finally {
      if (kind === "entry") setEntryFetching(false);
      else                  setExitFetching(false);
    }
  };

  // ── Stock search ─────────────────────────────────────────────────────────
  const handleStockInput = (text: string) => {
    const upper = text.toUpperCase();
    setStockQuery(upper);
    setStockName("");
    setEntryPrice(null);
    setExitPrice(null);
    if (text.length > 0) {
      const q      = text.toLowerCase();
      const result = POPULAR_STOCKS.filter(
        s => s.symbol.toLowerCase().startsWith(q) || s.name.toLowerCase().includes(q)
      ).slice(0, 6);
      setSuggestions(result);
      setShowSug(result.length > 0);
    } else {
      setSuggestions([]);
      setShowSug(false);
    }
  };

  const selectStock = (item: { symbol: string; name: string }) => {
    setStockQuery(item.symbol);
    setStockName(item.name);
    setSuggestions([]);
    setShowSug(false);
  };

  // ── Run simulation ───────────────────────────────────────────────────────
  const runSimulation = async () => {
    if (!stockQuery.trim()) { alert("Please enter a stock symbol."); return; }
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol:     stockQuery,
          capital:    Number(capital),
          start_date: startDate,
          end_date:   endDate,
          strategy:   strategy.value,
          quantity:   Number(quantity) || 0,
        }),
      });
      const result = await res.json();
      if (result.error) { alert(result.error); return; }
      setSimulationResult(result);
      router.push("/result");
    } catch {
      alert("Cannot connect to Flask backend. Make sure python app.py is running.");
    } finally {
      setLoading(false);
    }
  };

  // ── Price card helper ─────────────────────────────────────────────────────
  const PriceCard = ({
    label, fetching, info,
  }: { label: string; fetching: boolean; info: PriceInfo }) => (
    <View style={styles.priceCard}>
      <Text style={styles.priceCardLabel}>{label}</Text>
      {fetching ? (
        <View style={styles.priceRow}>
          <ActivityIndicator size="small" color="#16a34a" />
          <Text style={styles.priceFetching}> Fetching…</Text>
        </View>
      ) : info ? (
        <>
          <Text style={styles.priceDate}>{info.date}</Text>
          <Text style={styles.priceValue}>${info.closing_price.toLocaleString()}</Text>
        </>
      ) : (
        <Text style={styles.priceEmpty}>—</Text>
      )}
    </View>
  );

  return (
    <ScrollView style={styles.container} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.title}>Run Simulation</Text>

      {/* ── Stock Symbol ── */}
      <Text style={styles.label}>Stock Symbol</Text>
      <View style={styles.searchWrapper}>
        <TextInput
          style={styles.input}
          value={stockQuery}
          onChangeText={handleStockInput}
          placeholder="Search symbol or company name…"
          autoCapitalize="characters"
          onFocus={() => suggestions.length > 0 && setShowSug(true)}
          onBlur={() => setTimeout(() => setShowSug(false), 180)}
        />
        {stockName ? <Text style={styles.stockHint}>✓ {stockName}</Text> : null}
        {showSuggestions && (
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

      {/* ── Capital ── */}
      <Text style={styles.label}>Initial Capital ($)</Text>
      <TextInput style={styles.input} value={capital} onChangeText={setCapital}
        keyboardType="numeric" placeholder="e.g. 10000" />

      {/* ── Start Date ── */}
      <Text style={styles.label}>Start Date</Text>
      {Platform.OS === "web" ? (
        // @ts-ignore
        <input type="date" value={startDate}
          onChange={(e: any) => setStartDate(e.target.value)}
          style={webDateStyle} />
      ) : (
        <TextInput style={styles.input} value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />
      )}

      {/* ── End Date ── */}
      <Text style={styles.label}>End Date</Text>
      {Platform.OS === "web" ? (
        // @ts-ignore
        <input type="date" value={endDate}
          onChange={(e: any) => setEndDate(e.target.value)}
          style={webDateStyle} />
      ) : (
        <TextInput style={styles.input} value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" />
      )}

      {/* ── Live price cards ── */}
      <View style={styles.priceRow2}>
        <PriceCard label="📈 Entry price (start)" fetching={entryFetching} info={entryPrice} />
        <PriceCard label="📉 Exit price (end)"   fetching={exitFetching}  info={exitPrice}  />
      </View>

      {/* ── Quantity ── */}
      <Text style={[styles.label, { marginTop: 4 }]}>Quantity (shares per trade)</Text>
      <TextInput style={styles.input} value={quantity} onChangeText={setQuantity}
        keyboardType="numeric" placeholder="0 = use all available capital" />
      <Text style={styles.hint}>
        0 = invest all capital per trade · Any number = fixed shares per signal
      </Text>

      {/* ── Strategy ── */}
      <Text style={[styles.label, { marginTop: 6 }]}>Strategy</Text>
      <Pressable style={styles.dropdownButton} onPress={() => setShowModal(true)}>
        <Text style={styles.dropdownText}>{strategy.label}</Text>
        <Text style={styles.dropdownArrow}>▼</Text>
      </Pressable>

      <Modal visible={showModal} transparent animationType="fade"
        onRequestClose={() => setShowModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setShowModal(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Strategy</Text>
            {STRATEGIES.map(s => {
              const active = s.value === strategy.value;
              return (
                <Pressable key={s.value}
                  style={[styles.modalOption, active && styles.modalOptionActive]}
                  onPress={() => { setStrategy(s); setShowModal(false); }}>
                  <Text style={[styles.modalOptionText, active && styles.modalOptionTextActive]}>
                    {s.label}
                  </Text>
                  {active && <Text style={styles.modalCheck}>✓</Text>}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      {/* ── Run ── */}
      <Pressable style={[styles.button, loading && styles.buttonLoading]}
        onPress={runSimulation} disabled={loading}>
        <Text style={styles.buttonText}>{loading ? "Running…" : "Run Simulation"}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: "#f4f6f8" },
  title:     { fontSize: 28, fontWeight: "bold", marginTop: 40, marginBottom: 24, color: "#111827" },
  label:     { fontSize: 15, fontWeight: "600", marginBottom: 8, color: "#374151" },
  hint:      { fontSize: 12, color: "#9ca3af", marginTop: -10, marginBottom: 14, paddingLeft: 4 },
  input:     { backgroundColor: "white", borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 14, borderWidth: 1, borderColor: "#e5e7eb", color: "#111827" },

  searchWrapper: { position: "relative", zIndex: 100 },
  stockHint:     { fontSize: 13, color: "#16a34a", fontWeight: "600", marginTop: -10, marginBottom: 12, paddingLeft: 4 },
  suggBox:       { position: "absolute", top: 54, left: 0, right: 0, backgroundColor: "white", borderRadius: 12, borderWidth: 1, borderColor: "#e5e7eb", zIndex: 999, shadowColor: "#000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 8 },
  suggRow:       { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f3f4f6", gap: 10 },
  suggSymbol:    { width: 58, fontSize: 14, fontWeight: "700", color: "#111827" },
  suggName:      { flex: 1, fontSize: 13, color: "#6b7280" },

  // Price cards
  priceRow2:       { flexDirection: "row", gap: 10, marginTop: 10, marginBottom: 16 },
  priceCard:       { flex: 1, backgroundColor: "white", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: "#e5e7eb" },
  priceCardLabel:  { fontSize: 11, color: "#6b7280", marginBottom: 4 },
  priceRow:        { flexDirection: "row", alignItems: "center" },
  priceFetching:   { fontSize: 12, color: "#9ca3af" },
  priceDate:       { fontSize: 11, color: "#9ca3af", marginBottom: 2 },
  priceValue:      { fontSize: 18, fontWeight: "700", color: "#16a34a" },
  priceEmpty:      { fontSize: 16, color: "#d1d5db" },

  dropdownButton: { backgroundColor: "white", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, marginBottom: 20, borderWidth: 1, borderColor: "#e5e7eb", flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  dropdownText:   { fontSize: 16, color: "#111827", flex: 1 },
  dropdownArrow:  { fontSize: 11, color: "#9ca3af", marginLeft: 8 },

  modalOverlay:          { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center" },
  modalCard:             { backgroundColor: "white", borderRadius: 18, paddingBottom: 8, width: "88%", maxWidth: 420 },
  modalTitle:            { fontSize: 17, fontWeight: "700", color: "#111827", textAlign: "center", paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: "#f3f4f6", marginBottom: 6 },
  modalOption:           { flexDirection: "row", alignItems: "center", marginHorizontal: 8, paddingHorizontal: 14, paddingVertical: 14, borderRadius: 10 },
  modalOptionActive:     { backgroundColor: "#f0fdf4" },
  modalOptionText:       { flex: 1, fontSize: 15, color: "#374151" },
  modalOptionTextActive: { color: "#16a34a", fontWeight: "700" },
  modalCheck:            { fontSize: 16, color: "#16a34a", fontWeight: "700" },

  button:        { backgroundColor: "#16a34a", padding: 16, borderRadius: 12, alignItems: "center", marginTop: 4 },
  buttonLoading: { backgroundColor: "#86efac" },
  buttonText:    { color: "white", fontSize: 16, fontWeight: "bold" },
});