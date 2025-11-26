import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, Mask, Rect, G } from 'react-native-svg';
import { PathData } from './DrawingCanvas';

interface DoodleOnlyCanvasProps {
  canvasWidth: number;
  canvasHeight: number;
  paths: PathData[];
}

/**
 * Component that renders ONLY the doodle paths on a white background
 * Used for capturing the doodle-only image to send to API
 */
export default function DoodleOnlyCanvas({
  canvasWidth,
  canvasHeight,
  paths,
}: DoodleOnlyCanvasProps) {
  return (
    <View style={[styles.container, { width: canvasWidth, height: canvasHeight }]}>
      <Svg width={canvasWidth} height={canvasHeight} style={styles.svg}>
        {/* White background */}
        <Rect x="0" y="0" width={canvasWidth} height={canvasHeight} fill="white" />

        {/* Define mask for eraser */}
        <Mask id="doodleEraserMask">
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
        </Mask>

        {/* Drawing paths with mask applied */}
        <G mask="url(#doodleEraserMask)">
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
            />
          ))}
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
  },
  svg: {
    backgroundColor: 'white',
  },
});