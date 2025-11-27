import React, { useRef, useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, Mask, Rect, G } from 'react-native-svg';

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
        <Mask id="eraserMask">
          {/* White rectangle - shows everything */}
          <Rect x="0" y="0" width={canvasWidth} height={canvasHeight} fill="white" />
          
          {/* Black paths - hides where eraser was used */}
          {paths.filter(p => p.isEraser).map((pathData, index) => (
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

          {/* Current eraser path */}
          {currentPath && isDrawingRef.current && isEraser && currentPath.length > 5 && (
            <Path
              d={currentPath}
              stroke="black"
              strokeWidth={currentStrokeWidth}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </Mask>

        {/* Drawing paths with mask applied */}
        <G mask="url(#eraserMask)">
          {/* Render all drawing paths (non-eraser) */}
          {paths.filter(p => !p.isEraser).map((pathData, index) => (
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
          
          {/* Render current path being drawn (if not eraser) */}
          {currentPath && isDrawingRef.current && currentPath.length > 5 && !isEraser && (
            <Path
              d={currentPath}
              stroke={drawingColor}
              strokeWidth={currentStrokeWidth}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={strokeOpacity * 0.8}
            />
          )}
        </G>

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
}

const styles = StyleSheet.create({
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