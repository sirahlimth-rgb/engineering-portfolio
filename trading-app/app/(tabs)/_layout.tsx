import { Tabs } from "expo-router";
import { View, Text, StyleSheet } from "react-native";

function TabIcon({ emoji, label, focused }: { emoji: string; label: string; focused: boolean }) {
  return (
    <View style={styles.tabIconWrapper}>
      <Text style={[styles.tabEmoji, focused && styles.tabEmojiFocused]}>{emoji}</Text>
      <Text style={[styles.tabLabel, focused && styles.tabLabelFocused]}>{label}</Text>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarStyle: styles.tabBar,
        tabBarShowLabel: false,
        headerShown: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🏠" label="Home" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="simulation"
        options={{
          title: "Simulation",
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="📊" label="Simulate" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="paper"
        options={{
          title: "Paper Trade",
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="📋" label="Paper" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="result"
        options={{
          title: "Result",
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="📈" label="Result" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: ({ focused }) => (
            <TabIcon emoji="🗂️" label="History" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen name="explore" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: "#0f172a",
    borderTopWidth: 0,
    height: 70,
    paddingBottom: 8,
    paddingTop: 6,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: -2 },
    shadowRadius: 8,
    elevation: 10,
  },
  tabIconWrapper: { alignItems: "center", justifyContent: "center" },
  tabEmoji:       { fontSize: 22, opacity: 0.45 },
  tabEmojiFocused:{ opacity: 1 },
  tabLabel:       { fontSize: 10, color: "#64748b", marginTop: 2, fontWeight: "600" },
  tabLabelFocused:{ color: "#22c55e" },
});