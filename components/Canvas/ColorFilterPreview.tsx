// import React, { useRef, forwardRef, useImperativeHandle, useEffect } from 'react';
// import { View, StyleSheet, Image, ViewStyle } from 'react-native';
// import ViewShot from 'react-native-view-shot';
// import { ColorAdjustments } from '../../services/ColorProcessingService';

// interface ColorFilterPreviewProps {
//   imageUri: string;
//   adjustments: ColorAdjustments;
//   width: number;
//   height: number;
//   style?: ViewStyle;
//   onCapture?: (uri: string) => void;
//   captureRequested?: boolean;
// }

// export interface ColorFilterPreviewRef {
//   capture: () => Promise<string | null>;
// }

// /**
//  * ColorFilterPreview - Applies visual color filters for live preview
//  * Uses overlay layers to simulate color adjustments without creating duplicate image
//  */
// const ColorFilterPreview = forwardRef<ColorFilterPreviewRef, ColorFilterPreviewProps>(({
//   imageUri,
//   adjustments,
//   width,
//   height,
//   style,
//   onCapture,
//   captureRequested,
// }, ref) => {
//   const viewShotRef = useRef<ViewShot>(null);

//   useImperativeHandle(ref, () => ({
//     capture: async () => {
//       try {
//         if (viewShotRef.current) {
//           const uri = await (viewShotRef.current as any).capture();
//           return uri || null;
//         }
//         return null;
//       } catch (error) {
//         console.error('Error capturing filtered image:', error);
//         return null;
//       }
//     }
//   }));

//   useEffect(() => {
//     if (captureRequested && onCapture && viewShotRef.current) {
//       captureFilteredImage();
//     }
//   }, [captureRequested]);

//   const captureFilteredImage = async () => {
//     try {
//       if (viewShotRef.current) {
//         const uri = await (viewShotRef.current as any).capture();
//         if (onCapture) {
//           onCapture(uri);
//         }
//       }
//     } catch (error) {
//       console.error('Error capturing filtered image:', error);
//     }
//   };

//   // Calculate overlay styles based on adjustments
//   const calculateOverlays = () => {
//     const overlays: Array<{
//       key: string;
//       style: ViewStyle;
//       blendMode?: 'multiply' | 'screen' | 'overlay' | 'soft-light' | 'hard-light';
//     }> = [];

//     // Exposure/Brightness overlay
//     const brightnessValue = adjustments.brightness + (adjustments.exposure * 0.5);
//     if (brightnessValue !== 0) {
//       const isLight = brightnessValue > 0;
//       const intensity = Math.abs(brightnessValue) / 100;
//       overlays.push({
//         key: 'brightness',
//         style: {
//           ...StyleSheet.absoluteFillObject,
//           backgroundColor: isLight
//             ? `rgba(255, 255, 255, ${intensity * 0.4})`
//             : `rgba(0, 0, 0, ${intensity * 0.4})`,
//         },
//       });
//     }

//     // Contrast overlay (simulated with vignette-like effect)
//     if (adjustments.contrast !== 0) {
//       const intensity = adjustments.contrast / 100;
//       if (intensity > 0) {
//         // Increase contrast - darken edges slightly
//         overlays.push({
//           key: 'contrast',
//           style: {
//             ...StyleSheet.absoluteFillObject,
//             backgroundColor: `rgba(0, 0, 0, ${intensity * 0.08})`,
//           },
//         });
//       } else {
//         // Decrease contrast - lighten overall
//         overlays.push({
//           key: 'contrast',
//           style: {
//             ...StyleSheet.absoluteFillObject,
//             backgroundColor: `rgba(255, 255, 255, ${Math.abs(intensity) * 0.1})`,
//           },
//         });
//       }
//     }

//     // Temperature overlay
//     if (adjustments.temperature !== 0) {
//       const isWarm = adjustments.temperature > 0;
//       const intensity = Math.abs(adjustments.temperature) / 100;
//       overlays.push({
//         key: 'temperature',
//         style: {
//           ...StyleSheet.absoluteFillObject,
//           backgroundColor: isWarm
//             ? `rgba(255, 200, 100, ${intensity * 0.25})`
//             : `rgba(150, 180, 255, ${intensity * 0.25})`,
//         },
//         blendMode: 'overlay',
//       });
//     }

