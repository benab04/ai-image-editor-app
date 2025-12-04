import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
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
  zoomScale?: number;
  zoomTranslateX?: number;
  zoomTranslateY?: number;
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
  zoomScale = 1,
  zoomTranslateX = 0,
  zoomTranslateY = 0,
}: DrawingCanvasProps) {
  const [paths, setPaths] = useState<PathData[]>(existingPaths);
  const [currentPath, setCurrentPath] = useState<string>('');

  // Use refs to avoid closure issues
  const isDrawingRef = useRef<boolean>(false);
  const pathRef = useRef<string>('');
  const enabledRef = useRef<boolean>(enabled);
  const lastValidPointRef = useRef<{ x: number; y: number } | null>(null);
  const shouldStopAddingPointsRef = useRef<boolean>(false); // Track if we should stop adding points (finger outside)
  const viewRef = useRef<View>(null); // Reference to the View to get its layout position
  const viewLayoutRef = useRef<{ x: number; y: number } | null>(null); // Store View's position on screen
  const firstTouchTimeRef = useRef<number>(0); // Track when first finger touched
  const multiTouchActiveRef = useRef<boolean>(false); // Track if multi-touch is active
  const isMouseDownRef = useRef<boolean>(false); // Track if mouse is pressed (web only)

  // Update refs when props change
  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  // Helper function to convert screen coordinates to canvas coordinates
  const convertToCanvasCoordinates = (screenX: number, screenY: number): { x: number; y: number } | null => {
    // Ensure view layout is measured
    if (!viewLayoutRef.current) {
      if (Platform.OS === 'web') {
        try {
          const element = viewRef.current as any;
          if (element && element.getBoundingClientRect) {
            const rect = element.getBoundingClientRect();
            viewLayoutRef.current = { x: rect.left + window.scrollX, y: rect.top + window.scrollY };
          } else {
            return null;
          }
        } catch (err) {
          console.warn('Could not measure view position:', err);
          return null;
        }
      } else {
        return null;
      }
    }

    // Convert screen coordinates to canvas-relative coordinates
    let canvasX = screenX - viewLayoutRef.current.x;
    let canvasY = screenY - viewLayoutRef.current.y;

    // Apply inverse zoom transform to get actual canvas coordinates
    canvasX = (canvasX - zoomTranslateX) / zoomScale;
    canvasY = (canvasY - zoomTranslateY) / zoomScale;

    return { x: canvasX, y: canvasY };
  };

  // Update paths when existingPaths change (for undo/redo)
  useEffect(() => {
    // console.log('📝 DrawingCanvas: existingPaths updated:', existingPaths.length);
    setPaths(existingPaths);
  }, [existingPaths]);

  // Helper function to check if point is within canvas bounds using coordinate geometry
  // Check if (x, y) coordinates are strictly within the rectangle bounds [0, canvasWidth] × [0, canvasHeight]
  // In manual mode with zoom, coordinates are relative to the View, so we check against View bounds
  const isPointInBounds = (x: number, y: number): boolean => {
    // Validate that coordinates are numbers
    if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) {
      return false;
    }

    // Explicitly check for negative values (especially y for top edge)
    // x must be in range [0, canvasWidth], y must be in range [0, canvasHeight]
    // If y is negative, we're above the canvas (top edge), so don't draw
    if (y < 0 || x < 0) {
      return false;
    }

    // Check if coordinates exceed canvas bounds
    if (x > canvasWidth || y > canvasHeight) {
      return false;
    }

    // All checks passed - point is within bounds
    return true;
  };

  // Helper function to clamp point to canvas bounds
  const clampPoint = (x: number, y: number): { x: number; y: number } => {
    return {
      x: Math.max(0, Math.min(canvasWidth, x)),
      y: Math.max(0, Math.min(canvasHeight, y))
    };
  };

  const handleTouchStart = (event: any) => {
    if (!enabledRef.current) {
      console.log('⚠️ Touch start blocked - not enabled');
      return;
    }

    const touches = event.nativeEvent.touches;
    const touchCount = touches.length;

    // If this is the first touch, record the time
    if (touchCount === 1) {
      firstTouchTimeRef.current = Date.now();
      multiTouchActiveRef.current = false;
    }

    // If second finger lands within 100ms of first finger, treat as pinch/pan gesture
    if (touchCount === 2) {
      const timeSinceFirstTouch = Date.now() - firstTouchTimeRef.current;

      if (timeSinceFirstTouch <= 100) {
        // Second finger came too quickly - this is a pinch/pan gesture, not drawing
        console.log('🤚 Second finger within 100ms - treating as pinch/pan gesture');
        multiTouchActiveRef.current = true;

        // Cancel any ongoing drawing
        if (isDrawingRef.current) {
          isDrawingRef.current = false;
          shouldStopAddingPointsRef.current = true;
          pathRef.current = '';
          setCurrentPath('');
        }
        return;
      } else {
        // Second finger came after drawing started - stop drawing, allow pan/zoom
        console.log('✋ Second finger detected - stopping drawing, allowing pan/zoom');
        multiTouchActiveRef.current = true;

        // Stop drawing but keep the current path
        shouldStopAddingPointsRef.current = true;
        return;
      }
    }

    // More than 2 fingers - definitely not drawing
    if (touchCount > 2) {
      multiTouchActiveRef.current = true;
      shouldStopAddingPointsRef.current = true;
      return;
    }

    // Single finger touch - proceed with drawing
    const touch = touches[0];
    if (!touch) {
      console.log('⚠️ No touch data available');
      return;
    }

    // Measure View position on screen to calculate proper coordinates
    // On web, use viewRef instead of event.target which may not have measure
    const measureView = () => {
      if (viewRef.current && typeof viewRef.current.measure === 'function') {
        viewRef.current.measure((x: number, y: number, width: number, height: number, pageX: number, pageY: number) => {
          viewLayoutRef.current = { x: pageX, y: pageY };
        });
      } else if (Platform.OS === 'web') {
        // On web, fallback: use getBoundingClientRect if measure is not available
        try {
          const element = viewRef.current as any;
          if (element && element.getBoundingClientRect) {
            const rect = element.getBoundingClientRect();
            viewLayoutRef.current = { x: rect.left, y: rect.top };
          }
        } catch (err) {
          console.warn('Could not measure view position on web:', err);
        }
      }
    };
    
    measureView();

    // Use pageX/pageY and convert to canvas-relative coordinates
    const { pageX, pageY, locationX, locationY } = touch;

    // For now, use locationX/locationY but we'll check if they're at edges (clamped)
    let canvasX = locationX;
    let canvasY = locationY;

    // If we have view layout, calculate properly from pageX/pageY
    if (viewLayoutRef.current && pageX !== undefined && pageY !== undefined) {
      canvasX = pageX - viewLayoutRef.current.x;
      canvasY = pageY - viewLayoutRef.current.y;
    }

    // Apply inverse zoom transform to get actual canvas coordinates
    canvasX = (canvasX - zoomTranslateX) / zoomScale;
    canvasY = (canvasY - zoomTranslateY) / zoomScale;

    // Validate coordinates exist
    if (canvasX === undefined || canvasY === undefined) {
      console.log('⚠️ Touch coordinates undefined');
      return;
    }

    // Check if starting point is within the canvas rectangle [0, canvasWidth] × [0, canvasHeight]
    if (!isPointInBounds(canvasX, canvasY)) {
      console.log(`⚠️ Touch start OUTSIDE canvas bounds at (${canvasX.toFixed(1)}, ${canvasY.toFixed(1)}) - blocking draw`);
      return;
    }

    console.log('✏️ Touch started at valid coordinates:', { x: canvasX, y: canvasY });
    console.log('✏️ Canvas bounds:', { width: canvasWidth, height: canvasHeight });

    isDrawingRef.current = true;
    shouldStopAddingPointsRef.current = false;
    lastValidPointRef.current = { x: canvasX, y: canvasY };

    const newPath = `M${canvasX},${canvasY}`;

    pathRef.current = newPath;
    setCurrentPath(newPath);
  };

  const handleTouchMove = (event: any) => {
    if (!enabledRef.current || !isDrawingRef.current) {
      return;
    }

    const touches = event.nativeEvent.touches;
    const touchCount = touches.length;

    // If multi-touch is active or more than 1 finger, stop drawing
    if (multiTouchActiveRef.current || touchCount > 1) {
      shouldStopAddingPointsRef.current = true;
      return;
    }

    const touch = touches[0];
    if (!touch) {
      console.log('⚠️ No touch data, stopping path');
      shouldStopAddingPointsRef.current = true;
      return;
    }

    // Use pageX/pageY and convert to canvas-relative coordinates
    const { pageX, pageY, locationX, locationY } = touch;

    let canvasX = locationX;
    let canvasY = locationY;

    // If we have view layout, calculate properly from pageX/pageY
    if (viewLayoutRef.current && pageX !== undefined && pageY !== undefined) {
      canvasX = pageX - viewLayoutRef.current.x;
      canvasY = pageY - viewLayoutRef.current.y;
    }

    // Apply inverse zoom transform to get actual canvas coordinates
    canvasX = (canvasX - zoomTranslateX) / zoomScale;
    canvasY = (canvasY - zoomTranslateY) / zoomScale;

    // Validate coordinates exist
    if (canvasX === undefined || canvasY === undefined) {
      console.log('⚠️ Touch coordinates undefined, stopping path');
      shouldStopAddingPointsRef.current = true;
      return;
    }

    // DEBUG: Log coordinates and canvas bounds
    console.log(`🖊️ Touch move: (${canvasX.toFixed(1)}, ${canvasY.toFixed(1)}) | Canvas: ${canvasWidth}x${canvasHeight}`);

    // Check if current point is within canvas rectangle
    const isInBounds = isPointInBounds(canvasX, canvasY);

    if (!isInBounds) {
      // Stop adding new points when outside canvas
      if (!shouldStopAddingPointsRef.current) {
        console.log(`🚫 Touch moved OUTSIDE canvas bounds at (${canvasX.toFixed(1)}, ${canvasY.toFixed(1)}), stopping path`);
        shouldStopAddingPointsRef.current = true;
      }
      return;
    }

    // Point is valid and within bounds - continue drawing
    lastValidPointRef.current = { x: canvasX, y: canvasY };

    pathRef.current = `${pathRef.current} L${canvasX},${canvasY}`;
    setCurrentPath(pathRef.current);
  }; const handleTouchEnd = (event?: any) => {
    // Reset multi-touch flags
    const touches = event?.nativeEvent?.touches || [];
    if (touches.length === 0) {
      // All fingers lifted
      multiTouchActiveRef.current = false;
      firstTouchTimeRef.current = 0;
    }

    // Save the path that was drawn, even if we ended outside bounds
    // We only save paths that have valid points inside the canvas
    if (!enabledRef.current) {
      console.log('✏️ Touch end - not enabled');
      isDrawingRef.current = false;
      shouldStopAddingPointsRef.current = false;
      pathRef.current = '';
      setCurrentPath('');
      lastValidPointRef.current = null;
      return;
    }

    // If multi-touch was active, don't save any path
    if (multiTouchActiveRef.current && !pathRef.current) {
      console.log('✏️ Multi-touch ended - no path to save');
      isDrawingRef.current = false;
      shouldStopAddingPointsRef.current = false;
      pathRef.current = '';
      setCurrentPath('');
      lastValidPointRef.current = null;
      return;
    }

    // Check if we have a path to save (even if drawing was stopped due to going outside)
    const finalPath = pathRef.current;
    console.log('✏️ Touch end - path length:', finalPath.length);

    if (!finalPath || finalPath.length < 10) {
      console.log('✏️ Path too short, discarding');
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
            console.log('⚠️ Path contains points outside bounds - filtering out invalid points');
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
          console.log('✏️ Not enough valid points after filtering, discarding');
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
    console.log('✅ Drawing complete! Path:', pathToSave.substring(0, 50) + '...');

    const newPath: PathData = {
      path: pathToSave,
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
    shouldStopAddingPointsRef.current = false;
    pathRef.current = '';
    setCurrentPath('');
    lastValidPointRef.current = null;

    if (onDrawingComplete) {
      console.log('📤 Calling onDrawingComplete with', updatedPaths.length, 'paths');
      onDrawingComplete(updatedPaths);
    }
  };

  // Mouse event handlers for web platform
  const handleMouseDown = (event: any) => {
    if (Platform.OS !== 'web' || !enabledRef.current) {
      return;
    }

    // Only handle left mouse button
    if (event.nativeEvent.button !== 0) {
      return;
    }

    // Prevent default to avoid text selection
    event.preventDefault?.();

    const coords = convertToCanvasCoordinates(
      event.nativeEvent.pageX || event.nativeEvent.clientX,
      event.nativeEvent.pageY || event.nativeEvent.clientY
    );

    if (!coords) {
      return;
    }

    const { x: canvasX, y: canvasY } = coords;

    // Check if starting point is within canvas bounds
    if (!isPointInBounds(canvasX, canvasY)) {
      return;
    }

    console.log('🖱️ Mouse down at:', { x: canvasX, y: canvasY });

    isMouseDownRef.current = true;
    isDrawingRef.current = true;
    shouldStopAddingPointsRef.current = false;
    lastValidPointRef.current = { x: canvasX, y: canvasY };

    const newPath = `M${canvasX},${canvasY}`;
    pathRef.current = newPath;
    setCurrentPath(newPath);
  };

  const handleMouseMove = (event: any) => {
    if (Platform.OS !== 'web' || !enabledRef.current || !isMouseDownRef.current || !isDrawingRef.current) {
      return;
    }

    event.preventDefault?.();

    const coords = convertToCanvasCoordinates(
      event.nativeEvent.pageX || event.nativeEvent.clientX,
      event.nativeEvent.pageY || event.nativeEvent.clientY
    );

    if (!coords) {
      return;
    }

    const { x: canvasX, y: canvasY } = coords;

    // Check if current point is within canvas bounds
    const isInBounds = isPointInBounds(canvasX, canvasY);

    if (!isInBounds) {
      shouldStopAddingPointsRef.current = true;
      return;
    }

    // Point is valid - continue drawing
    lastValidPointRef.current = { x: canvasX, y: canvasY };
    pathRef.current = `${pathRef.current} L${canvasX},${canvasY}`;
    setCurrentPath(pathRef.current);
  };

  const handleMouseUp = (event: any) => {
    if (Platform.OS !== 'web' || !isMouseDownRef.current) {
      return;
    }

    isMouseDownRef.current = false;

    // Save the path (reuse touch end logic)
    handleTouchEnd();
  };

  // Add global mouse event listeners for web to handle mouse move/up outside the view
  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (isMouseDownRef.current && isDrawingRef.current) {
        const coords = convertToCanvasCoordinates(e.pageX, e.pageY);
        if (coords) {
          const { x: canvasX, y: canvasY } = coords;
          const isInBounds = isPointInBounds(canvasX, canvasY);
          
          if (isInBounds) {
            lastValidPointRef.current = { x: canvasX, y: canvasY };
            pathRef.current = `${pathRef.current} L${canvasX},${canvasY}`;
            setCurrentPath(pathRef.current);
          } else {
            shouldStopAddingPointsRef.current = true;
          }
        }
      }
    };

    const handleGlobalMouseUp = () => {
      if (isMouseDownRef.current) {
        isMouseDownRef.current = false;
        handleTouchEnd();
      }
    };

    if (enabled) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [enabled, zoomScale, zoomTranslateX, zoomTranslateY, canvasWidth, canvasHeight]);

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
      ref={viewRef}
      style={[styles.container, { width: canvasWidth, height: canvasHeight }]}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={(e) => handleTouchEnd(e)}
      onTouchCancel={(e) => handleTouchEnd(e)}
      {...(Platform.OS === 'web' && {
        // Web-specific mouse event handlers
        onMouseDown: handleMouseDown,
        onMouseMove: handleMouseMove,
        onMouseUp: handleMouseUp,
        onMouseLeave: handleMouseUp, // Handle mouse leaving the view
      })}
      onLayout={(event) => {
        // Store View position when layout changes
        const { x, y } = event.nativeEvent.layout;
        
        // Use viewRef to measure (works on both web and native)
        if (viewRef.current && typeof viewRef.current.measure === 'function') {
          viewRef.current.measure((fx: number, fy: number, width: number, height: number, pageX: number, pageY: number) => {
            viewLayoutRef.current = { x: pageX, y: pageY };
            console.log('📐 Canvas View layout:', { pageX, pageY, width, height });
          });
        } else if (Platform.OS === 'web') {
          // On web, fallback: use getBoundingClientRect if measure is not available
          try {
            const element = viewRef.current as any;
            if (element && element.getBoundingClientRect) {
              const rect = element.getBoundingClientRect();
              viewLayoutRef.current = { x: rect.left + window.scrollX, y: rect.top + window.scrollY };
              console.log('📐 Canvas View layout (web):', { x: viewLayoutRef.current.x, y: viewLayoutRef.current.y });
            } else {
              // Final fallback: use layout coordinates
              viewLayoutRef.current = { x: x || 0, y: y || 0 };
            }
          } catch (err) {
            console.warn('Could not measure view position on web:', err);
            viewLayoutRef.current = { x: x || 0, y: y || 0 };
          }
        } else {
          // Native fallback: use layout coordinates
          viewLayoutRef.current = { x: x || 0, y: y || 0 };
        }
      }}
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