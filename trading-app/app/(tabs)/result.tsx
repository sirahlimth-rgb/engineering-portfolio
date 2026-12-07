import { View, Text, StyleSheet, ScrollView, Pressable, Platform } from "react-native";
import { useState } from "react";
import { getSimulationResult } from "@/store";

const API_URL = "http://127.0.0.1:5000";
type TxFilter = "ALL" | "BUY" | "SELL" | "HOLD";
const TYPE_COLOR: Record<string, string> = { BUY: "#16a34a", SELL: "#dc2626", HOLD: "#6b7280" };
const TYPE_BG:    Record<string, string> = { BUY: "#f0fdf4", SELL: "#fef2f2", HOLD: "#f9fafb" };

// ─── Recharts chart (web only) ────────────────────────────────────────────────
// Wrapped in try/catch — if recharts isn't installed yet the rest of the app
// still works; charts just won't render until you run: npm install recharts
let ChartBlock: any = null;
if (Platform.OS === "web") {
  try {
  const {
    ResponsiveContainer, ComposedChart, Line, Area,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
    Scatter,
  } = require("recharts");

  ChartBlock = function({ data, initial_capital }: { data: any[]; initial_capital: number }) {
    if (!data || data.length === 0) return null;

    // Thin out to max 300 points for performance
    const step    = Math.max(1, Math.floor(data.length / 300));
    const sampled = data.filter((_: any, i: number) => i % step === 0);

    // Buy / Sell scatter dots
    const buyDots  = data.filter((d: any) => d.type === "BUY");
    const sellDots = data.filter((d: any) => d.type === "SELL");

    const fmt = (v: number) => `$${v.toLocaleString()}`;

    return (
      <View>
        {/* ── Chart 1: Portfolio vs Buy & Hold ── */}
        <Text style={chartStyles.chartTitle}>📈 Portfolio Value vs Buy & Hold</Text>
        <View style={chartStyles.chartBox}>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={sampled} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v: string) => v.slice(0, 7)}
                interval={Math.floor(sampled.length / 6)} />
              <YAxis tickFormatter={fmt} tick={{ fontSize: 10 }} width={80} />
              <Tooltip formatter={(v: number, n: string) => [fmt(v), n]} labelStyle={{ fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine y={initial_capital} stroke="#d1d5db" strokeDasharray="4 4" label={{ value: "Start", fontSize: 10, fill: "#9ca3af" }} />
              <Area type="monotone" dataKey="portfolio_value" name="Strategy"
                stroke="#16a34a" fill="#dcfce7" fillOpacity={0.4} dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="buy_hold_value" name="Buy & Hold"
                stroke="#6366f1" dot={false} strokeWidth={1.5} strokeDasharray="5 3" />
            </ComposedChart>
          </ResponsiveContainer>
        </View>

        {/* ── Chart 2: Stock price with BUY/SELL markers ── */}
        <Text style={chartStyles.chartTitle}>💹 Price Chart with Buy/Sell Signals</Text>
        <View style={chartStyles.chartBox}>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={sampled} margin={{ top: 10, right: 20, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v: string) => v.slice(0, 7)}
                interval={Math.floor(sampled.length / 6)} />
              <YAxis tickFormatter={(v: number) => `$${v}`} tick={{ fontSize: 10 }} width={60} />
              <Tooltip formatter={(v: number) => [`$${v}`, "Price"]} labelStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="price" name="Price"
                stroke="#0ea5e9" fill="#e0f2fe" fillOpacity={0.3} dot={false} strokeWidth={1.5} />
              {/* BUY dots from full dataset */}
              <Scatter data={buyDots} dataKey="price" fill="#16a34a" name="BUY" shape={(props: any) => {
                const { cx, cy } = props;
                return <text x={cx} y={cy} textAnchor="middle" fontSize={14} fill="#16a34a">▲</text>;
              }} />
              {/* SELL dots from full dataset */}
              <Scatter data={sellDots} dataKey="price" fill="#dc2626" name="SELL" shape={(props: any) => {
                const { cx, cy } = props;
                return <text x={cx} y={cy} textAnchor="middle" fontSize={14} fill="#dc2626">▼</text>;
              }} />
            </ComposedChart>
          </ResponsiveContainer>
          <View style={chartStyles.legend}>
            <Text style={[chartStyles.legendItem, { color: "#16a34a" }]}>▲ BUY signal</Text>
            <Text style={[chartStyles.legendItem, { color: "#dc2626" }]}>▼ SELL signal</Text>
          </View>
        </View>
      </View>
    );
  };
  } catch (e) {
    // recharts not installed — charts hidden until `npm install recharts` is run
    ChartBlock = null;
  }
}

