import { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return Alert.alert("Sign-in failed", error.message);
    router.replace("/(app)");
  }

  async function googleSignIn() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: "lawird://auth-callback" },
    });
    if (error) Alert.alert("Google sign-in failed", error.message);
  }

  return (
    <View style={s.container}>
      <Text style={s.title}>LAWI R&D</Text>
      <Text style={s.subtitle}>Sign in to your university account</Text>
      <TextInput
        placeholder="email" autoCapitalize="none" keyboardType="email-address"
        value={email} onChangeText={setEmail} style={s.input}
      />
      <TextInput
        placeholder="password" secureTextEntry value={password}
        onChangeText={setPassword} style={s.input}
      />
      <Pressable onPress={signIn} disabled={busy} style={s.btn}>
        <Text style={s.btnText}>{busy ? "..." : "Sign in"}</Text>
      </Pressable>
      <Pressable onPress={googleSignIn} style={[s.btn, s.btnGhost]}>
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
