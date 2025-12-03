import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  Modal,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from "react-native-svg";

interface SmartLassoOverlayProps {
  visible: boolean;
  onClose: () => void;
  onSelectionCapture: (
    imageUri: string,
    path: { x: number; y: number }[]
  ) => void;
  canvasWidth: number;
  canvasHeight: number;
  imageUri: string;
}

interface Point {
  x: number;
  y: number;
}

const { width: SCREENWIDTH, height: SCREENHEIGHT } = Dimensions.get("window");

export default function SmartLassoOverlay({
  visible,
  onClose,
  onSelectionCapture,
  canvasWidth,
  canvasHeight,
  imageUri,
}: SmartLassoOverlayProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === "dark";
  const [path, setPath] = useState<Point[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const isDrawingRef = useRef(false);
  const currentPathRef = useRef<Point[]>([]);
  const canvasOffsetRef = useRef({ top: 0, left: 0 });

  useEffect(() => {
    if (visible) {
      setPath([]);
      setIsDrawing(false);
      setIsComplete(false);
      currentPathRef.current = [];
      isDrawingRef.current = false;
    }
  }, [visible]);

  const captureEnclosedRegion = async (pathPoints: Point[]) => {
    try {
      // Calculate bounding box of the path
      const xs = pathPoints.map(p => p.x);
      const ys = pathPoints.map(p => p.y);
      const minX = Math.max(0, Math.floor(Math.min(...xs)));
      const minY = Math.max(0, Math.floor(Math.min(...ys)));
      const maxX = Math.min(canvasWidth, Math.ceil(Math.max(...xs)));
      const maxY = Math.min(canvasHeight, Math.ceil(Math.max(...ys)));

      const width = maxX - minX;
      const height = maxY - minY;

      if (width <= 0 || height <= 0) {
        console.warn("Invalid bounding box dimensions");
        return;
      }

      // Crop the image to the bounding box
      const croppedImage = await manipulateAsync(
        imageUri,
        [{
          crop: {
            originX: minX,
            originY: minY,
            width: width,
            height: height,
          }
        }],
        { compress: 1, format: SaveFormat.PNG }
      );

      // Pass the cropped image URI (ready for multipart/form-data)
      onSelectionCapture(croppedImage.uri, pathPoints);

    } catch (error) {
      console.error("Error capturing region:", error);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { pageX, pageY } = evt.nativeEvent;

        // Calculate position relative to canvas
        const canvasX = pageX - canvasOffsetRef.current.left;
        const canvasY = pageY - canvasOffsetRef.current.top;

        console.log('🎨 Smart Lasso touch started at:', canvasX, canvasY, 'Canvas offset:', canvasOffsetRef.current);

        if (
          canvasX >= 0 &&
          canvasX <= canvasWidth &&
          canvasY >= 0 &&
          canvasY <= canvasHeight
        ) {
          const startPoint = { x: canvasX, y: canvasY };
          isDrawingRef.current = true;
          currentPathRef.current = [startPoint];
          setPath([startPoint]);
          setIsDrawing(true);
          setIsComplete(false);
          console.log('✅ Drawing started');
        }
      },
      onPanResponderMove: (evt) => {
        if (!isDrawingRef.current) return;

        const { pageX, pageY } = evt.nativeEvent;

        // Calculate position relative to canvas using absolute screen coordinates
        const canvasX = pageX - canvasOffsetRef.current.left;
        const canvasY = pageY - canvasOffsetRef.current.top;

        let newX = canvasX;
        let newY = canvasY;

        // Determine which boundary (if any) to track along
        const isOutsideLeft = canvasX < 0;
        const isOutsideRight = canvasX > canvasWidth;
        const isOutsideTop = canvasY < 0;
        const isOutsideBottom = canvasY > canvasHeight;

        // Calculate distances to each edge to determine which edge is closest
        const distToLeft = Math.abs(canvasX);
        const distToRight = Math.abs(canvasX - canvasWidth);
        const distToTop = Math.abs(canvasY);
        const distToBottom = Math.abs(canvasY - canvasHeight);

        // If outside, determine the primary edge to track along
        if (isOutsideLeft || isOutsideRight || isOutsideTop || isOutsideBottom) {
          // Find which edge is closest
          const minDist = Math.min(
            isOutsideLeft ? distToLeft : Infinity,
            isOutsideRight ? distToRight : Infinity,
            isOutsideTop ? distToTop : Infinity,
            isOutsideBottom ? distToBottom : Infinity
          );

          // Track along the closest edge
          if (isOutsideLeft && distToLeft === minDist) {
            // Track along left edge
            newX = 0;
            newY = Math.max(0, Math.min(canvasHeight, canvasY));
          } else if (isOutsideRight && distToRight === minDist) {
            // Track along right edge
            newX = canvasWidth;
            newY = Math.max(0, Math.min(canvasHeight, canvasY));
          } else if (isOutsideTop && distToTop === minDist) {
            // Track along top edge
            newX = Math.max(0, Math.min(canvasWidth, canvasX));
            newY = 0;
          } else if (isOutsideBottom && distToBottom === minDist) {
            // Track along bottom edge
            newX = Math.max(0, Math.min(canvasWidth, canvasX));
            newY = canvasHeight;
          }
        }

        const newPoint: Point = { x: newX, y: newY };

        // Only add point if it's different from the last point (avoid duplicates)
        const lastPoint = currentPathRef.current[currentPathRef.current.length - 1];
        if (!lastPoint || Math.abs(lastPoint.x - newX) > 0.5 || Math.abs(lastPoint.y - newY) > 0.5) {
          currentPathRef.current = [...currentPathRef.current, newPoint];
          setPath(currentPathRef.current);
        }
      },
      onPanResponderRelease: () => {
        console.log('🎨 Smart Lasso touch released');
        if (!isDrawingRef.current) return;
        isDrawingRef.current = false;

        let finalPath = [...currentPathRef.current];

        // If start and end points are different, connect them with a straight line
        if (finalPath.length > 1) {
          const first = finalPath[0];
          const last = finalPath[finalPath.length - 1];

          // Check if start and end are not the same
          if (Math.abs(first.x - last.x) > 5 || Math.abs(first.y - last.y) > 5) {
            // Connect with a straight line back to start
            finalPath = [...finalPath, first];
            console.log('🔗 Connected start and end points');
          }
        }

        currentPathRef.current = finalPath;
        setPath(finalPath);
        setIsDrawing(false);
        setIsComplete(finalPath.length > 2);
        console.log('✅ Drawing complete, path length:', finalPath.length);
      },
      onPanResponderTerminate: () => {
        isDrawingRef.current = false;
        setIsDrawing(false);
      },
    })
  ).current;

  const handleRetry = () => {
    currentPathRef.current = [];
    isDrawingRef.current = false;
    setPath([]);
    setIsDrawing(false);
    setIsComplete(false);
  };

  const handleCapture = async () => {
    if (path.length < 3) {
      console.warn("Path too short to capture");
      return;
    }

    await captureEnclosedRegion(path);

    // Show success message
    Alert.alert(
      "Success",
      "Selection captured successfully!",
      [{ text: "OK" }]
    );
  };

  const pathString = path.length > 0
    ? path.reduce((acc, point, index) => {
      if (index === 0) {
        return `M ${point.x} ${point.y}`;
      }
      return `${acc} L ${point.x} ${point.y}`;
    }, "")
    : "";

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.overlay} edges={['top']}>
        <View
          style={[
            styles.headerBar,
            isDarkMode ? styles.headerDark : styles.headerLight,
          ]}
        >
          <TouchableOpacity onPress={onClose} style={styles.headerButton}>
            <MaterialIcons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Smart Lasso</Text>
          <TouchableOpacity
            onPress={handleCapture}
            style={[
              styles.captureButton,
              !isComplete && styles.captureButtonDisabled,
            ]}
            disabled={!isComplete}
          >
            <MaterialIcons name="check" size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>

        <View style={styles.instructionContainer}>
          <View style={styles.instructionBox}>
            <MaterialIcons name="gesture" size={48} color="#31a8ff" />
            <Text style={styles.instructionText}>
              Draw with your finger to select an area
            </Text>
            <Text style={styles.instructionSubtext}>
              Trace around the object you want to select
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.retryButton,
            !isComplete && styles.retryButtonHidden
          ]}
          onPress={handleRetry}
          disabled={!isComplete}
        >
          <MaterialIcons name="refresh" size={24} color="#ffffff" />
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>

        <View style={styles.canvasArea}>
          <View
            style={{
              position: "absolute",
              left: (SCREENWIDTH - canvasWidth) / 2,
              top: 0,
              width: canvasWidth,
              height: canvasHeight,
            }}
            onLayout={(event) => {
              // Capture the canvas position on screen for coordinate mapping
              event.target.measure((x, y, width, height, pageX, pageY) => {
                canvasOffsetRef.current = { left: pageX, top: pageY };
                console.log('📍 Canvas position captured:', pageX, pageY);
              });
            }}
          >
            <Image
              source={{ uri: imageUri }}
              style={{
                width: canvasWidth,
                height: canvasHeight,
              }}
              resizeMode="contain"
            />
          </View>

          {/* Full-screen touch responder to track touches even outside canvas */}
          <View
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: SCREENWIDTH,
              height: SCREENHEIGHT,
              backgroundColor: "transparent",
            }}
            {...panResponder.panHandlers}
          >
            {path.length > 0 && (
              <Svg
                width={canvasWidth}
                height={canvasHeight}
                viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
                style={{
                  position: "absolute",
                  left: (SCREENWIDTH - canvasWidth) / 2,
                  top: 0,
                  zIndex: 1
                }}
                pointerEvents="none"
              >
                <Path
                  d={pathString}
                  stroke="#31a8ff"
                  strokeWidth={3}
                  fill="rgba(49, 168, 255, 0.1)"
                  strokeDasharray={isDrawing ? "8, 8" : "0"}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {path.map((point, index) => (
                  <Circle
                    key={index}
                    cx={point.x}
                    cy={point.y}
                    r={3}
                    fill="#31a8ff"
                  />
                ))}
                {path.length > 0 && (
                  <Circle
                    cx={path[0].x}
                    cy={path[0].y}
                    r={8}
                    fill="none"
                    stroke="#31a8ff"
                    strokeWidth={3}
                  />
                )}
              </Svg>
            )}
          </View>
        </View>

        <View style={styles.bottomHint}>
          <MaterialIcons name="info-outline" size={16} color="#ccc" />
          <Text style={styles.hintText}>
            {isDrawing
              ? "Keep drawing..."
              : !isComplete
                ? "Tap and drag to draw"
                : "Tap ✓ to confirm or Retry to redraw"}
          </Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "#000000",
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: "#1f1f1f",
  },
  headerLight: {
    backgroundColor: "#1f1f1f",
  },
  headerDark: {
    backgroundColor: "#101010",
  },
  headerButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#ffffff",
  },
  captureButton: {
    padding: 8,
    backgroundColor: "#31a8ff",
    borderRadius: 8,
  },
  captureButtonDisabled: {
    backgroundColor: "#666666",
    opacity: 0.5,
  },
  canvasArea: {
    flex: 1,
    position: "relative",
    marginTop: 10,
  },
  instructionContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  instructionBox: {
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    padding: 32,
    borderRadius: 16,
    alignItems: "center",
    maxWidth: 300,
  },
  instructionText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 16,
  },
  instructionSubtext: {
    color: "#cccccc",
    fontSize: 13,
    textAlign: "center",
    marginTop: 8,
  },
  retryButton: {
    alignSelf: "flex-start",
    marginBottom: 2,
    marginLeft: 16,
    flexDirection: "row",
    width: 110,
    alignItems: "center",
    backgroundColor: "#e84545",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  retryButtonHidden: {
    opacity: 0,
    pointerEvents: "none",
  },
  retryButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  bottomHint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  hintText: {
    fontSize: 12,
    color: "#ccc",
  },
});