import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  GestureResponderEvent,
  Image,
  Modal,
  PanResponder,
  PanResponderGestureState,
  PanResponderInstance,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';

interface SelectToolOverlayProps {
  visible: boolean;
  onClose: () => void;
  onSelectionCapture: (
    base64Image: string,
    bounds: { left: number; top: number; right: number; bottom: number }
  ) => void;
  canvasWidth: number;
  canvasHeight: number;
  imageUri: string;
}

const { width: SCREENWIDTH, height: SCREENHEIGHT } = Dimensions.get("window");

export default function SelectToolOverlay({
  visible,
  onClose,
  onSelectionCapture,
  canvasWidth,
  canvasHeight,
  imageUri,
}: SelectToolOverlayProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === "dark";

  // Initial selection rect with 20% padding from edges (normalized 0-1)
  const [selection, setSelection] = useState({
    left: 0.2,
    top: 0.2,
    right: 0.8,
    bottom: 0.8,
  });

  // Reset selection when modal opens or canvas size changes
  useEffect(() => {
    if (visible && canvasWidth && canvasHeight) {
      setSelection({
        left: 0.2,
        top: 0.2,
        right: 0.8,
        bottom: 0.8,
      });
    }
  }, [visible, canvasWidth, canvasHeight]);

  // Clamp selection to valid bounds (normalized 0-1)
  const clampSelection = (s: typeof selection) => {
    const minSize = 0.1; // 10% minimum size
    let { left, top, right, bottom } = s;

    // Keep inside canvas (0-1)
    left = Math.max(0, Math.min(left, 1 - minSize));
    right = Math.max(minSize, Math.min(right, 1));
    top = Math.max(0, Math.min(top, 1 - minSize));
    bottom = Math.max(minSize, Math.min(bottom, 1));

    // Ensure left < right and top < bottom
    if (left >= right) {
      left = right - minSize;
    }
    if (top >= bottom) {
      top = bottom - minSize;
    }

    // Enforce minimum size
    if (right - left < minSize) {
      if (left + minSize <= 1) {
        right = left + minSize;
      } else {
        left = right - minSize;
      }
    }

    if (bottom - top < minSize) {
      if (top + minSize <= 1) {
        bottom = top + minSize;
      } else {
        top = bottom - minSize;
      }
    }

    return { left, top, right, bottom };
  };

  // Create pan responders for each edge
  const createEdgePanResponder = (
    edge: "left" | "right" | "top" | "bottom"
  ): PanResponderInstance => {
    let startSelection = { ...selection };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startSelection = { ...selection };
      },
      onPanResponderMove: (
        _evt: GestureResponderEvent,
        gesture: PanResponderGestureState
      ) => {
        const next = { ...startSelection };
        // Convert pixel movement to normalized movement
        if (edge === "left") {
          next.left = startSelection.left + gesture.dx / canvasWidth;
        } else if (edge === "right") {
          next.right = startSelection.right + gesture.dx / canvasWidth;
        } else if (edge === "top") {
          next.top = startSelection.top + gesture.dy / canvasHeight;
        } else if (edge === "bottom") {
          next.bottom = startSelection.bottom + gesture.dy / canvasHeight;
        }
        setSelection(clampSelection(next));
      },
    });
  };

  // Create pan responders for corners
  const createCornerPanResponder = (
    corner: "topLeft" | "topRight" | "bottomLeft" | "bottomRight"
  ): PanResponderInstance => {
    let startSelection = { ...selection };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startSelection = { ...selection };
      },
      onPanResponderMove: (
        _evt: GestureResponderEvent,
        gesture: PanResponderGestureState
      ) => {
        const next = { ...startSelection };
        // Convert pixel movement to normalized movement
        if (corner === "topLeft") {
          next.left = startSelection.left + gesture.dx / canvasWidth;
          next.top = startSelection.top + gesture.dy / canvasHeight;
        } else if (corner === "topRight") {
          next.right = startSelection.right + gesture.dx / canvasWidth;
          next.top = startSelection.top + gesture.dy / canvasHeight;
        } else if (corner === "bottomLeft") {
          next.left = startSelection.left + gesture.dx / canvasWidth;
          next.bottom = startSelection.bottom + gesture.dy / canvasHeight;
        } else if (corner === "bottomRight") {
          next.right = startSelection.right + gesture.dx / canvasWidth;
          next.bottom = startSelection.bottom + gesture.dy / canvasHeight;
        }
        setSelection(clampSelection(next));
      },
    });
  };

  const leftEdgePan = createEdgePanResponder("left");
  const rightEdgePan = createEdgePanResponder("right");
  const topEdgePan = createEdgePanResponder("top");
  const bottomEdgePan = createEdgePanResponder("bottom");

  const topLeftCornerPan = createCornerPanResponder("topLeft");
  const topRightCornerPan = createCornerPanResponder("topRight");
  const bottomLeftCornerPan = createCornerPanResponder("bottomLeft");
  const bottomRightCornerPan = createCornerPanResponder("bottomRight");

  const handleCapture = () => {
    const { left, top, right, bottom } = selection;
    console.log("Capturing selection area...", selection);

    // Create selection data
    const selectionData = {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
      timestamp: Date.now(),
    };

    // Convert to base64
    const base64Data = btoa(JSON.stringify(selectionData));

    console.log("Selection captured", selectionData);
    onSelectionCapture(base64Data, selection);
  };

  // Convert normalized selection to pixel coordinates
  const pixelSelection = {
    left: selection.left * canvasWidth,
    top: selection.top * canvasHeight,
    right: selection.right * canvasWidth,
    bottom: selection.bottom * canvasHeight,
  };

  const rectWidth = pixelSelection.right - pixelSelection.left;
  const rectHeight = pixelSelection.bottom - pixelSelection.top;

  // Calculate canvas position to center it on screen
  const canvasLeft = (SCREENWIDTH - canvasWidth) / 2;
  const canvasTop = (SCREENHEIGHT - canvasHeight) / 2 - 40; // Offset for header

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.overlay} edges={['top']}>
        {/* Header Bar */}
        <View
          style={[
            styles.headerBar,
            isDarkMode ? styles.headerDark : styles.headerLight,
          ]}
        >
          <TouchableOpacity onPress={onClose} style={styles.headerButton}>
            <MaterialIcons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Select Area</Text>

          <TouchableOpacity onPress={handleCapture} style={styles.captureButton}>
            <MaterialIcons name="check" size={24} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Canvas Area with Image and Selection Overlay */}
        <View style={styles.canvasArea}>
          {/* Background Image */}
          <View
            style={{
              position: "absolute",
              left: canvasLeft,
              top: canvasTop,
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

          {/* Darkened overlay outside selection area */}
          <View
            style={[
              styles.overlayDark,
              { width: SCREENWIDTH, height: SCREENHEIGHT },
            ]}
          >
            {/* Top overlay */}
            <View
              style={[
                styles.overlaySection,
                {
                  position: "absolute",
                  left: canvasLeft,
                  top: canvasTop,
                  width: canvasWidth,
                  height: pixelSelection.top,
                  backgroundColor: "rgba(0, 0, 0, 0.7)",
                },
              ]}
            />

            {/* Bottom overlay */}
            <View
              style={[
                styles.overlaySection,
                {
                  position: "absolute",
                  left: canvasLeft,
                  top: canvasTop + pixelSelection.bottom,
                  width: canvasWidth,
                  height: canvasHeight - pixelSelection.bottom,
                  backgroundColor: "rgba(0, 0, 0, 0.7)",
                },
              ]}
            />

            {/* Left overlay */}
            <View
              style={[
                styles.overlaySection,
                {
                  position: "absolute",
                  left: canvasLeft,
                  top: canvasTop + pixelSelection.top,
                  width: pixelSelection.left,
                  height: rectHeight,
                  backgroundColor: "rgba(0, 0, 0, 0.7)",
                },
              ]}
            />

            {/* Right overlay */}
            <View
              style={[
                styles.overlaySection,
                {
                  position: "absolute",
                  left: canvasLeft + pixelSelection.right,
                  top: canvasTop + pixelSelection.top,
                  width: canvasWidth - pixelSelection.right,
                  height: rectHeight,
                  backgroundColor: "rgba(0, 0, 0, 0.7)",
                },
              ]}
            />
          </View>

          {/* Selection Rectangle */}
          <View
            style={[
              styles.selectionRect,
              {
                left: canvasLeft + pixelSelection.left,
                top: canvasTop + pixelSelection.top,
                width: rectWidth,
                height: rectHeight,
              },
            ]}
          >
            {/* Border */}
            <View style={styles.selectionBorder} />

            {/* Interactive Corner Handles */}
            <View
              style={[styles.cornerHandle, { left: -12, top: -12 }]}
              {...topLeftCornerPan.panHandlers}
            >
              <View style={styles.cornerDot} />
            </View>

            <View
              style={[styles.cornerHandle, { right: -12, top: -12 }]}
              {...topRightCornerPan.panHandlers}
            >
              <View style={styles.cornerDot} />
            </View>

            <View
              style={[styles.cornerHandle, { left: -12, bottom: -12 }]}
              {...bottomLeftCornerPan.panHandlers}
            >
              <View style={styles.cornerDot} />
            </View>

            <View
              style={[styles.cornerHandle, { right: -12, bottom: -12 }]}
              {...bottomRightCornerPan.panHandlers}
            >
              <View style={styles.cornerDot} />
            </View>

            {/* Edge handles */}
            <View
              style={[
                styles.edgeHandleVertical,
                { left: -2, top: rectHeight / 2 - 20 },
              ]}
              {...leftEdgePan.panHandlers}
            >
              <View style={styles.handleBar} />
            </View>

            <View
              style={[
                styles.edgeHandleVertical,
                { right: -2, top: rectHeight / 2 - 20 },
              ]}
              {...rightEdgePan.panHandlers}
            >
              <View style={styles.handleBar} />
            </View>

            <View
              style={[
                styles.edgeHandleHorizontal,
                { top: -2, left: rectWidth / 2 - 20 },
              ]}
              {...topEdgePan.panHandlers}
            >
              <View style={[styles.handleBar, { width: 3, height: 20 }]} />
            </View>

            <View
              style={[
                styles.edgeHandleHorizontal,
                { bottom: -2, left: rectWidth / 2 - 20 },
              ]}
              {...bottomEdgePan.panHandlers}
            >
              <View style={[styles.handleBar, { width: 3, height: 20 }]} />
            </View>

            {/* Grid lines (rule of thirds) */}
            <View
              style={[
                styles.gridLine,
                { left: rectWidth / 3, top: 0, width: 1, height: rectHeight },
              ]}
            />
            <View
              style={[
                styles.gridLine,
                {
                  left: (rectWidth * 2) / 3,
                  top: 0,
                  width: 1,
                  height: rectHeight,
                },
              ]}
            />
            <View
              style={[
                styles.gridLine,
                { top: rectHeight / 3, left: 0, height: 1, width: rectWidth },
              ]}
            />
            <View
              style={[
                styles.gridLine,
                {
                  top: (rectHeight * 2) / 3,
                  left: 0,
                  height: 1,
                  width: rectWidth,
                },
              ]}
            />
          </View>

          {/* Size indicator */}
          <View
            style={[
              styles.sizeIndicator,
              {
                top: canvasTop + pixelSelection.bottom + 10,
                left: canvasLeft + pixelSelection.left,
              },
            ]}
          >
            <Text style={styles.sizeText}>
              {Math.round(rectWidth)} × {Math.round(rectHeight)}
            </Text>
          </View>
        </View>

        {/* Bottom hint */}
        <View style={styles.bottomHint}>
          <MaterialIcons name="info-outline" size={16} color="#ccc" />
          <Text style={styles.hintText}>
            Drag edges or corners to adjust selection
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
  canvasArea: {
    flex: 1,
    position: "relative",
  },
  overlayDark: {
    position: "absolute",
  },
  overlaySection: {
    position: "absolute",
  },
  selectionRect: {
    position: "absolute",
  },
  selectionBorder: {
    flex: 1,
    borderWidth: 2,
    borderColor: "#31a8ff",
    borderStyle: "dashed",
  },
  cornerHandle: {
    position: "absolute",
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  cornerDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#31a8ff",
    borderWidth: 2,
    borderColor: "#ffffff",
  },
  edgeHandleVertical: {
    position: "absolute",
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  edgeHandleHorizontal: {
    position: "absolute",
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  handleBar: {
    width: 20,
    height: 3,
    backgroundColor: "#31a8ff",
    borderRadius: 2,
  },
  gridLine: {
    position: "absolute",
    backgroundColor: "rgba(49, 168, 255, 0.3)",
  },
  sizeIndicator: {
    position: "absolute",
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  sizeText: {
    color: "#ffffff",
    fontSize: 12,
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
