import { useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { createApiClient } from '@/features/route-builder/api/client';
import { StopsCatalogProvider } from '@/features/route-builder/api/catalog-provider';
import { RouteDraftProvider } from '@/features/route-builder/state/draft-provider';
import { colors } from '@/features/route-builder/theme';

export default function RootLayout() {
  const [client] = useState(() => createApiClient(process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:4000'));
  return <RouteDraftProvider>
    <StopsCatalogProvider client={client}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.stopsBackground } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="instructions" />
      </Stack>
    </StopsCatalogProvider>
  </RouteDraftProvider>;
}
