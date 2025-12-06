import React from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';

interface Layer {
  id: string;
  uri: string;
  maskUri?: string;
  name: string;
  visible: boolean;
  opacity: number;
}

interface LayersCompositionProps {
  layers: Layer[];
  originalImageUri: string | null;
  width: number;
  height: number;
  layer0Visible?: boolean; // Layer 0 visibility state
}

export default function LayersComposition({
  layers,
  originalImageUri,
  width,
  height,
  layer0Visible = true,
}: LayersCompositionProps) {
  // Create Layer 0 from original image with visibility state
  const layer0: Layer | null = originalImageUri ? {
    id: 'layer-0',
    uri: originalImageUri,
    name: 'Layer 0',
    visible: layer0Visible,
    opacity: 100,
  } : null;

  // Combine Layer 0 with other layers
  const allLayers = layer0 ? [layer0, ...layers] : layers;

  // Filter to only visible layers
  const visibleLayers = allLayers.filter(layer => layer.visible);

  // If no visible layers, show checkerboard only
  if (visibleLayers.length === 0) {
    return (
      <View style={[styles.container, { width, height }]}>
        <View style={styles.checkerboardBackground}>
          {Array.from({ length: 8 }).map((_, row) => (
            <View key={row} style={styles.checkerboardRow}>
              {Array.from({ length: 8 }).map((_, col) => (
                <View
                  key={col}
                  style={[
                    styles.checkerboardSquare,
                    (row + col) % 2 === 0 ? styles.checkerboardSquareLight : styles.checkerboardSquareDark
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { width, height }]}>
      {/* Checkerboard background */}
      <View style={styles.checkerboardBackground}>
        {Array.from({ length: 8 }).map((_, row) => (
          <View key={row} style={styles.checkerboardRow}>
            {Array.from({ length: 8 }).map((_, col) => (
              <View
                key={col}
                style={[
                  styles.checkerboardSquare,
                  (row + col) % 2 === 0 ? styles.checkerboardSquareLight : styles.checkerboardSquareDark
                ]}
              />
            ))}
          </View>
        ))}
      </View>

      {/* Render visible layers in order */}
      {visibleLayers.map((layer, index) => (
        <Image
          key={layer.id}
          source={{ uri: layer.uri }}
          style={[
            styles.layerImage,
            {
              width,
              height,
              opacity: layer.opacity / 100,
              zIndex: index,
            }
          ]}
          resizeMode="contain"
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
  },
  checkerboardBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'column',
  },
  checkerboardRow: {
    flexDirection: 'row',
    flex: 1,
  },
  checkerboardSquare: {
    flex: 1,
  },
  checkerboardSquareLight: {
    backgroundColor: '#e0e0e0',
  },
  checkerboardSquareDark: {
    backgroundColor: '#c0c0c0',
  },
  layerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});