//     // Saturation overlay (for desaturation)
//     if (adjustments.saturation < 0) {
//       const intensity = Math.abs(adjustments.saturation) / 100;
//       // Create grayscale overlay
//       overlays.push({
//         key: 'desaturate',
//         style: {
//           ...StyleSheet.absoluteFillObject,
//           backgroundColor: `rgba(128, 128, 128, ${intensity * 0.3})`,
//         },
//         blendMode: 'overlay',
//       });
//     }

//     // Vibrance boost (selective saturation)
//     if (adjustments.vibrance > 0) {
//       const intensity = adjustments.vibrance / 100;
//       overlays.push({
//         key: 'vibrance',
//         style: {
//           ...StyleSheet.absoluteFillObject,
//           backgroundColor: `rgba(255, 150, 150, ${intensity * 0.15})`,
//         },
//         blendMode: 'soft-light',
//       });
//     }

//     // Highlights overlay
//     if (adjustments.highlights !== 0) {
//       const intensity = adjustments.highlights / 100;
//       overlays.push({
//         key: 'highlights',
//         style: {
//           ...StyleSheet.absoluteFillObject,
//           backgroundColor: `rgba(255, 255, 255, ${intensity * 0.2})`,
//         },
//         blendMode: 'soft-light',
//       });
//     }

//     // Shadows overlay
//     if (adjustments.shadows !== 0) {
//       const intensity = Math.abs(adjustments.shadows) / 100;
//       const isLighten = adjustments.shadows > 0;
//       overlays.push({
//         key: 'shadows',
//         style: {
//           ...StyleSheet.absoluteFillObject,
//           backgroundColor: isLighten
//             ? `rgba(255, 255, 255, ${intensity * 0.15})`
//             : `rgba(0, 0, 0, ${intensity * 0.2})`,
//         },
//         blendMode: 'multiply',
//       });
//     }

//     // Hue shift (simulated with color tint)
//     if (adjustments.hue !== 0) {
//       const hueDegrees = adjustments.hue;
//       // Convert hue degrees to approximate RGB tint
//       const hueNormalized = (hueDegrees / 360 + 1) % 1;
//       let r = 255, g = 255, b = 255;
      
//       if (hueNormalized < 0.166) {
//         // Red to Yellow
//         r = 255;
//         g = 255 * (hueNormalized / 0.166);
//         b = 0;
//       } else if (hueNormalized < 0.333) {
//         // Yellow to Green
//         r = 255 * (1 - (hueNormalized - 0.166) / 0.166);
//         g = 255;
//         b = 0;
//       } else if (hueNormalized < 0.5) {
//         // Green to Cyan
//         r = 0;
//         g = 255;
//         b = 255 * ((hueNormalized - 0.333) / 0.166);
//       } else if (hueNormalized < 0.666) {
//         // Cyan to Blue
//         r = 0;
//         g = 255 * (1 - (hueNormalized - 0.5) / 0.166);
//         b = 255;
//       } else if (hueNormalized < 0.833) {
//         // Blue to Magenta
//         r = 255 * ((hueNormalized - 0.666) / 0.166);
//         g = 0;
//         b = 255;
//       } else {
//         // Magenta to Red
//         r = 255;
//         g = 0;
//         b = 255 * (1 - (hueNormalized - 0.833) / 0.166);
//       }

//       overlays.push({
//         key: 'hue',
//         style: {
//           ...StyleSheet.absoluteFillObject,
//           backgroundColor: `rgba(${r}, ${g}, ${b}, 0.15)`,
//         },
//         blendMode: 'overlay',
//       });
//     }

//     return overlays;
//   };

//   const overlays = calculateOverlays();
//   const hasAdjustments = Object.values(adjustments).some(v => v !== 0);

//   return (
//     <ViewShot
//       ref={viewShotRef}
//       options={{ format: 'png', quality: 1.0 }}
//       style={[styles.container, { width, height }, style]}
//     >
//       <Image
//         source={{ uri: imageUri }}
//         style={[styles.image, { width, height }]}
//         resizeMode="contain"
//       />
//       {hasAdjustments && overlays.map((overlay) => (
//         <View
//           key={overlay.key}
//           style={[
//             overlay.style,
//             // Note: blendMode is not fully supported in React Native
//             // This is a visual approximation
//           ]}
//           pointerEvents="none"
//         />
//       ))}
//     </ViewShot>
//   );
// });

// export default ColorFilterPreview;

// const styles = StyleSheet.create({
//   container: {
//     position: 'relative',
//   },
//   image: {
//     position: 'absolute',
//     top: 0,
//     left: 0,
//   },
// });

