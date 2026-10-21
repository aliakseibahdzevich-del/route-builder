import { useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { API_BASE_URL } from '@/config/api';
import { createApiClient } from '@/features/route-builder/api/client';
import { StopsCatalogProvider } from '@/features/route-builder/api/catalog-provider';
import { RouteDraftProvider, useRouteDraft } from '@/features/route-builder/state/draft-provider';
import { colors } from '@/features/route-builder/theme';

export default function RootLayout() {
  const [client] = useState(() => createApiClient(API_BASE_URL));
  return <RouteDraftProvider client={client}>
    <StopsCatalogProvider client={client}>
      <StatusBar style="dark" />
      <RouteStack />
    </StopsCatalogProvider>
  </RouteDraftProvider>;
}

function RouteStack() {
  const { submission } = useRouteDraft();
  return <Stack screenOptions={{ headerShown: false, animation: 'none', gestureEnabled: submission.status !== 'submitting' && submission.status !== 'success', contentStyle: { backgroundColor: colors.stopsBackground } }}>
    <Stack.Screen name="index" />
    <Stack.Screen name="instructions" />
  </Stack>;
}