export default function ResultScreen() {
  const data    = getSimulationResult();
  const [filter, setFilter] = useState<TxFilter>("ALL");
  const [saving, setSaving] = useState(false);

  if (!data) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyIcon}>📊</Text>
        <Text style={styles.emptyTitle}>No Simulation Result</Text>
        <Text style={styles.emptyText}>Go to the Simulation tab and run a simulation first.</Text>
      </View>
    );
  }

  const isProfit   = data.profit_loss >= 0;
  const filteredTx = filter === "ALL"
    ? data.transactions
    : data.transactions.filter((t: any) => t.type === filter);

  // Build chart data from transactions
  const chartData = (data.transactions || []).map((t: any) => ({
    date:            t.date,
    price:           t.price,
    portfolio_value: t.portfolio_value,
    buy_hold_value:  t.buy_hold_value,
    type:            t.type,
  }));

  const saveResult = async () => {
    try {
      setSaving(true);
      const res  = await fetch(`${API_URL}/api/save`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      alert(json.message || "Saved successfully");
    } catch { alert("Cannot save. Make sure Flask backend is running."); }
    finally { setSaving(false); }
  };

  const FilterBtn = ({ type, count }: { type: TxFilter; count: number }) => (
    <Pressable style={[styles.filterBtn, filter === type && styles.filterBtnActive]}
      onPress={() => setFilter(type)}>
      <Text style={[styles.filterBtnText, filter === type && styles.filterBtnTextActive]}>
        {type === "ALL" ? `All (${count})` : `${type} (${count})`}
      </Text>
    </Pressable>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.title}>Simulation Result</Text>

      {/* ── Info ── */}
      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <View style={styles.infoItem}><Text style={styles.infoLabel}>Stock</Text>
            <Text style={styles.infoValue}>{data.symbol}</Text></View>
          <View style={styles.infoItem}><Text style={styles.infoLabel}>Strategy</Text>
            <Text style={[styles.infoValue, { fontSize: 14 }]}>{data.strategy}</Text></View>
        </View>
      </View>

      {/* ── Metrics ── */}
      <View style={styles.metricsGrid}>
        {[
          { label: "Initial Capital", value: `$${data.initial_capital.toLocaleString()}`, highlight: false },
          { label: "Final Value",     value: `$${data.final_value.toLocaleString()}`,     highlight: false },
          { label: "Profit / Loss",   value: `${isProfit?"+":""}$${data.profit_loss.toLocaleString()}`, highlight: true },
          { label: "Return",          value: `${isProfit?"+":""}${data.return_percent}%`,  highlight: true },
        ].map(m => (
          <View key={m.label} style={[styles.metricCard, m.highlight && (isProfit ? styles.metricProfit : styles.metricLoss)]}>
            <Text style={styles.metricLabel}>{m.label}</Text>
            <Text style={[styles.metricValue, m.highlight && { color: isProfit ? "#16a34a" : "#dc2626" }]}>{m.value}</Text>
          </View>
        ))}
      </View>

      {/* ── Summary bar ── */}
      <View style={styles.summaryBar}>
        {[
          { label: "Days",  val: data.total_days ?? data.transactions.length, color: "#111827" },
          { label: "BUY",   val: data.buy_count  ?? 0, color: "#16a34a" },
          { label: "SELL",  val: data.sell_count ?? 0, color: "#dc2626" },
          { label: "HOLD",  val: data.hold_count ?? 0, color: "#6b7280" },
        ].map((item, i) => (
          <View key={item.label} style={{ flexDirection: "row", alignItems: "center" }}>
            {i > 0 && <View style={styles.summaryDivider} />}
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryCount, { color: item.color }]}>{item.val}</Text>
              <Text style={styles.summaryLabel}>{item.label}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* ── Charts (web only) ── */}
      {ChartBlock && <ChartBlock data={chartData} initial_capital={data.initial_capital} />}

      {/* ── Save ── */}
      <Pressable style={[styles.saveBtn, saving && styles.saveBtnLoading]} onPress={saveResult} disabled={saving}>
        <Text style={styles.saveBtnText}>{saving ? "Saving…" : "💾  Save Result"}</Text>
      </Pressable>

      {/* ── Transactions ── */}
      <View style={styles.txSection}>
        <Text style={styles.txTitle}>Transaction History</Text>
        <View style={styles.filterRow}>
          <FilterBtn type="ALL"  count={data.transactions.length} />
          <FilterBtn type="BUY"  count={data.buy_count  ?? 0} />
          <FilterBtn type="SELL" count={data.sell_count ?? 0} />
          <FilterBtn type="HOLD" count={data.hold_count ?? 0} />
        </View>

        <View style={styles.txHeader}>
          {["DATE","ACTION","PRICE","QTY","HELD","CAPITAL"].map((h, i) => (
            <Text key={h} style={[styles.hCell, i >= 2 && { textAlign: "right" },
              { flex: [1.8,1,1.2,1,1,1.6][i] }]}>{h}</Text>
          ))}
        </View>

        {filteredTx.length === 0 ? (
          <Text style={styles.emptyTx}>No {filter} transactions found.</Text>
        ) : filteredTx.map((item: any, idx: number) => (
          <View key={idx} style={[styles.txRow, { backgroundColor: TYPE_BG[item.type] ?? "#f9fafb" }]}>
            <Text style={[styles.tCell, { flex: 1.8, color: "#374151", fontSize: 12 }]}>{item.date}</Text>
            <View style={[styles.badge, { backgroundColor: TYPE_COLOR[item.type], flex: 1 }]}>
              <Text style={styles.badgeText}>{item.type}</Text>
            </View>
            <Text style={[styles.tCell, { flex: 1.2, textAlign: "right", color: "#111827" }]}>${item.price}</Text>
            <Text style={[styles.tCell, { flex: 1, textAlign: "right",
              color: item.type === "BUY" ? "#16a34a" : item.type === "SELL" ? "#dc2626" : "#9ca3af" }]}>
              {item.type !== "HOLD" ? (item.quantity ?? "-") : "-"}
            </Text>
            <Text style={[styles.tCell, { flex: 1, textAlign: "right", color: "#6b7280" }]}>
              {item.shares_held ?? "-"}
            </Text>
            <Text style={[styles.tCell, { flex: 1.6, textAlign: "right", fontWeight: "600",
              color: (item.portfolio_value ?? 0) >= data.initial_capital ? "#16a34a" : "#dc2626" }]}>
              {item.portfolio_value != null ? `$${item.portfolio_value.toLocaleString()}` : "-"}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const chartStyles = StyleSheet.create({
  chartTitle: { fontSize: 15, fontWeight: "700", color: "#111827", marginBottom: 8, marginTop: 4 },
  chartBox:   { backgroundColor: "white", borderRadius: 14, padding: 12, marginBottom: 16 },
  legend:     { flexDirection: "row", justifyContent: "center", gap: 20, marginTop: 8 },
  legendItem: { fontSize: 13, fontWeight: "600" },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f4f6f8", padding: 20 },
  title:     { fontSize: 26, fontWeight: "bold", marginTop: 40, marginBottom: 16, color: "#111827" },
  empty:     { flex: 1, justifyContent: "center", alignItems: "center", padding: 40 },
  emptyIcon: { fontSize: 60, marginBottom: 16 },
  emptyTitle:{ fontSize: 22, fontWeight: "bold", color: "#111827", marginBottom: 8 },
  emptyText: { fontSize: 15, color: "#6b7280", textAlign: "center" },

  infoCard:  { backgroundColor: "white", borderRadius: 14, padding: 16, marginBottom: 12 },
  infoRow:   { flexDirection: "row", gap: 16 },
  infoItem:  { flex: 1 },
  infoLabel: { fontSize: 12, color: "#9ca3af", marginBottom: 2 },
  infoValue: { fontSize: 17, fontWeight: "700", color: "#111827" },

  metricsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 12 },
  metricCard:  { flex: 1, minWidth: "45%", backgroundColor: "white", borderRadius: 14, padding: 14 },
  metricProfit:{ borderLeftWidth: 3, borderLeftColor: "#16a34a" },
  metricLoss:  { borderLeftWidth: 3, borderLeftColor: "#dc2626" },
  metricLabel: { fontSize: 11, color: "#9ca3af", marginBottom: 4 },
  metricValue: { fontSize: 18, fontWeight: "700", color: "#111827" },

  summaryBar:     { backgroundColor: "white", borderRadius: 14, padding: 14, flexDirection: "row", justifyContent: "space-around", marginBottom: 16 },
  summaryItem:    { alignItems: "center", paddingHorizontal: 8 },
  summaryCount:   { fontSize: 22, fontWeight: "800" },
  summaryLabel:   { fontSize: 11, color: "#9ca3af", marginTop: 2 },
  summaryDivider: { width: 1, height: 40, backgroundColor: "#f3f4f6" },

  saveBtn:        { backgroundColor: "#16a34a", padding: 14, borderRadius: 12, alignItems: "center", marginBottom: 20 },
  saveBtnLoading: { backgroundColor: "#86efac" },
  saveBtnText:    { color: "white", fontSize: 15, fontWeight: "bold" },

  txSection: { backgroundColor: "white", borderRadius: 14, padding: 16 },
  txTitle:   { fontSize: 18, fontWeight: "700", color: "#111827", marginBottom: 12 },
  filterRow: { flexDirection: "row", gap: 6, marginBottom: 12, flexWrap: "wrap" },
  filterBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: "#f3f4f6", borderWidth: 1, borderColor: "#e5e7eb" },
  filterBtnActive:     { backgroundColor: "#111827", borderColor: "#111827" },
  filterBtnText:       { fontSize: 12, color: "#6b7280", fontWeight: "600" },
  filterBtnTextActive: { color: "white" },

  txHeader: { flexDirection: "row", paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: "#e5e7eb", marginBottom: 4 },
  hCell:    { fontSize: 10, fontWeight: "700", color: "#9ca3af" },
  txRow:    { flexDirection: "row", alignItems: "center", paddingVertical: 7, paddingHorizontal: 4, borderRadius: 8, marginBottom: 2 },
  tCell:    { fontSize: 12 },
  badge:    { borderRadius: 5, paddingVertical: 2, paddingHorizontal: 2, alignItems: "center" },
  badgeText:{ fontSize: 10, fontWeight: "800", color: "white" },
  emptyTx:  { textAlign: "center", color: "#9ca3af", padding: 20 },
});