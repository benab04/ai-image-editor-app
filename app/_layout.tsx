import { CameraFlowProvider } from '@/contexts/CameraFlowContext';
import { ImageProvider } from '@/contexts/ImageContext';
import { PromptSavingProvider } from '@/contexts/PromptSavingContext';
import { ToolProvider } from '@/contexts/ToolContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ClerkProvider } from '@clerk/clerk-expo';
import { tokenCache } from '@clerk/clerk-expo/token-cache';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CanvasProvider } from '../contexts/CanvasContext';
import { DoodleProvider } from '../contexts/DoodleContext';
import { EditorProvider } from '../contexts/EditorContext';
import { SessionProvider } from '../contexts/SessionContext';

// Configure Reanimated logger to suppress warnings
configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false, // Disable strict mode to hide "Reading from value during render" warnings
});
export const unstable_settings = {
  anchor: '(tabs)',
};

function AppContent() {
  const colorScheme = useColorScheme();

  return (
    <SessionProvider>
      <ToolProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <Stack
            screenOptions={{
              animation: 'slide_from_right',
              animationDuration: 200,
              contentStyle: { backgroundColor: '#000000' },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="canvas-editor" options={{ headerShown: false }} />
            <Stack.Screen name="manual-editor" options={{ headerShown: false }} />
            <Stack.Screen name="catalogue" options={{ headerShown: false }} />
            <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
          </Stack>
          <StatusBar style="light" backgroundColor="#000000" />
        </ThemeProvider>
      </ToolProvider>
    </SessionProvider>
  );
}

export default function RootLayout() {
  const publishableKey =
    (process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY as string | undefined) ||
    (process.env.CLERK_PUBLISHABLE_KEY as string | undefined) ||
    (Constants.expoConfig?.extra as any)?.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    (Constants.expoConfig?.extra as any)?.CLERK_PUBLISHABLE_KEY ||
    (Constants.manifest as any)?.extra?.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ||
    (Constants.manifest as any)?.extra?.CLERK_PUBLISHABLE_KEY ||
    '';

  if (!publishableKey) {
    console.warn(
      'Clerk publishable key not found in environment. Set EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in .env, app.json extra, or EAS secrets.'
    );
    console.warn('Checked:', {
      'process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY': !!process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY,
      'process.env.CLERK_PUBLISHABLE_KEY': !!process.env.CLERK_PUBLISHABLE_KEY,
    });

    // Fall back to rendering the app without ClerkProvider so the dev server
    // doesn't crash. Authentication features will be unavailable until a key
    // is provided.
    return (
      <SafeAreaProvider>
        <GestureHandlerRootView style={styles.container}>
          <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
            <View style={styles.background}>
              <CanvasProvider>
                <EditorProvider>
                  <CameraFlowProvider>
                    <DoodleProvider>
                      <ImageProvider>
                        <PromptSavingProvider>
                          <AppContent />
                        </PromptSavingProvider>
                      </ImageProvider>
                    </DoodleProvider>
                  </CameraFlowProvider>
                </EditorProvider>
              </CanvasProvider>
            </View>
          </SafeAreaView>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <SafeAreaProvider>
        <GestureHandlerRootView style={styles.container}>
          <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
            <View style={styles.background}>
              <CanvasProvider>
                <EditorProvider>
                  <CameraFlowProvider>
                    <DoodleProvider>
                      <ImageProvider>
                        <PromptSavingProvider>
                          <AppContent />
                        </PromptSavingProvider>
                      </ImageProvider>
                    </DoodleProvider>
                  </CameraFlowProvider>
                </EditorProvider>
              </CanvasProvider>
            </View>
          </SafeAreaView>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </ClerkProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  background: {
    flex: 1,
    backgroundColor: '#000000',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
});