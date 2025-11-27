import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import DrawingCanvas, { PathData } from '../DrawingCanvas';
import { useDoodle } from '../../../contexts/DoodleContext';

interface ManualDoodleCanvasProps {
  width: number;
  height: number;
  baseImageUri?: string | null;
  isDrawingEnabled: boolean;
  isEraser: boolean;
  color: string;
  brushSize?: number;
  opacity?: number;
}

export default function ManualDoodleCanvas({
  width,
  height,
  baseImageUri,
  isDrawingEnabled,
  isEraser,
  color,
  brushSize = 25,
  opacity = 100,
}: ManualDoodleCanvasProps) {
  const {
    addDoodle,
    getCurrentPaths,
  } = useDoodle();

  const [currentPaths, setCurrentPaths] = useState<PathData[]>([]);

  useEffect(() => {
    const existing = getCurrentPaths();
    if (existing.length > 0) {
      console.log('📝 ManualDoodleCanvas: Loading existing paths:', existing.length);
      setCurrentPaths(existing);
    }
  }, []);

  const handlePathsChange = (paths: PathData[]) => {
    console.log('📝 ManualDoodleCanvas: Paths changed:', paths.length);
    setCurrentPaths(paths);
  };

  const handleDrawingComplete = (paths: PathData[]) => {
    console.log('✅ ManualDoodleCanvas: Drawing complete:', paths.length);
    if (paths.length > 0) {
      addDoodle(paths);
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
          strokeOpacity={opacity / 100}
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