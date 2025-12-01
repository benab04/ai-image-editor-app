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
  const shouldStopAddingPointsRef = useRef<boolean>(false); // Track if we should stop adding points (finger outside)

  // Helper function to check if point is within canvas bounds using coordinate geometry
  // Check if (x, y) coordinates are strictly within the rectangle bounds [0, width] × [0, height]
  const isPointInBounds = (x: number, y: number): boolean => {
    // Validate that coordinates are numbers
    if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) {
      return false;
    }

    // Explicitly check for negative values (especially y for top edge)
    // x must be in range [0, width], y must be in range [0, height]
    // If y is negative, we're above the canvas (top edge), so don't draw
    if (y < 0 || x < 0) {
      return false;
    }

    // Check if coordinates exceed canvas bounds
    if (x > width || y > height) {
      return false;
    }

    // All checks passed - point is within bounds
    return true;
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
    shouldStopAddingPointsRef.current = false; // Reset flag on new touch
    lastValidPointRef.current = { x: locationX, y: locationY };

    const newPath = `M${locationX},${locationY}`;

    pathRef.current = newPath;
    setCurrentPath(newPath);
  };

  const handleTouchMove = (event: any) => {
    if (!isBlurEnabled || !isDrawingRef.current || shouldStopAddingPointsRef.current) return;

    const touch = event.nativeEvent.touches[0];
    if (!touch) {
      console.log('⚠️ Blur: No touch data, stopping path');
      shouldStopAddingPointsRef.current = true;
      return;
    }

    const { locationX, locationY } = touch;

    // Validate coordinates exist
    if (locationX === undefined || locationY === undefined) {
      console.log('⚠️ Blur: Touch coordinates undefined, stopping path');
      shouldStopAddingPointsRef.current = true;
      return;
    }

    // Use coordinate geometry to check if current point (x, y) is within canvas rectangle
    // If point moved outside [0, width] × [0, height], stop adding new points
    // locationX/locationY are relative to the View receiving the touch event
    if (!isPointInBounds(locationX, locationY)) {
      // Stop adding new points but keep the path that was drawn inside canvas
      // Don't set isDrawingRef.current = false, so we can still save the path on touch end
      shouldStopAddingPointsRef.current = true;
      return;
    }

    // Point is valid and within bounds - continue blurring
    lastValidPointRef.current = { x: locationX, y: locationY };

    pathRef.current = `${pathRef.current} L${locationX},${locationY}`;
    setCurrentPath(pathRef.current);
  };

  const handleTouchEnd = (event?: any) => {
    // Save the path that was drawn, even if we ended outside bounds
    // We only save paths that have valid points inside the canvas
    if (!isBlurEnabled) {
      isDrawingRef.current = false;
      shouldStopAddingPointsRef.current = false;
      pathRef.current = '';
      setCurrentPath('');
      lastValidPointRef.current = null;
      return;
    }

    // Check if we have a path to save (even if drawing was stopped due to going outside)
    const finalPath = pathRef.current;
    console.log('🌫️ Blur touch end - path length:', finalPath.length);

    if (!finalPath || finalPath.length < 10) {
      isDrawingRef.current = false;
      shouldStopAddingPointsRef.current = false;
      pathRef.current = '';
      setCurrentPath('');
      lastValidPointRef.current = null;
      return;
    }

    // Validate that all points in the path are within bounds
    // Only save paths where all coordinates are valid
    const pathPoints = finalPath.match(/[ML](\d+\.?\d*),(\d+\.?\d*)/g);
    if (pathPoints) {
      let hasInvalidPoints = false;
      for (const point of pathPoints) {
        const coords = point.match(/(\d+\.?\d*),(\d+\.?\d*)/);
        if (coords) {
          const x = parseFloat(coords[1]);
          const y = parseFloat(coords[2]);
          if (!isPointInBounds(x, y)) {
            console.log('⚠️ Blur: Path contains points outside bounds - filtering out invalid points');
            hasInvalidPoints = true;
            break;
          }
        }
      }
      
      // If path has invalid points, filter them out and keep only valid points
      if (hasInvalidPoints) {
        const validPoints: string[] = [];
        for (const point of pathPoints) {
          const coords = point.match(/(\d+\.?\d*),(\d+\.?\d*)/);
          if (coords) {
            const x = parseFloat(coords[1]);
            const y = parseFloat(coords[2]);
            if (isPointInBounds(x, y)) {
              validPoints.push(point);
            }
          }
        }
        
        if (validPoints.length < 2) {
          console.log('🌫️ Blur: Not enough valid points after filtering, discarding');
          isDrawingRef.current = false;
          shouldStopAddingPointsRef.current = false;
          pathRef.current = '';
          setCurrentPath('');
          lastValidPointRef.current = null;
          return;
        }
        
        // Reconstruct path with only valid points
        const filteredPath = validPoints.join(' ');
        pathRef.current = filteredPath;
      }
    }

    const pathToSave = pathRef.current;
    if (pathToSave.length > 0) {
      setPaths(prevPaths => [...prevPaths, pathToSave]);
    }

    isDrawingRef.current = false;
    shouldStopAddingPointsRef.current = false;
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
      onTouchEnd={(e) => handleTouchEnd(e)}
      onTouchCancel={(e) => handleTouchEnd(e)}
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
