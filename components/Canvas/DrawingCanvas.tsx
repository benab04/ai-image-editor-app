import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Mask, Path, Rect } from 'react-native-svg';

interface DrawingCanvasProps {
  baseImageUri: string;
  canvasWidth: number;
  canvasHeight: number;
  drawingColor: string;
  isEraser: boolean;
  enabled: boolean;
  onPathsChange: (paths: PathData[]) => void;
  existingPaths: PathData[];
  onDrawingComplete?: (paths: PathData[]) => void;
  strokeWidth?: number;
  strokeOpacity?: number;
}

export interface PathData {
  path: string;
  color: string;
  strokeWidth: number;
  isEraser: boolean;
  opacity?: number;
  timestamp?: number; // Track when path was created
}

export default function DrawingCanvas({
  baseImageUri,
  canvasWidth,
  canvasHeight,
  drawingColor,
  isEraser,
  enabled,
  onPathsChange,
  existingPaths,
  onDrawingComplete,
  strokeWidth = 5,
  strokeOpacity = 1,
}: DrawingCanvasProps) {
  const [paths, setPaths] = useState<PathData[]>(existingPaths);
  const [currentPath, setCurrentPath] = useState<string>('');

  // Use refs to avoid closure issues
  const isDrawingRef = useRef<boolean>(false);
  const pathRef = useRef<string>('');
  const enabledRef = useRef<boolean>(enabled);

  // Update refs when props change
  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  // Update paths when existingPaths change (for undo/redo)
  useEffect(() => {
    console.log('📝 DrawingCanvas: existingPaths updated:', existingPaths.length);
    setPaths(existingPaths);
  }, [existingPaths]);

  const handleTouchStart = (event: any) => {
    if (!enabledRef.current) {
      console.log('⚠️ Touch start blocked - not enabled');
      return;
    }

    console.log('✏️ Touch started - isEraser:', isEraser, 'strokeWidth:', strokeWidth);
    isDrawingRef.current = true;

    const touch = event.nativeEvent.touches[0];
    const { locationX, locationY } = touch;

    const newPath = `M${locationX},${locationY}`;
    console.log('✏️ Initial path:', newPath, 'at', locationX, locationY);

    pathRef.current = newPath;
    setCurrentPath(newPath);
  };

  const handleTouchMove = (event: any) => {
    if (!enabledRef.current || !isDrawingRef.current) {
      return;
    }

    const touch = event.nativeEvent.touches[0];
    const { locationX, locationY } = touch;

    pathRef.current = `${pathRef.current} L${locationX},${locationY}`;
    setCurrentPath(pathRef.current);
  };

  const handleTouchEnd = () => {
    if (!enabledRef.current || !isDrawingRef.current) {
      console.log('✏️ Touch end - not drawing');
      isDrawingRef.current = false;
      pathRef.current = '';
      setCurrentPath('');
      return;
    }

    const finalPath = pathRef.current;
    console.log('✏️ Touch end - path length:', finalPath.length);

    if (!finalPath || finalPath.length < 10) {
      console.log('✏️ Path too short, discarding');
      isDrawingRef.current = false;
      pathRef.current = '';
      setCurrentPath('');
      return;
    }

    console.log('✅ Drawing complete! Path:', finalPath.substring(0, 50) + '...');

    const newPath: PathData = {
      path: finalPath,
      color: drawingColor,
      strokeWidth: isEraser ? (strokeWidth * 2) : strokeWidth,
      isEraser: isEraser,
      opacity: strokeOpacity,
      timestamp: Date.now(), // Add timestamp to track order
    };

    const updatedPaths = [...paths, newPath];
    console.log('📝 Total paths now:', updatedPaths.length, 'Eraser paths:', updatedPaths.filter(p => p.isEraser).length);

    setPaths(updatedPaths);
    onPathsChange(updatedPaths);

    // Reset
    isDrawingRef.current = false;
    pathRef.current = '';
    setCurrentPath('');

    if (onDrawingComplete) {
      console.log('📤 Calling onDrawingComplete with', updatedPaths.length, 'paths');
      onDrawingComplete(updatedPaths);
    }
  };

  const currentStrokeWidth = isEraser ? (strokeWidth * 2) : strokeWidth;

  // Separate paths into those before last eraser and those after
  const lastEraserIndex = paths.reduce((lastIndex, path, index) =>
    path.isEraser ? index : lastIndex, -1);

  const pathsBeforeEraser = lastEraserIndex >= 0
    ? paths.slice(0, lastEraserIndex + 1)
    : paths;

  const pathsAfterEraser = lastEraserIndex >= 0
    ? paths.slice(lastEraserIndex + 1)
    : [];

  const drawingPathsBeforeEraser = pathsBeforeEraser.filter(p => !p.isEraser);
  const eraserPaths = pathsBeforeEraser.filter(p => p.isEraser);
  const drawingPathsAfterEraser = pathsAfterEraser.filter(p => !p.isEraser);

  return (
    <View
      style={[styles.container, { width: canvasWidth, height: canvasHeight }]}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <Svg width={canvasWidth} height={canvasHeight} style={styles.svg}>
        {/* Define mask for eraser */}
        {eraserPaths.length > 0 && (
          <Mask id="eraserMask">
            <Rect x="0" y="0" width={canvasWidth} height={canvasHeight} fill="white" />
            {eraserPaths.map((pathData, index) => (
              <Path
                key={`eraser-${index}`}
                d={pathData.path}
                stroke="black"
                strokeWidth={pathData.strokeWidth}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </Mask>
        )}

        {/* Drawing paths BEFORE eraser - apply mask to these */}
        {eraserPaths.length > 0 && drawingPathsBeforeEraser.length > 0 && (
          <G mask="url(#eraserMask)">
            {drawingPathsBeforeEraser.map((pathData, index) => (
              <Path
                key={`path-before-${index}`}
                d={pathData.path}
                stroke={pathData.color}
                strokeWidth={pathData.strokeWidth}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={pathData.opacity || 1}
              />
            ))}
          </G>
        )}

        {/* If no eraser, render all drawing paths normally */}
        {eraserPaths.length === 0 && (
          <>
            {drawingPathsBeforeEraser.map((pathData, index) => (
              <Path
                key={`path-${index}`}
                d={pathData.path}
                stroke={pathData.color}
                strokeWidth={pathData.strokeWidth}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={pathData.opacity || 1}
              />
            ))}
          </>
        )}

        {/* Drawing paths AFTER eraser - NO mask applied, they appear on top */}
        {drawingPathsAfterEraser.map((pathData, index) => (
          <Path
            key={`path-after-${index}`}
            d={pathData.path}
            stroke={pathData.color}
            strokeWidth={pathData.strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={pathData.opacity || 1}
          />
        ))}

        {/* Render current path being drawn (if not eraser) */}
        {currentPath && isDrawingRef.current && currentPath.length > 5 && !isEraser && (
          <Path
            d={currentPath}
            stroke={drawingColor}
            strokeWidth={currentStrokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={1}
          />
        )}

        {/* Show current eraser path in real-time (semi-transparent red) */}
        {currentPath && isDrawingRef.current && currentPath.length > 5 && isEraser && (
          <Path
            d={currentPath}
            stroke="rgba(255,0,0,0.3)"
            strokeWidth={currentStrokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </Svg>
    </View>
  );
} const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 10,
  },
  svg: {
    backgroundColor: 'transparent',
  },
});