import {
  View, Text, TextInput, StyleSheet, Pressable,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from "react-native";
import { useState } from "react";
import { router } from "expo-router";
import { setCurrentUser } from "@/store";

const API_URL = "http://127.0.0.1:5000";

export default function LoginScreen() {
  const [mode,     setMode]     = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");

  const handleSubmit = async () => {
    setError("");

    if (!username.trim() || !password) {
      setError("Please fill in all fields.");
      return;
    }
    if (mode === "register") {
      if (username.trim().length < 3) {
        setError("Username must be at least 3 characters.");
        return;
      }
      if (password.length < 4) {
        setError("Password must be at least 4 characters.");
        return;
      }
      if (password !== confirm) {
        setError("Passwords do not match.");
        return;
      }
    }

    try {
      setLoading(true);
      const endpoint = mode === "login" ? "/api/login" : "/api/register";
      const res      = await fetch(`${API_URL}${endpoint}`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ username: username.trim(), password }),
      });
      const json = await res.json();

      if (json.error) {
        setError(json.error);
        return;
      }
      setCurrentUser(json.user);
      router.replace("/(tabs)");
    } catch {
      setError("Cannot connect to the backend. Make sure Python app.py is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">

        {/* Logo area */}
        <View style={styles.logoArea}>
          <Text style={styles.logoEmoji}>📈</Text>
          <Text style={styles.logoTitle}>Stock Simulator</Text>
          <Text style={styles.logoSub}>Trading Strategy Platform</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          {/* Tab switcher */}
          <View style={styles.tabRow}>
            <Pressable
              style={[styles.tab, mode === "login" && styles.tabActive]}
              onPress={() => { setMode("login"); setError(""); }}>
              <Text style={[styles.tabText, mode === "login" && styles.tabTextActive]}>
                Sign In
              </Text>
            </Pressable>
            <Pressable
              style={[styles.tab, mode === "register" && styles.tabActive]}
              onPress={() => { setMode("register"); setError(""); }}>
              <Text style={[styles.tabText, mode === "register" && styles.tabTextActive]}>
                Register
              </Text>
            </Pressable>
          </View>

          <Text style={styles.cardTitle}>
            {mode === "login" ? "Welcome back 👋" : "Create account 🚀"}
          </Text>
          <Text style={styles.cardSub}>
            {mode === "login"
              ? "Sign in to access your simulations"
              : "Register to save and track your simulations"}
          </Text>

          {/* Fields */}
          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            placeholder="Enter your username"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Enter your password"
            secureTextEntry
          />

          {mode === "register" && (
            <>
              <Text style={styles.label}>Confirm Password</Text>
              <TextInput
                style={styles.input}
                value={confirm}
                onChangeText={setConfirm}
                placeholder="Repeat your password"
                secureTextEntry
              />
            </>
          )}

          {/* Error */}
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️  {error}</Text>
            </View>
          ) : null}

          {/* Submit */}
          <Pressable
            style={[styles.button, loading && styles.buttonLoading]}
            onPress={handleSubmit}
            disabled={loading}>
            {loading ? (
              <View style={styles.btnRow}>
                <ActivityIndicator color="white" size="small" />
                <Text style={styles.buttonText}>  Please wait…</Text>
              </View>
            ) : (
              <Text style={styles.buttonText}>
                {mode === "login" ? "Sign In" : "Create Account"}
              </Text>
            )}
          </Pressable>

          {/* Switch mode */}
          <Pressable
            style={styles.switchRow}
            onPress={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
            <Text style={styles.switchText}>
              {mode === "login"
                ? "Don't have an account? "
                : "Already have an account? "}
              <Text style={styles.switchLink}>
                {mode === "login" ? "Register" : "Sign In"}
              </Text>
            </Text>
          </Pressable>
        </View>

        {/* Info note */}
        <View style={styles.noteBox}>
          <Text style={styles.noteText}>
            🔒 Your data is stored locally on the device. No internet account needed.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  content:   { flexGrow: 1, padding: 24, justifyContent: "center", paddingTop: 60 },

  logoArea:  { alignItems: "center", marginBottom: 32 },
  logoEmoji: { fontSize: 56, marginBottom: 10 },
  logoTitle: { fontSize: 30, fontWeight: "800", color: "white", letterSpacing: 0.5 },
  logoSub:   { fontSize: 14, color: "#94a3b8", marginTop: 4 },

  card:      { backgroundColor: "white", borderRadius: 24, padding: 24, marginBottom: 16 },

  tabRow:        { flexDirection: "row", backgroundColor: "#f1f5f9", borderRadius: 12, padding: 4, marginBottom: 20 },
  tab:           { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 10 },
  tabActive:     { backgroundColor: "white", shadowColor: "#000", shadowOpacity: 0.08, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 2 },
  tabText:       { fontSize: 14, fontWeight: "600", color: "#94a3b8" },
  tabTextActive: { color: "#0f172a" },

  cardTitle: { fontSize: 22, fontWeight: "800", color: "#0f172a", marginBottom: 4 },
  cardSub:   { fontSize: 14, color: "#94a3b8", marginBottom: 24 },

  label: { fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 8 },
  input: {
    backgroundColor: "#f8fafc", borderRadius: 12, padding: 14,
    fontSize: 16, marginBottom: 14, borderWidth: 1, borderColor: "#e2e8f0", color: "#0f172a",
  },

  errorBox:  { backgroundColor: "#fef2f2", borderRadius: 10, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: "#fecaca" },
  errorText: { fontSize: 13, color: "#dc2626", fontWeight: "500" },

  button:        { backgroundColor: "#16a34a", padding: 16, borderRadius: 12, alignItems: "center", marginTop: 4 },
  buttonLoading: { backgroundColor: "#86efac" },
  buttonText:    { color: "white", fontSize: 16, fontWeight: "700" },
  btnRow:        { flexDirection: "row", alignItems: "center" },

  switchRow: { marginTop: 16, alignItems: "center" },
  switchText:{ fontSize: 14, color: "#6b7280" },
  switchLink:{ color: "#16a34a", fontWeight: "700" },

  noteBox:  { backgroundColor: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 14 },
  noteText: { color: "#94a3b8", fontSize: 12, textAlign: "center", lineHeight: 18 },
});
