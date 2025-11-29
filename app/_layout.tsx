import { CameraFlowProvider } from '@/contexts/CameraFlowContext';
import { DragDropProvider } from '@/contexts/DragDropContext';
import { FetchOriginalCoordinatesProvider } from '@/contexts/FetchOriginalCoordinatesContext';
import { ImageProvider } from '@/contexts/ImageContext';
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
import { SessionProvider } from '../contexts/SessionContext';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.container}>
        <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
          <View style={styles.background}>
            <CanvasProvider>
              <EditorProvider>
                <CameraFlowProvider>
                  <DoodleProvider>
                    <SessionProvider>
                    <ImageProvider>
                      <FetchOriginalCoordinatesProvider>
                        <DragDropProvider>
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
                        </DragDropProvider>
                      </FetchOriginalCoordinatesProvider>
                    </ImageProvider>
                    </SessionProvider>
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
