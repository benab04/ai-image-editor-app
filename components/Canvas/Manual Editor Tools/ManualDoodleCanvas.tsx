import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDoodle } from '../../../contexts/DoodleContext';
import DrawingCanvas, { PathData } from '../DrawingCanvas';

interface ManualDoodleCanvasProps {
  width: number;
  height: number;
  baseImageUri?: string | null;
  isDrawingEnabled: boolean;
  isEraser: boolean;
  color: string;
  brushSize?: number;
  onStrokeComplete?: () => void;
}

export default function ManualDoodleCanvas({
  width,
  height,
  baseImageUri,
  isDrawingEnabled,
  isEraser,
  color,
  brushSize = 25,
  onStrokeComplete,
}: ManualDoodleCanvasProps) {
  const {
    addDoodle,
    getCurrentPaths,
    currentDoodleIndex,
  } = useDoodle();

  const [currentPaths, setCurrentPaths] = useState<PathData[]>([]);

  // Load existing paths on mount
  useEffect(() => {
    const existing = getCurrentPaths();
    if (existing.length > 0) {
      console.log('📝 ManualDoodleCanvas: Loading existing paths:', existing.length);
      setCurrentPaths(existing);
    }
  }, []);

  // Update paths when doodle history changes (e.g., undo/redo)
  useEffect(() => {
    const paths = getCurrentPaths();
    console.log('📝 ManualDoodleCanvas: Doodle index changed, updating paths:', paths.length);
    setCurrentPaths(paths);
  }, [currentDoodleIndex]);

  const handlePathsChange = (paths: PathData[]) => {
    console.log('📝 ManualDoodleCanvas: Paths changed:', paths.length);
    setCurrentPaths(paths);
  };

  const handleDrawingComplete = (paths: PathData[]) => {
    console.log('✅ ManualDoodleCanvas: Drawing complete:', paths.length);
    if (paths.length > 0) {
      addDoodle(paths);
      // Notify parent that a stroke was completed
      if (onStrokeComplete) {
        onStrokeComplete();
      }
    }
  };

  return (
    <View style={[styles.container, { width, height }]}>
      {baseImageUri ? (
        <DrawingCanvas
          baseImageUri={baseImageUri}
          canvasWidth={width}
          canvasHeight={height}
          drawingColor={color || '#000000'}
          isEraser={isEraser}
          enabled={isDrawingEnabled}
          strokeWidth={brushSize}
          strokeOpacity={1}
          onPathsChange={handlePathsChange}
          existingPaths={currentPaths}
          onDrawingComplete={handleDrawingComplete}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
  },
});