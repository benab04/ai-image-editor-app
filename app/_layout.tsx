import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { CanvasProvider } from '../contexts/CanvasContext';
import { EditorProvider } from '../contexts/EditorContext';
import { CameraFlowProvider } from '@/contexts/CameraFlowContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <CanvasProvider>
        <EditorProvider>
          <CameraFlowProvider>
            <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
              <Stack screenOptions={{ animation: 'slide_from_right', animationDuration: 200 }}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="canvas-editor" options={{ headerShown: false }} />
                <Stack.Screen name="manual-editor" options={{ headerShown: false }} />
                <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
              </Stack>
              <StatusBar style="auto" />
            </ThemeProvider>
          </CameraFlowProvider>
        </EditorProvider>
      </CanvasProvider>
    </GestureHandlerRootView>
  );
}
