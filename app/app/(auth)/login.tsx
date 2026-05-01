import { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { theme } from "@/lib/theme";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function signIn() {
    // mock
    router.replace("/(app)/papers");
  }

  return (
    <View style={s.container}>
      <Text style={s.title}>LAWI R&D</Text>
      <Text style={s.subtitle}>Sign in to your university account</Text>
      <TextInput
        placeholder="email" autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail} style={s.input}
        placeholderTextColor={theme.colors.textDim}
      />
      <TextInput
        placeholder="password" secureTextEntry value={password}
        onChangeText={setPassword} style={s.input}
        placeholderTextColor={theme.colors.textDim}
      />
      <Pressable onPress={signIn} style={s.btn}>
        <Text style={s.btnText}>Sign in</Text>
      </Pressable>
      <Pressable onPress={signIn} style={[s.btn, s.btnGhost]}>
        <Text style={s.btnGhostText}>Continue with Google</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: "center", gap: 12, backgroundColor: "#fff" },
  title: { fontSize: 28, fontWeight: "700" },
  subtitle: { fontSize: 14, color: "#666", marginBottom: 16 },
  input: { borderWidth: 1, borderColor: "#ddd", padding: 12, borderRadius: 8 },
  btn: { backgroundColor: "#0a84ff", padding: 14, borderRadius: 8, alignItems: "center" },
  btnText: { color: "#fff", fontWeight: "600" },
  btnGhost: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#0a84ff" },
  btnGhostText: { color: "#0a84ff", fontWeight: "600" },
});
