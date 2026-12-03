// app/_layout.tsx
import { Stack } from "expo-router";
import { AuthProvider } from "../lib/AuthContext";
import { NotificationPoller } from "../lib/components/NotificationPoller";
import PushHandler from "../lib/components/PushHandler";
import { SessionUnlockModal } from "../lib/components/SessionUnlockModal";

export default function RootLayout() {
  return (
    <AuthProvider>
      <NotificationPoller>
        <PushHandler />
        <Stack screenOptions={{ headerShown: false }} />
        <SessionUnlockModal />
      </NotificationPoller>
    </AuthProvider>
  );
}
