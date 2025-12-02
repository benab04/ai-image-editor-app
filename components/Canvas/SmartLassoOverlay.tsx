import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { readAsStringAsync } from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import React, { useEffect, useRef, useState } from "react";
import {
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
import Svg, { Circle, Path } from "react-native-svg";

interface SmartLassoOverlayProps {
  visible: boolean;
  onClose: () => void;
  onSelectionCapture: (
    base64Image: string,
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

const { width: SCREENWIDTH } = Dimensions.get("window");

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

      // Read the cropped image as base64
      const base64Image = await readAsStringAsync(croppedImage.uri, {
        encoding: 'base64',
      });

      // Pass the base64 image back
      onSelectionCapture(base64Image, pathPoints);

    } catch (error) {
      console.error("Error capturing region:", error);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        console.log('🎨 Smart Lasso touch started at:', locationX, locationY);

        if (
          locationX >= 0 &&
          locationX <= canvasWidth &&
          locationY >= 0 &&
          locationY <= canvasHeight
        ) {
          const startPoint = { x: locationX, y: locationY };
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

        const { locationX, locationY } = evt.nativeEvent;

        const clampedX = Math.max(0, Math.min(canvasWidth, locationX));
        const clampedY = Math.max(0, Math.min(canvasHeight, locationY));

        const newPoint: Point = { x: clampedX, y: clampedY };

        currentPathRef.current = [...currentPathRef.current, newPoint];
        setPath(currentPathRef.current);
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
      <View style={styles.overlay}>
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

          <View
            style={{
              position: "absolute",
              left: (SCREENWIDTH - canvasWidth) / 2,
              top: 0,
              width: canvasWidth,
              height: canvasHeight,
              backgroundColor: "transparent",
            }}
            {...panResponder.panHandlers}
          >
            {path.length > 0 && (
              <Svg
                width={canvasWidth}
                height={canvasHeight}
                viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
                style={{ position: "absolute", zIndex: 1 }}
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
      </View>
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