import { CameraFlowProvider } from '@/contexts/CameraFlowContext';
import { ImageProvider } from '@/contexts/ImageContext';
import { PromptSavingProvider } from '@/contexts/PromptSavingContext';
import { ToolProvider } from '@/contexts/ToolContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CanvasProvider } from '../contexts/CanvasContext';
import { DoodleProvider } from '../contexts/DoodleContext';
import { EditorProvider } from '../contexts/EditorContext';
import { SAMProvider } from '../contexts/SAMContext';
import { SessionProvider } from '../contexts/SessionContext';
export const unstable_settings = {
  anchor: '(tabs)',
};

function AppContent() {
  const colorScheme = useColorScheme();

  return (
    <SessionProvider>
      <SAMProvider>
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
              <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
            </Stack>
            <StatusBar style="light" backgroundColor="#000000" />
          </ThemeProvider>
        </ToolProvider>
      </SAMProvider>
    </SessionProvider>
  );
}

export default function RootLayout() {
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