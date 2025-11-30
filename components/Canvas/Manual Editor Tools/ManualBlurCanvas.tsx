import React, { useRef, useState } from 'react';
import { StyleSheet, View, Image } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Path, Mask, Rect, G } from 'react-native-svg';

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

  const handleTouchStart = (event: any) => {
    if (!isBlurEnabled) return;

    console.log('🌫️ Blur touch started - size:', blurSize);
    isDrawingRef.current = true;

    const touch = event.nativeEvent.touches[0];
    const { locationX, locationY } = touch;
    
    const newPath = `M${locationX},${locationY}`;
    
    pathRef.current = newPath;
    setCurrentPath(newPath);
  };

  const handleTouchMove = (event: any) => {
    if (!isBlurEnabled || !isDrawingRef.current) return;

    const touch = event.nativeEvent.touches[0];
    const { locationX, locationY } = touch;
    
    pathRef.current = `${pathRef.current} L${locationX},${locationY}`;
    setCurrentPath(pathRef.current);
  };

  const handleTouchEnd = () => {
    if (!isBlurEnabled || !isDrawingRef.current) {
      isDrawingRef.current = false;
      pathRef.current = '';
      setCurrentPath('');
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
