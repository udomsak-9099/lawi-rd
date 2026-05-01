import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: true }}>
      <Stack.Screen name="(auth)/login" options={{ title: "Sign in" }} />
      <Stack.Screen name="(app)/index" options={{ title: "LAWI R&D" }} />
      <Stack.Screen name="(app)/papers/[id]" options={{ title: "Paper" }} />
      <Stack.Screen name="(app)/projects/[id]/scurve" options={{ title: "S-Curve" }} />
      <Stack.Screen name="(app)/projects/[id]/gantt" options={{ title: "Schedule (Gantt + CPM)" }} />
    </Stack>
  );
}
