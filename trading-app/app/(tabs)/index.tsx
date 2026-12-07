import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { Link, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { getCurrentUser, clearCurrentUser } from "@/store";

export default function DashboardScreen() {
  const [user, setUser] = useState(getCurrentUser());

  // Refresh user state whenever screen comes into focus (after login)
  useFocusEffect(
    useCallback(() => {
      const u = getCurrentUser();
      setUser(u);
      // Redirect to login if not authenticated
      if (!u) {
        router.replace("/login");
      }
    }, [])
  );

  const handleLogout = () => {
    clearCurrentUser();
    router.replace("/login");
  };

  if (!user) return null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {user.username} 👋</Text>
          <Text style={styles.subtitle}>What would you like to do today?</Text>
        </View>
        <Pressable style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </Pressable>
      </View>

      {/* About card */}
      <View style={styles.aboutCard}>
        <Text style={styles.aboutTitle}>📊 Stock Trading Strategy Simulator</Text>
        <Text style={styles.aboutText}>
          Test real trading strategies using historical stock data — risk-free. Choose from
          6 indicators: Moving Average, RSI, MACD, Bollinger Bands, EMA, and Stochastic Oscillator.
        </Text>
      </View>

      {/* ── Mode Selection ── */}
      <Text style={styles.sectionTitle}>Choose Simulation Mode</Text>

      {/* Normal Simulation */}
      <Pressable
        style={styles.modeCard}
        onPress={() => router.push("/simulation")}>
        <View style={styles.modeIconBox}>
          <Text style={styles.modeEmoji}>📊</Text>
        </View>
        <View style={styles.modeBody}>
          <Text style={styles.modeTitle}>Normal Simulation</Text>
          <Text style={styles.modeDesc}>
            Run a full backtest over a historical date range. The strategy
            trades automatically and shows you the final profit/loss, return
            percentage, and every transaction in detail.
          </Text>
          <View style={styles.modeTagRow}>
            <View style={styles.modeTag}><Text style={styles.modeTagText}>Auto-trade</Text></View>
            <View style={styles.modeTag}><Text style={styles.modeTagText}>Full period</Text></View>
            <View style={styles.modeTag}><Text style={styles.modeTagText}>Charts</Text></View>
          </View>
        </View>
        <Text style={styles.modeArrow}>›</Text>
      </Pressable>

      {/* Paper Trade Simulation */}
      <Pressable
        style={[styles.modeCard, styles.modeCardPaper]}
        onPress={() => router.push("/paper")}>
        <View style={[styles.modeIconBox, styles.modeIconBoxPaper]}>
          <Text style={styles.modeEmoji}>📋</Text>
        </View>
        <View style={styles.modeBody}>
          <Text style={styles.modeTitle}>Paper Trade Simulation</Text>
          <Text style={styles.modeDesc}>
            Step through history one day at a time. See each day's indicator
            signal, then decide yourself — BUY, SELL, or HOLD — to practice
            real trading decisions without any risk.
          </Text>
          <View style={styles.modeTagRow}>
            <View style={[styles.modeTag, styles.modeTagPaper]}><Text style={[styles.modeTagText, styles.modeTagTextPaper]}>Day-by-day</Text></View>
            <View style={[styles.modeTag, styles.modeTagPaper]}><Text style={[styles.modeTagText, styles.modeTagTextPaper]}>You decide</Text></View>
            <View style={[styles.modeTag, styles.modeTagPaper]}><Text style={[styles.modeTagText, styles.modeTagTextPaper]}>Interactive</Text></View>
          </View>
        </View>
        <Text style={styles.modeArrow}>›</Text>
      </Pressable>

      {/* Quick stats note */}
      <View style={styles.statsRow}>
        {[
          { emoji: "📈", label: "6 Strategies" },
          { emoji: "🏦", label: "50+ Stocks" },
          { emoji: "💾", label: "Save Results" },
        ].map(item => (
          <View key={item.label} style={styles.statItem}>
            <Text style={styles.statEmoji}>{item.emoji}</Text>
            <Text style={styles.statLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f1f5f9" },

  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start",
    paddingHorizontal: 20, paddingTop: 56, paddingBottom: 20,
    backgroundColor: "#0f172a",
  },
  greeting:  { fontSize: 24, fontWeight: "800", color: "white" },
  subtitle:  { fontSize: 13, color: "#94a3b8", marginTop: 3 },
  logoutBtn: { backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, marginTop: 4 },
  logoutText:{ color: "#94a3b8", fontSize: 13, fontWeight: "600" },

  aboutCard: {
    margin: 16, marginTop: 16, backgroundColor: "#1e293b",
    borderRadius: 16, padding: 18,
  },
  aboutTitle:{ fontSize: 15, fontWeight: "700", color: "white", marginBottom: 8 },
  aboutText: { fontSize: 13, color: "#94a3b8", lineHeight: 20 },

  sectionTitle: { fontSize: 13, fontWeight: "700", color: "#64748b", letterSpacing: 0.8, marginLeft: 20, marginBottom: 10, textTransform: "uppercase" },

  modeCard: {
    flexDirection: "row", alignItems: "flex-start",
    backgroundColor: "white", borderRadius: 18, marginHorizontal: 16,
    marginBottom: 12, padding: 16,
    shadowColor: "#000", shadowOpacity: 0.06, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, elevation: 3,
    borderLeftWidth: 4, borderLeftColor: "#16a34a",
  },
  modeCardPaper: { borderLeftColor: "#2563eb" },

  modeIconBox:      { width: 48, height: 48, borderRadius: 14, backgroundColor: "#f0fdf4", alignItems: "center", justifyContent: "center", marginRight: 14 },
  modeIconBoxPaper: { backgroundColor: "#eff6ff" },
  modeEmoji:        { fontSize: 26 },

  modeBody:  { flex: 1 },
  modeTitle: { fontSize: 17, fontWeight: "800", color: "#0f172a", marginBottom: 6 },
  modeDesc:  { fontSize: 13, color: "#64748b", lineHeight: 19, marginBottom: 10 },

  modeTagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  modeTag:    { backgroundColor: "#f0fdf4", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: "#dcfce7" },
  modeTagText:{ fontSize: 11, fontWeight: "700", color: "#16a34a" },
  modeTagPaper:    { backgroundColor: "#eff6ff", borderColor: "#dbeafe" },
  modeTagTextPaper:{ color: "#2563eb" },

  modeArrow: { fontSize: 22, color: "#cbd5e1", marginLeft: 8, marginTop: 2 },

  statsRow:  { flexDirection: "row", justifyContent: "space-around", marginHorizontal: 16, marginTop: 8, backgroundColor: "white", borderRadius: 16, padding: 16, shadowColor: "#000", shadowOpacity: 0.04, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 1 },
  statItem:  { alignItems: "center" },
  statEmoji: { fontSize: 24, marginBottom: 6 },
  statLabel: { fontSize: 12, fontWeight: "700", color: "#374151" },
});