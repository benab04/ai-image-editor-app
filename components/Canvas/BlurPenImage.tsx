import React, { useEffect, useRef, useState } from 'react';
import { Platform, PanResponder, View, Text } from 'react-native';

// Only import Skia on native platforms (it doesn't work on web)
let Blur: any, Canvas: any, Image: any, Mask: any, Path: any, Skia: any, SkPath: any, useImage: any;
if (Platform.OS !== 'web') {
    try {
        const skia = require("@shopify/react-native-skia");
        Blur = skia.Blur;
        Canvas = skia.Canvas;
        Image = skia.Image;
        Mask = skia.Mask;
        Path = skia.Path;
        Skia = skia.Skia;
        SkPath = skia.SkPath;
        useImage = skia.useImage;
    } catch (e) {
        console.warn('Skia not available:', e);
    }
}

export interface BlurPathData {
    pathString: string;
    strokeWidth: number;
}

interface BlurPenImageProps {
    imageUri: string;
    width: number;
    height: number;
    penSize?: number;
    blurAmount?: number;
    isActive?: boolean;
    onPathsChange?: (paths: BlurPathData[]) => void;
    existingPaths?: BlurPathData[];
}

const BlurPenImageComponent = function BlurPenImage({
    imageUri,
    width,
    height,
    penSize = 20,
    blurAmount = 6,
    isActive = true,
    onPathsChange,
    existingPaths = []
}: BlurPenImageProps) {
    // On web, return a placeholder since Skia doesn't work
    if (Platform.OS === 'web') {
        return (
            <View style={{ width, height, justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' }}>
                <Text style={{ color: '#fff', fontSize: 12 }}>Blur tool not available on web</Text>
            </View>
        );
    }

    // Check if Skia is available
    if (!useImage || !Skia || !Canvas || !Image || !Mask || !Path || !Blur) {
        return null;
    }

    const image = useImage(imageUri);

    // Store all completed blur paths
    const [paths, setPaths] = useState<BlurPathData[]>(existingPaths);
    const pathsRef = useRef<BlurPathData[]>(existingPaths); // Ref to track current paths for closures

    // Current path being drawn
    const currentPath = useRef<SkPath>(Skia.Path.Make());
    const isDrawingRef = useRef<boolean>(false);
    const [isDrawing, setIsDrawing] = useState(false); // For UI updates
    const shouldStopAddingPointsRef = useRef<boolean>(false); // Track if we should stop adding points (finger outside)

    // State to force re-render when drawing
    const [, setTick] = useState(0);

    // Helper function to check if point is within canvas bounds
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

    // Update paths when existingPaths change (for undo/redo)
    useEffect(() => {
        // console.log('🔄 BlurPenImage: existingPaths changed:', existingPaths.length);
        setPaths(existingPaths);
        pathsRef.current = existingPaths; // Update ref as well
    }, [existingPaths]);

    // Use PanResponder for touch handling
    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => {
                // console.log('👆 onStartShouldSetPanResponder, isActive:', isActive);
                return isActive;
            },
            onMoveShouldSetPanResponder: () => isActive,
            onPanResponderGrant: (evt) => {
                if (!isActive) return;
                const { locationX, locationY } = evt.nativeEvent;

                // Check if starting point is within canvas bounds
                if (!isPointInBounds(locationX, locationY)) {
                    // console.log(`⚠️ Blur: Touch start OUTSIDE canvas bounds at (${locationX.toFixed(1)}, ${locationY.toFixed(1)}) - blocking blur`);
                    return;
                }

                // console.log('✏️ Blur pen started at:', locationX, locationY);
                currentPath.current = Skia.Path.Make();
                currentPath.current.moveTo(locationX, locationY);
                isDrawingRef.current = true;
                setIsDrawing(true);
                shouldStopAddingPointsRef.current = false; // Reset flag on new touch
                setTick(t => t + 1);
            },
            onPanResponderMove: (evt) => {
                if (!isActive || !isDrawingRef.current) return;
                const { locationX, locationY } = evt.nativeEvent;

                // Check if current point is within canvas bounds
                if (!isPointInBounds(locationX, locationY)) {
                    // Stop adding new points when outside canvas
                    if (!shouldStopAddingPointsRef.current) {
                        // console.log(`🚫 Blur: Touch moved OUTSIDE canvas bounds at (${locationX.toFixed(1)}, ${locationY.toFixed(1)}), stopping path`);
                        shouldStopAddingPointsRef.current = true;
                    }
                    return;
                }

                // Point is valid and within bounds - continue drawing
                if (!shouldStopAddingPointsRef.current) {
                currentPath.current.lineTo(locationX, locationY);
                setTick(t => t + 1);
                }
            },
            onPanResponderRelease: () => {
                // console.log('🖐️ Blur pen release triggered, isDrawing:', isDrawingRef.current);

                // Check if we were actually drawing
                if (!isActive || !isDrawingRef.current) {
                    // Reset state if not drawing
                    isDrawingRef.current = false;
                    setIsDrawing(false);
                    shouldStopAddingPointsRef.current = false;
                    currentPath.current = Skia.Path.Make();
                    return;
                }

                // Save the completed path
                const pathString = currentPath.current.toSVGString();
                // console.log('✅ Blur pen released. Path length:', pathString.length);
                // console.log('✅ Blur pen path string:', pathString.substring(0, 100));

                // Only save if path is valid and has content (at least "M x,y" which is ~6-10 chars)
                if (!pathString || pathString.length < 6) {
                    // console.log('⚠️ Blur: Path too short or empty, discarding. Length:', pathString?.length || 0);
                    isDrawingRef.current = false;
                    setIsDrawing(false);
                    shouldStopAddingPointsRef.current = false;
                    currentPath.current = Skia.Path.Make();
                    return;
                }

                const newPath: BlurPathData = {
                    pathString,
                    strokeWidth: penSize
                };
                // Use pathsRef to ensure we have the latest paths (especially after undo/redo)
                const newPaths = [...pathsRef.current, newPath];
                pathsRef.current = newPaths; // Update ref
                setPaths(newPaths); // Update state
                // console.log('📦 Total blur paths now:', newPaths.length);

                // Notify parent component
                if (onPathsChange) {
                    // console.log('🔔 Notifying parent with', newPaths.length, 'paths');
                    onPathsChange(newPaths);
                } else {
                    console.warn('⚠️ No onPathsChange callback provided!');
                }
                isDrawingRef.current = false;
                setIsDrawing(false);
                shouldStopAddingPointsRef.current = false;
                currentPath.current = Skia.Path.Make();
            },
            onPanResponderTerminate: () => {
                console.log('⚠️ Blur pen terminated');
                isDrawingRef.current = false;
                setIsDrawing(false);
                shouldStopAddingPointsRef.current = false;
                currentPath.current = Skia.Path.Make();
            },
        })
    ).current;

    if (!image) return null;

    // Render if:
    // 1. We have existing paths to show (even if not active)
    // 2. We're currently drawing
    // 3. We're active (blur tool is enabled) - needed for drawing new paths
    // This ensures the component is available when the user wants to draw, but doesn't block the image when inactive and no paths exist
    const shouldRender = paths.length > 0 || isDrawing || isActive;
    if (!shouldRender) {
        return null;
    }

    // console.log('🎨 BlurPenImage rendering:', {
    //     pathsCount: paths.length,
    //     isDrawing,
    //     isActive,
    //     width,
    //     height
    // });

    return (
        <View
            style={{ height, width, backgroundColor: 'transparent' }}
            {...panResponder.panHandlers}
        >
            <Canvas style={{ flex: 1 }}>
                {/* Only render the blurred portions where paths are drawn */}
                <Mask
                    mode="luminance"
                    mask={
                        <>
                            {/* Render all completed paths */}
                            {paths.map((pathData, index) => {
                                const skPath = Skia.Path.MakeFromSVGString(pathData.pathString);
                                return skPath ? (
                                    <Path
                                        key={index}
                                        path={skPath}
                                        color="white"
                                        style="stroke"
                                        strokeWidth={pathData.strokeWidth}
                                        strokeJoin="round"
                                        strokeCap="round"
                                    />
                                ) : null;
                            })}
                            {/* Render current path being drawn */}
                            {isDrawing && (
                                <Path
                                    path={currentPath.current}
                                    color="white"
                                    style="stroke"
                                    strokeWidth={penSize}
                                    strokeJoin="round"
                                    strokeCap="round"
                                />
                            )}
                        </>
                    }
                >
                    {/* Content inside the Mask: The Blurred Image */}
                    <Image
                        image={image}
                        x={0}
                        y={0}
                        width={width}
                        height={height}
                        fit="contain"
                    >
                        <Blur blur={blurAmount} />
                    </Image>
                </Mask>
            </Canvas>
        </View>
    );
};

// Memoize to prevent unnecessary rerenders when props don't change
export default React.memo(BlurPenImageComponent, (prevProps, nextProps) => {
    // Only rerender if these props change
    const prevPaths = prevProps.existingPaths || [];
    const nextPaths = nextProps.existingPaths || [];

    return (
        prevProps.imageUri === nextProps.imageUri &&
        prevProps.width === nextProps.width &&
        prevProps.height === nextProps.height &&
        prevProps.penSize === nextProps.penSize &&
        prevProps.blurAmount === nextProps.blurAmount &&
        prevProps.isActive === nextProps.isActive &&
        prevPaths.length === nextPaths.length &&
        prevPaths.every((path, i) =>
            path.pathString === nextPaths[i]?.pathString &&
            path.strokeWidth === nextPaths[i]?.strokeWidth
        )
    );
});