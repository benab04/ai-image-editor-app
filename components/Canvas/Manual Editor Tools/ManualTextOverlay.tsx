import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  PanResponder,
  Keyboard,
} from 'react-native';
import Slider from '@react-native-community/slider';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

export interface TextElement {
  id: string;
  text: string;
  x: number;
  y: number;
  color: 'white' | 'black';
  fontSize: number;
  locked?: boolean;
}

interface ManualTextOverlayProps {
  enabled: boolean;
  canvasWidth: number;
  canvasHeight: number;
  onTextsChange: (texts: TextElement[]) => void;
  existingTexts?: TextElement[];
}

export default function ManualTextOverlay({
  enabled,
  canvasWidth,
  canvasHeight,
  onTextsChange,
  existingTexts = [],
}: ManualTextOverlayProps) {
  const [textElements, setTextElements] = useState<TextElement[]>(existingTexts);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [inputPosition, setInputPosition] = useState<{ x: number; y: number } | null>(null);
  const [selectedColor, setSelectedColor] = useState<'white' | 'black'>('white');
  const [showTextEditor, setShowTextEditor] = useState(false);
  const [draggingTextId, setDraggingTextId] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState(24);

  const inputRef = useRef<TextInput>(null);

  // Update parent when texts change
  const updateParent = (newTexts: TextElement[]) => {
    setTextElements(newTexts);
    onTextsChange(newTexts);
  };

  // Load existing texts only once
  useEffect(() => {
    if (existingTexts.length > 0 && textElements.length === 0) {
      setTextElements(existingTexts);
    }
  }, []);

  // Handle tap on canvas to add new text
  const handleCanvasTap = (event: any) => {
    if (!enabled || draggingTextId) return;

    const { locationX, locationY } = event.nativeEvent;

    // Check if tapped on existing text
    const tappedText = textElements.find(
      (text) =>
        locationX >= text.x - 50 &&
        locationX <= text.x + 150 &&
        locationY >= text.y - 20 &&
        locationY <= text.y + 40
    );

    if (tappedText && !tappedText.locked) {
      // Edit existing text
      setEditingTextId(tappedText.id);
      setInputText(tappedText.text);
      setInputPosition({ x: tappedText.x, y: tappedText.y });
      setSelectedColor(tappedText.color);
      setFontSize(tappedText.fontSize);
      setShowTextEditor(true);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    } else if (!tappedText) {
      // Add new text
      setEditingTextId(null);
      setInputText('');
      setInputPosition({ x: locationX, y: locationY });
      setFontSize(24);
      setShowTextEditor(true);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  };

  // Delete text being edited OR discard new text
  const handleDeleteCurrentText = () => {
    if (editingTextId) {
      // Delete existing text
      const newTexts = textElements.filter((text) => text.id !== editingTextId);
      updateParent(newTexts);
    }
    // Close editor and discard
    setInputText('');
    setInputPosition(null);
    setEditingTextId(null);
    setShowTextEditor(false);
    Keyboard.dismiss();
  };

  // Save and lock the text in place
  const handleSaveAndLock = () => {
    if (!inputText.trim() || !inputPosition) {
      // Just close if no text
      setShowTextEditor(false);
      setInputPosition(null);
      setInputText('');
      setEditingTextId(null);
      Keyboard.dismiss();
      return;
    }

    let newTexts: TextElement[];

    if (editingTextId) {
      // Update existing text and lock it
      newTexts = textElements.map((text) =>
        text.id === editingTextId
          ? { ...text, text: inputText, color: selectedColor, fontSize: fontSize, locked: true }
          : text
      );
    } else {
      // Add new text and lock it
      const newText: TextElement = {
        id: Date.now().toString(),
        text: inputText,
        x: inputPosition.x,
        y: inputPosition.y,
        color: selectedColor,
        fontSize: fontSize,
        locked: true,
      };
      newTexts = [...textElements, newText];
    }

    updateParent(newTexts);

    // Close editor
    setInputText('');
    setInputPosition(null);
    setEditingTextId(null);
    setShowTextEditor(false);
    Keyboard.dismiss();
  };

  // Delete specific text
  const handleDeleteText = (textId: string) => {
    const newTexts = textElements.filter((text) => text.id !== textId);
    updateParent(newTexts);
  };

  // Create pan responder for dragging texts
  const createPanResponder = (textElement: TextElement) => {
    // Don't allow dragging if text is locked
    if (textElement.locked) {
      return { panHandlers: {} };
    }

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        setDraggingTextId(textElement.id);
      },
      onPanResponderMove: (evt, gestureState) => {
        const newX = Math.max(0, Math.min(canvasWidth - 100, textElement.x + gestureState.dx));
        const newY = Math.max(0, Math.min(canvasHeight - 40, textElement.y + gestureState.dy));

        const newTexts = textElements.map((text) =>
          text.id === textElement.id
            ? { ...text, x: newX, y: newY }
            : text
        );

        setTextElements(newTexts);
      },
      onPanResponderRelease: (evt, gestureState) => {
        const newX = Math.max(0, Math.min(canvasWidth - 100, textElement.x + gestureState.dx));
        const newY = Math.max(0, Math.min(canvasHeight - 40, textElement.y + gestureState.dy));

        const newTexts = textElements.map((text) =>
          text.id === textElement.id
            ? { ...text, x: newX, y: newY }
            : text
        );

        updateParent(newTexts);
        setDraggingTextId(null);
      },
    });
  };

  return (
    <View
      style={[
        styles.container,
        { width: canvasWidth, height: canvasHeight },
      ]}
      onStartShouldSetResponder={() => enabled}
      onResponderRelease={enabled ? handleCanvasTap : undefined}
    >
      {/* Render existing text elements */}
      {textElements.map((textElement) => {
        const panResponder = enabled ? createPanResponder(textElement) : { panHandlers: {} };

        return (
          <View
            key={textElement.id}
            style={[
              styles.textElement,
              {
                left: textElement.x,
                top: textElement.y,
              },
            ]}
            {...panResponder.panHandlers}
          >
            <Text
              style={[
                styles.textContent,
                {
                  color: textElement.color,
                  fontSize: textElement.fontSize,
                  textShadowColor: textElement.color === 'white' ? '#000' : '#fff',
                  textShadowOffset: { width: 1, height: 1 },
                  textShadowRadius: 2,
                },
              ]}
            >
              {textElement.text}
            </Text>

            {/* Delete button - only show when tool is enabled and NOT in editor and NOT locked */}
            {!showTextEditor && enabled && !textElement.locked && (
              <TouchableOpacity
                style={styles.deleteIconButton}
                onPress={() => handleDeleteText(textElement.id)}
              >
                <MaterialIcons name="close" size={16} color="#ffffff" />
              </TouchableOpacity>
            )}
          </View>
        );
      })}

      {/* Text Editor Overlay */}
      {enabled && showTextEditor && inputPosition && (
        <View style={styles.editorOverlay}>
          {/* Top controls - Delete and Save buttons */}
          <View style={styles.topControls}>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDeleteCurrentText}
            >
              <MaterialIcons name="delete" size={24} color="#ffffff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSaveAndLock}
            >
              <MaterialIcons name="check" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {/* Text input */}
          <View style={styles.inputContainer}>
            <TextInput
              ref={inputRef}
              style={[
                styles.textInput,
                { 
                  color: selectedColor === 'white' ? '#ffffff' : '#000000',
                  fontSize: fontSize,
                },
              ]}
              value={inputText}
              onChangeText={(text) => {
                if (text.length <= 200) {
                  setInputText(text);
                }
              }}
              placeholder="Type here..."
              placeholderTextColor={selectedColor === 'white' ? '#ccc' : '#666'}
              multiline
              maxLength={200}
              autoFocus
            />
            <Text style={styles.charCount}>{inputText.length}/200</Text>
          </View>

          {/* Bottom controls - Font size slider AND Color picker */}
          <View style={styles.bottomControls}>
            {/* Font Size Slider */}
            <View style={styles.sliderContainer}>
              <MaterialIcons name="text-fields" size={16} color="#ffffff" />
              <Slider
                style={styles.slider}
                minimumValue={12}
                maximumValue={72}
                step={1}
                value={fontSize}
                onValueChange={setFontSize}
                minimumTrackTintColor="#0CC6FF"
                maximumTrackTintColor="#666"
                thumbTintColor="#0CC6FF"
              />
              <Text style={styles.fontSizeLabel}>{fontSize}</Text>
            </View>

            {/* Color picker buttons */}
            <View style={styles.colorPickerRow}>
              <TouchableOpacity
                style={[
                  styles.colorButton,
                  styles.whiteColorButton,
                  selectedColor === 'white' && styles.colorButtonSelected,
                ]}
                onPress={() => setSelectedColor('white')}
              >
                <View style={styles.whiteColorInner} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.colorButton,
                  styles.blackColorButton,
                  selectedColor === 'black' && styles.colorButtonSelected,
                ]}
                onPress={() => setSelectedColor('black')}
              >
                <View style={styles.blackColorInner} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  textElement: {
    position: 'absolute',
    padding: 8,
    minWidth: 50,
  },
  textContent: {
    fontWeight: '700',
    lineHeight: 32,
  },
  deleteIconButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#e84545',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 25,
    zIndex: 1000,
  },
  saveButton: {
    backgroundColor: '#0CC6FF',
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteButton: {
    backgroundColor: '#e84545',
    borderRadius: 25,
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  textInput: {
    fontWeight: '700',
    textAlign: 'center',
    width: '100%',
    minHeight: 100,
    padding: 20,
  },
  charCount: {
    color: '#888',
    fontSize: 14,
    marginTop: 10,
  },
  bottomControls: {
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    paddingTop: 40,
  },
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 20,
    gap: 10,
  },
  slider: {
    flex: 1,
    height: 40,
  },
  fontSizeLabel: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    minWidth: 30,
    textAlign: 'center',
  },
  colorPickerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  colorButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  colorButtonSelected: {
    borderColor: '#0CC6FF',
  },
  whiteColorButton: {
    backgroundColor: '#e0e0e0',
  },
  whiteColorInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ffffff',
  },
  blackColorButton: {
    backgroundColor: '#333',
  },
  blackColorInner: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#000000',
  },
});