import {
  View, Text, StyleSheet, ScrollView, Pressable, Modal, Alert,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

const API_URL = "http://127.0.0.1:5000";

type Simulation = {
  id:              number;
  symbol:          string;
  strategy:        string;
  initial_capital: number;
  final_value:     number;
  profit_loss:     number;
  return_percent:  number;
  created_at:      string;
  total_days:      number;
  buy_count:       number;
  sell_count:      number;
  hold_count:      number;
  transactions:    any[];
};

type TxFilter = "ALL" | "BUY" | "SELL" | "HOLD";

const TYPE_COLOR: Record<string, string> = { BUY: "#16a34a", SELL: "#dc2626", HOLD: "#6b7280" };
const TYPE_BG:    Record<string, string> = { BUY: "#f0fdf4", SELL: "#fef2f2", HOLD: "#f9fafb" };

export default function HistoryScreen() {
  const [history,    setHistory]    = useState<Simulation[]>([]);
  const [loading,    setLoading]    = useState(false);
  const [viewItem,   setViewItem]   = useState<Simulation | null>(null);
  const [txFilter,   setTxFilter]   = useState<TxFilter>("ALL");

  const loadHistory = async () => {
    try {
      setLoading(true);
      const res  = await fetch(`${API_URL}/api/history`);
      const data = await res.json();
      setHistory(data);
    } catch {
      Alert.alert("Connection Error", "Cannot load history. Make sure Flask backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const deleteItem = async (id: number) => {
    try {
      await fetch(`${API_URL}/api/history/${id}`, { method: "DELETE" });
      loadHistory();
    } catch {
      Alert.alert("Delete Error", "Cannot delete this history item.");
    }
  };

  useFocusEffect(useCallback(() => { loadHistory(); }, []));

  // ── Transaction modal ─────────────────────────────────────────────────────
  const openTransactions = (item: Simulation) => {
    setTxFilter("ALL");
    setViewItem(item);
  };

  const FilterBtn = ({ type, label }: { type: TxFilter; label: string }) => (
    <Pressable
      style={[styles.filterBtn, txFilter === type && styles.filterBtnActive]}
      onPress={() => setTxFilter(type)}>
      <Text style={[styles.filterBtnText, txFilter === type && styles.filterBtnTextActive]}>
        {label}
      </Text>
    </Pressable>
  );

  const filteredTx = viewItem
    ? (txFilter === "ALL"
        ? viewItem.transactions
        : viewItem.transactions.filter(t => t.type === txFilter))
    : [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.title}>Simulation History</Text>

      {loading && <Text style={styles.loadingText}>Loading history…</Text>}

      {!loading && history.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🗂️</Text>
          <Text style={styles.emptyText}>No saved simulations yet.</Text>
          <Text style={styles.emptyHint}>Run a simulation and tap "Save Result".</Text>
        </View>
      )}

      {history.map(item => {
        const isProfit   = item.profit_loss >= 0;
        const buyCount   = item.buy_count  ?? item.transactions?.filter(t => t.type === "BUY").length  ?? 0;
        const sellCount  = item.sell_count ?? item.transactions?.filter(t => t.type === "SELL").length ?? 0;
        const holdCount  = item.hold_count ?? item.transactions?.filter(t => t.type === "HOLD").length ?? 0;
        const totalQty   = item.transactions?.filter(t => t.type === "BUY").reduce((s: number, t: any) => s + (t.quantity ?? 0), 0) ?? 0;

        return (
          <View key={item.id} style={styles.card}>
            {/* Header */}
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{item.symbol}</Text>
              <View style={styles.strategyBadge}>
                <Text style={styles.strategyBadgeText}>{item.strategy}</Text>
              </View>
            </View>

            <Text style={styles.dateText}>{item.created_at}</Text>

            {/* Capital row */}
            <View style={styles.capitalRow}>
              <View style={styles.capitalItem}>
                <Text style={styles.capitalLabel}>Initial</Text>
                <Text style={styles.capitalValue}>${item.initial_capital.toLocaleString()}</Text>
              </View>
              <Text style={styles.capitalArrow}>→</Text>
              <View style={styles.capitalItem}>
                <Text style={styles.capitalLabel}>Final</Text>
                <Text style={styles.capitalValue}>${item.final_value.toLocaleString()}</Text>
              </View>
              <View style={[styles.capitalItem, { alignItems: "flex-end" }]}>
                <Text style={styles.capitalLabel}>Return</Text>
                <Text style={[styles.returnText, { color: isProfit ? "#16a34a" : "#dc2626" }]}>
                  {isProfit ? "+" : ""}{item.return_percent}%
                </Text>
              </View>
            </View>

            {/* P/L */}
            <Text style={[styles.plText, { color: isProfit ? "#16a34a" : "#dc2626" }]}>
              {isProfit ? "+" : ""}${item.profit_loss.toLocaleString()} profit/loss
            </Text>

            {/* Trade summary */}
            <View style={styles.tradeSummary}>
              <View style={styles.tradeChip}>
                <Text style={[styles.tradeChipCount, { color: "#16a34a" }]}>{buyCount}</Text>
                <Text style={styles.tradeChipLabel}>BUY</Text>
              </View>
              <View style={styles.tradeChip}>
                <Text style={[styles.tradeChipCount, { color: "#dc2626" }]}>{sellCount}</Text>
                <Text style={styles.tradeChipLabel}>SELL</Text>
              </View>
              <View style={styles.tradeChip}>
                <Text style={[styles.tradeChipCount, { color: "#6b7280" }]}>{holdCount}</Text>
                <Text style={styles.tradeChipLabel}>HOLD</Text>
              </View>
              <View style={styles.tradeChip}>
                <Text style={[styles.tradeChipCount, { color: "#0ea5e9" }]}>{totalQty.toLocaleString()}</Text>
                <Text style={styles.tradeChipLabel}>Total Qty</Text>
              </View>
            </View>

            {/* Buttons */}
            <View style={styles.btnRow}>
              <Pressable style={styles.viewBtn} onPress={() => openTransactions(item)}>
                <Text style={styles.viewBtnText}>📋  View Transactions</Text>
              </Pressable>
              <Pressable style={styles.deleteBtn} onPress={() => deleteItem(item.id)}>
                <Text style={styles.deleteBtnText}>🗑  Delete</Text>
              </Pressable>
            </View>
          </View>
        );
      })}

      {/* ── View Transactions Modal ── */}
      <Modal
        visible={!!viewItem}
        animationType="slide"
        onRequestClose={() => setViewItem(null)}>
        <View style={styles.modalContainer}>
          {/* Modal header */}
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalHeaderTitle}>
                {viewItem?.symbol} · {viewItem?.strategy}
              </Text>
              <Text style={styles.modalHeaderSub}>{viewItem?.created_at}</Text>
            </View>
            <Pressable style={styles.closeBtn} onPress={() => setViewItem(null)}>
              <Text style={styles.closeBtnText}>✕</Text>
            </Pressable>
          </View>

          {/* Filter row */}
          <View style={styles.filterRow}>
            <FilterBtn type="ALL"  label={`All (${viewItem?.transactions?.length ?? 0})`} />
            <FilterBtn type="BUY"  label={`BUY (${viewItem?.buy_count  ?? 0})`} />
            <FilterBtn type="SELL" label={`SELL (${viewItem?.sell_count ?? 0})`} />
            <FilterBtn type="HOLD" label={`HOLD (${viewItem?.hold_count ?? 0})`} />
          </View>

          {/* Table header */}
          <View style={styles.txHeader}>
            <Text style={[styles.hCell, { flex: 1.8 }]}>DATE</Text>
            <Text style={[styles.hCell, { flex: 1   }]}>ACTION</Text>
            <Text style={[styles.hCell, { flex: 1.2, textAlign: "right" }]}>PRICE</Text>
            <Text style={[styles.hCell, { flex: 0.9, textAlign: "right" }]}>QTY</Text>
            <Text style={[styles.hCell, { flex: 0.9, textAlign: "right" }]}>HELD</Text>
            <Text style={[styles.hCell, { flex: 1.6, textAlign: "right" }]}>CAPITAL</Text>
          </View>

          {/* Table rows */}
          {viewItem?.transactions?.length === 0 ? (
            <View style={styles.noTxBox}>
              <Text style={styles.noTxText}>
                No transaction data for this saved simulation.{"\n"}
                Re-run and save to get full transaction history.
              </Text>
            </View>
          ) : (
            <ScrollView style={{ flex: 1 }}>
              {filteredTx.map((item: any, idx: number) => (
                <View key={idx}
                  style={[styles.txRow, { backgroundColor: TYPE_BG[item.type] ?? "#f9fafb" }]}>
                  <Text style={[styles.tCell, { flex: 1.8, color: "#374151", fontSize: 12 }]}>{item.date}</Text>
                  <View style={[styles.badge, { backgroundColor: TYPE_COLOR[item.type], flex: 1 }]}>
                    <Text style={styles.badgeText}>{item.type}</Text>
                  </View>
                  <Text style={[styles.tCell, { flex: 1.2, textAlign: "right", color: "#111827" }]}>
                    ${item.price}
                  </Text>
                  <Text style={[styles.tCell, { flex: 0.9, textAlign: "right",
                    color: item.type === "BUY" ? "#16a34a" : item.type === "SELL" ? "#dc2626" : "#9ca3af"
                  }]}>
                    {item.type !== "HOLD" ? (item.quantity ?? "-") : "-"}
                  </Text>
                  <Text style={[styles.tCell, { flex: 0.9, textAlign: "right", color: "#6b7280" }]}>
                    {item.shares_held ?? "-"}
                  </Text>
                  <Text style={[styles.tCell, { flex: 1.6, textAlign: "right", fontWeight: "600",
                    color: item.portfolio_value != null
                      ? (item.portfolio_value >= (viewItem?.initial_capital ?? 0) ? "#16a34a" : "#dc2626")
                      : "#9ca3af"
                  }]}>
                    {item.portfolio_value != null ? `$${item.portfolio_value.toLocaleString()}` : "-"}
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, padding: 20, backgroundColor: "#f4f6f8" },
  title:        { fontSize: 26, fontWeight: "bold", marginTop: 40, marginBottom: 20, color: "#111827" },
  loadingText:  { color: "#6b7280", textAlign: "center", marginTop: 40 },

  emptyCard:  { backgroundColor: "white", borderRadius: 16, padding: 40, alignItems: "center" },
  emptyIcon:  { fontSize: 40, marginBottom: 12 },
  emptyText:  { fontSize: 16, fontWeight: "600", color: "#111827", marginBottom: 4 },
  emptyHint:  { fontSize: 13, color: "#9ca3af" },

  card:         { backgroundColor: "white", borderRadius: 16, padding: 18, marginBottom: 16 },
  cardHeader:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  cardTitle:    { fontSize: 20, fontWeight: "800", color: "#111827" },
  strategyBadge:{ backgroundColor: "#f3f4f6", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  strategyBadgeText: { fontSize: 12, fontWeight: "700", color: "#374151" },
  dateText:     { fontSize: 12, color: "#9ca3af", marginBottom: 12 },

  capitalRow:   { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  capitalItem:  { flex: 1 },
  capitalLabel: { fontSize: 11, color: "#9ca3af" },
  capitalValue: { fontSize: 15, fontWeight: "700", color: "#111827" },
  capitalArrow: { fontSize: 16, color: "#d1d5db", marginHorizontal: 8 },
  returnText:   { fontSize: 17, fontWeight: "800" },

  plText: { fontSize: 14, fontWeight: "700", marginBottom: 12 },

  tradeSummary: { flexDirection: "row", gap: 8, marginBottom: 14, flexWrap: "wrap" },
  tradeChip:    { backgroundColor: "#f9fafb", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, alignItems: "center", borderWidth: 1, borderColor: "#f3f4f6" },
  tradeChipCount:{ fontSize: 18, fontWeight: "800" },
  tradeChipLabel:{ fontSize: 10, color: "#9ca3af", marginTop: 2 },

  btnRow:        { flexDirection: "row", gap: 10 },
  viewBtn:       { flex: 1, backgroundColor: "#1e40af", padding: 12, borderRadius: 12, alignItems: "center" },
  viewBtnText:   { color: "white", fontWeight: "700", fontSize: 14 },
  deleteBtn:     { flex: 1, backgroundColor: "#dc2626", padding: 12, borderRadius: 12, alignItems: "center" },
  deleteBtnText: { color: "white", fontWeight: "700", fontSize: 14 },

  // Modal
  modalContainer: { flex: 1, backgroundColor: "#f4f6f8", padding: 16 },
  modalHeader:    { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginTop: 50, marginBottom: 16 },
  modalHeaderTitle:{ fontSize: 20, fontWeight: "800", color: "#111827" },
  modalHeaderSub: { fontSize: 12, color: "#9ca3af", marginTop: 2 },
  closeBtn:       { backgroundColor: "#f3f4f6", borderRadius: 20, width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  closeBtnText:   { fontSize: 16, color: "#374151", fontWeight: "700" },

  filterRow:           { flexDirection: "row", gap: 6, marginBottom: 12, flexWrap: "wrap" },
  filterBtn:           { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: "#f3f4f6", borderWidth: 1, borderColor: "#e5e7eb" },
  filterBtnActive:     { backgroundColor: "#111827", borderColor: "#111827" },
  filterBtnText:       { fontSize: 12, color: "#6b7280", fontWeight: "600" },
  filterBtnTextActive: { color: "white" },

  txHeader: { flexDirection: "row", paddingVertical: 8, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: "#e5e7eb", marginBottom: 4, backgroundColor: "white", borderRadius: 8, paddingLeft: 8 },
  hCell:    { fontSize: 10, fontWeight: "700", color: "#9ca3af" },

  txRow:    { flexDirection: "row", alignItems: "center", paddingVertical: 7, paddingHorizontal: 8, borderRadius: 8, marginBottom: 2 },
  tCell:    { fontSize: 12 },
  badge:    { borderRadius: 5, paddingVertical: 2, paddingHorizontal: 2, alignItems: "center" },
  badgeText:{ fontSize: 10, fontWeight: "800", color: "white" },

  noTxBox:  { flex: 1, justifyContent: "center", alignItems: "center", padding: 40 },
  noTxText: { textAlign: "center", color: "#9ca3af", fontSize: 14, lineHeight: 22 },
});