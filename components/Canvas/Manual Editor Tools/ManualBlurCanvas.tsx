import { BlurView } from 'expo-blur';
import React, { useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { G, Mask, Path, Rect } from 'react-native-svg';

interface ManualBlurCanvasProps {
  width: number;
  height: number;
  baseImageUri?: string | null;
  isBlurEnabled: boolean;
  blurSize?: number;
}

export default function ManualBlurCanvas({
  width,
  height,
  baseImageUri,
  isBlurEnabled,
  blurSize = 5,
}: ManualBlurCanvasProps) {
  const [paths, setPaths] = useState<string[]>([]);
  const [currentPath, setCurrentPath] = useState<string>('');

  const isDrawingRef = useRef<boolean>(false);
  const pathRef = useRef<string>('');
  const lastValidPointRef = useRef<{ x: number; y: number } | null>(null);

  // Helper function to check if point is within canvas bounds using coordinate geometry
  // Check if (x, y) coordinates are strictly within the rectangle bounds [0, width] × [0, height]
  const isPointInBounds = (x: number, y: number): boolean => {
    // Validate that coordinates are numbers
    if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) {
      console.log('⚠️ Blur: Invalid coordinates:', { x, y });
      return false;
    }

    // Use strict inequality to ensure point is within rectangle bounds
    // x must be in range [0, width], y must be in range [0, height]
    const withinBounds = x >= 0 && x <= width && y >= 0 && y <= height;

    if (!withinBounds) {
      console.log('⚠️ Blur: Coordinates outside canvas:', { x, y, width, height });
    }

    return withinBounds;
  };

  const handleTouchStart = (event: any) => {
    if (!isBlurEnabled) return;

    const touch = event.nativeEvent.touches[0];
    if (!touch) {
      console.log('⚠️ Blur: No touch data available');
      return;
    }

    const { locationX, locationY } = touch;

    // Validate coordinates exist and are within canvas bounds using coordinate geometry
    if (locationX === undefined || locationY === undefined) {
      console.log('⚠️ Blur: Touch coordinates undefined');
      return;
    }

    // Check if starting point (x, y) is within the canvas rectangle [0, width] × [0, height]
    if (!isPointInBounds(locationX, locationY)) {
      console.log('⚠️ Blur: Touch start outside canvas bounds - blocking blur');
      return;
    }

    console.log('🌫️ Blur touch started at valid coordinates:', { x: locationX, y: locationY });
    console.log('🌫️ Canvas bounds:', { width, height });

    isDrawingRef.current = true;
    lastValidPointRef.current = { x: locationX, y: locationY };

    const newPath = `M${locationX},${locationY}`;

    pathRef.current = newPath;
    setCurrentPath(newPath);
  };

  const handleTouchMove = (event: any) => {
    if (!isBlurEnabled || !isDrawingRef.current) return;

    const touch = event.nativeEvent.touches[0];
    if (!touch) {
      console.log('⚠️ Blur: No touch data, ending path');
      handleTouchEnd();
      return;
    }

    const { locationX, locationY } = touch;

    // Validate coordinates exist
    if (locationX === undefined || locationY === undefined) {
      console.log('⚠️ Blur: Touch coordinates undefined, ending path');
      handleTouchEnd();
      return;
    }

    // Use coordinate geometry to check if current point (x, y) is within canvas rectangle
    // If point moved outside [0, width] × [0, height], stop blurring
    if (!isPointInBounds(locationX, locationY)) {
      console.log('⚠️ Blur: Coordinate geometry check - Point outside canvas bounds');
      console.log('   Current point:', { x: locationX, y: locationY });
      console.log('   Canvas bounds: [0, ' + width + '] × [0, ' + height + ']');
      console.log('   Ending blur stroke');
      // Terminate the current stroke - user moved outside the blurrable area
      handleTouchEnd();
      return;
    }

    // Point is valid and within bounds - continue blurring
    lastValidPointRef.current = { x: locationX, y: locationY };

    pathRef.current = `${pathRef.current} L${locationX},${locationY}`;
    setCurrentPath(pathRef.current);
  };

  const handleTouchEnd = () => {
    if (!isBlurEnabled || !isDrawingRef.current) {
      isDrawingRef.current = false;
      pathRef.current = '';
      setCurrentPath('');
      lastValidPointRef.current = null;
      return;
    }

    const finalPath = pathRef.current;
    console.log('🌫️ Blur touch end - path length:', finalPath.length);

    if (finalPath.length > 0) {
      setPaths(prevPaths => [...prevPaths, finalPath]);
    }

    isDrawingRef.current = false;
    pathRef.current = '';
    setCurrentPath('');
    lastValidPointRef.current = null;
  };

  const allPaths = [...paths, currentPath].filter(p => p);
  const hasBlurPaths = allPaths.length > 0;

  return (
    <View
      style={[styles.container, { width, height }]}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {hasBlurPaths && baseImageUri && (
        <>
          {/* Blurred version of the image */}
          <View style={styles.blurContainer}>
            <Image
              source={{ uri: baseImageUri }}
              style={{ width, height }}
              resizeMode="contain"
            />
            <BlurView
              intensity={blurSize * 10}
              style={StyleSheet.absoluteFill}
            />
          </View>

          {/* Mask to show only where user drew */}
          <Svg width={width} height={height} style={styles.maskSvg}>
            <Mask id="blurMask">
              <Rect x="0" y="0" width={width} height={height} fill="black" />
              <G>
                {allPaths.map((path, index) => (
                  <Path
                    key={index}
                    d={path}
                    stroke="white"
                    strokeWidth={blurSize * 4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                ))}
              </G>
            </Mask>
            <Rect
              x="0"
              y="0"
              width={width}
              height={height}
              fill="rgba(0,0,0,0)"
              mask="url(#blurMask)"
            />
          </Svg>
        </>
      )}

      {/* Visual feedback while drawing */}
      {currentPath && (
        <Svg width={width} height={height} style={styles.feedbackSvg}>
          <Path
            d={currentPath}
            stroke="rgba(100, 100, 255, 0.3)"
            strokeWidth={blurSize * 4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
  },
  blurContainer: {
    position: 'absolute',
    overflow: 'hidden',
  },
  maskSvg: {
    position: 'absolute',
  },
  feedbackSvg: {
    position: 'absolute',
    pointerEvents: 'none',
  },
});
