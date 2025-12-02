import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  PanResponder,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import Svg, { Rect } from 'react-native-svg';

export interface TextElement {
  id: string;
  text: string;
  x: number;
  y: number;
  color: 'white' | 'black';
  fontSize: number;
  fontFamily?: string;
  locked?: boolean;
}

interface ManualTextOverlayProps {
  enabled: boolean;
  canvasWidth: number;
  canvasHeight: number;
  onTextsChange: (texts: TextElement[]) => void;
  existingTexts?: TextElement[];
  onTextEditorStateChange?: (isOpen: boolean) => void;
  onTextComplete?: () => void;
}

export default function ManualTextOverlay({
  enabled,
  canvasWidth,
  canvasHeight,
  onTextsChange,
  existingTexts = [],
  onTextEditorStateChange,
  onTextComplete,
}: ManualTextOverlayProps) {
  const [textElements, setTextElements] = useState<TextElement[]>(existingTexts);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [inputPosition, setInputPosition] = useState<{ x: number; y: number } | null>(null);
  const [selectedColor, setSelectedColor] = useState<'white' | 'black'>('white');
  const [showTextEditor, setShowTextEditor] = useState(false);
  const [draggingTextId, setDraggingTextId] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState(24);
  const [fontFamily, setFontFamily] = useState<string>('System');
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [draggingSelectedText, setDraggingSelectedText] = useState(false);
  const lastTapRef = useRef<{ time: number; textId: string | null }>({ time: 0, textId: null });

  // Font options using only system fonts available on Android/iOS
  const fontOptions = [
    { label: 'System Default', value: 'System' },
    { label: 'Sans Serif', value: 'sans-serif' },
    { label: 'Sans Serif Light', value: 'sans-serif-light' },
    { label: 'Sans Serif Thin', value: 'sans-serif-thin' },
    { label: 'Sans Serif Medium', value: 'sans-serif-medium' },
    { label: 'Sans Serif Condensed', value: 'sans-serif-condensed' },
    { label: 'Sans Serif Black', value: 'sans-serif-black' },
    { label: 'Serif', value: 'serif' },
    { label: 'Monospace', value: 'monospace' },
    { label: 'Cursive', value: 'cursive' },
    { label: 'Casual', value: 'casual' },
    { label: 'Notoserif', value: 'notoserif' },
    { label: 'Roboto', value: 'Roboto' },
    { label: 'Roboto Light', value: 'Roboto_light' },
    { label: 'Roboto Medium', value: 'Roboto_medium' },
    { label: 'Roboto Bold', value: 'Roboto_bold' },
    { label: 'Roboto Thin', value: 'Roboto_thin' },
    { label: 'Roboto Condensed', value: 'RobotoCondensed-Regular' },
    { label: 'Roboto Mono', value: 'RobotoMono-Regular' },
    { label: 'Noto Sans', value: 'NotoSans-Regular' },
    { label: 'Noto Sans Bold', value: 'NotoSans-Bold' },
    { label: 'Droid Sans', value: 'DroidSans' },
    { label: 'Droid Sans Bold', value: 'DroidSans-Bold' },
    { label: 'Dancing Script', value: 'DancingScript-Regular' },
    { label: 'Cutive Mono', value: 'CutiveMono-Regular' },
    { label: 'Coming Soon', value: 'ComingSoon' },
    { label: 'Carrois Gothic', value: 'CarroisGothic-Regular' },
  ];

  const inputRef = useRef<TextInput>(null);

  // Update parent when texts change
  const updateParent = (newTexts: TextElement[]) => {
    setTextElements(newTexts);
    onTextsChange(newTexts);
    // Notify when text operation is complete
    if (onTextComplete) {
      onTextComplete();
    }
  };

  // Load existing texts only once
  useEffect(() => {
    if (existingTexts.length > 0 && textElements.length === 0) {
      setTextElements(existingTexts);
    }
  }, []);

  // Calculate text dimensions for bounds checking and hit detection
  const getTextDimensions = (textElement: TextElement) => {
    // Estimate text width based on character count and font size
    const estimatedWidth = textElement.text.length * (textElement.fontSize * 0.6);
    const estimatedHeight = textElement.fontSize * 1.5;
    return { width: estimatedWidth, height: estimatedHeight };
  };

  // Handle tap on canvas to add new text
  const handleCanvasTap = (event: any) => {
    if (!enabled || draggingTextId || draggingSelectedText) return;

    const { locationX, locationY } = event.nativeEvent;

    // Check if tapped on existing text using actual text dimensions
    const tappedText = textElements.find((text) => {
      const textDims = getTextDimensions(text);
      const padding = 10; // Small padding for easier tapping
      return (
        locationX >= text.x - padding &&
        locationX <= text.x + textDims.width + padding &&
        locationY >= text.y - padding &&
        locationY <= text.y + textDims.height + padding
      );
    });

    if (tappedText && !tappedText.locked) {
      // Check for double tap
      const now = Date.now();
      const isDoubleTap = 
        lastTapRef.current.textId === tappedText.id &&
        now - lastTapRef.current.time < 300;

      if (isDoubleTap) {
        // Double tap - select text for dragging
        setSelectedTextId(tappedText.id);
        setShowTextEditor(false);
        onTextEditorStateChange?.(false);
        lastTapRef.current = { time: 0, textId: null };
      } else {
        // Single tap - edit existing text
        setSelectedTextId(null);
        setEditingTextId(tappedText.id);
        setInputText(tappedText.text);
        setInputPosition({ x: tappedText.x, y: tappedText.y });
        setSelectedColor(tappedText.color);
        setFontSize(tappedText.fontSize);
        setFontFamily(tappedText.fontFamily || 'System');
        setShowTextEditor(true);
        onTextEditorStateChange?.(true);
        setTimeout(() => {
          inputRef.current?.focus();
        }, 100);
        lastTapRef.current = { time: now, textId: tappedText.id };
      }
    } else if (!tappedText) {
      // Tapped on empty space - deselect
      setSelectedTextId(null);
      // Add new text only if not already editing
      if (!showTextEditor) {
        setEditingTextId(null);
        setInputText('');
        setInputPosition({ x: locationX, y: locationY });
        setFontSize(24);
        setShowTextEditor(true);
        onTextEditorStateChange?.(true);
        setTimeout(() => {
          inputRef.current?.focus();
        }, 100);
      }
      lastTapRef.current = { time: 0, textId: null };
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
    onTextEditorStateChange?.(false);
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
      onTextEditorStateChange?.(false);
      Keyboard.dismiss();
      return;
    }

    let newTexts: TextElement[];

    if (editingTextId) {
      // Update existing text and lock it
      newTexts = textElements.map((text) =>
        text.id === editingTextId
          ? { ...text, text: inputText, color: selectedColor, fontSize: fontSize, fontFamily: fontFamily, locked: true }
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
        fontFamily: fontFamily,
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
    onTextEditorStateChange?.(false);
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

    // Only allow dragging if text is selected (double tapped)
    const isSelected = selectedTextId === textElement.id;
    if (!isSelected) {
      return { panHandlers: {} };
    }

    return PanResponder.create({
      onStartShouldSetPanResponder: (evt) => {
        // Don't start pan responder if touch is on button areas
        const { locationX, locationY } = evt.nativeEvent;
        const textDims = getTextDimensions(textElement);
        const padding = 20;
        const buttonSize = 30;
        const buttonMargin = 10;
        
        // Check if touch is in delete button area (top left)
        if (locationX < buttonSize + buttonMargin && locationY < buttonSize + buttonMargin) {
          return false;
        }
        // Check if touch is in confirm button area (top right)
        if (locationX > textDims.width + padding * 2 - buttonSize - buttonMargin && locationY < buttonSize + buttonMargin) {
          return false;
        }
        return true;
      },
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        setDraggingSelectedText(true);
      },
      onPanResponderMove: (evt, gestureState) => {
        const textDims = getTextDimensions(textElement);
        const padding = 20; // Padding for the selection rectangle
        
        // Calculate bounds - ensure text stays within canvas
        const maxX = canvasWidth - textDims.width - padding;
        const maxY = canvasHeight - textDims.height - padding;
        
        const newX = Math.max(padding, Math.min(maxX, textElement.x + gestureState.dx));
        const newY = Math.max(padding, Math.min(maxY, textElement.y + gestureState.dy));

        const newTexts = textElements.map((text) =>
          text.id === textElement.id
            ? { ...text, x: newX, y: newY }
            : text
        );

        setTextElements(newTexts);
      },
      onPanResponderRelease: (evt, gestureState) => {
        const textDims = getTextDimensions(textElement);
        const padding = 20;
        
        const maxX = canvasWidth - textDims.width - padding;
        const maxY = canvasHeight - textDims.height - padding;
        
        const newX = Math.max(padding, Math.min(maxX, textElement.x + gestureState.dx));
        const newY = Math.max(padding, Math.min(maxY, textElement.y + gestureState.dy));

        const newTexts = textElements.map((text) =>
          text.id === textElement.id
            ? { ...text, x: newX, y: newY }
            : text
        );

        updateParent(newTexts);
        setDraggingSelectedText(false);
      },
    });
  };

  const handleConfirmSelectedText = () => {
    // Confirm/place the selected text at its current position
    setSelectedTextId(null);
  };

  const handleDeleteSelectedText = () => {
    if (selectedTextId) {
      const newTexts = textElements.filter((text) => text.id !== selectedTextId);
      updateParent(newTexts);
      setSelectedTextId(null);
    }
  };

  return (
    <View
      style={[
        styles.container,
        { width: canvasWidth, height: canvasHeight },
      ]}
      onStartShouldSetResponder={() => enabled && !showTextEditor && !draggingSelectedText}
      onResponderRelease={enabled && !showTextEditor && !draggingSelectedText ? handleCanvasTap : undefined}
    >
      {/* Render existing text elements */}
      {textElements.map((textElement) => {
        const isSelected = selectedTextId === textElement.id;
        const panResponder = enabled && isSelected ? createPanResponder(textElement) : { panHandlers: {} };
        const textDims = getTextDimensions(textElement);
        const padding = 20;
        const selectionWidth = textDims.width + padding * 2;
        const selectionHeight = textDims.height + padding * 2;

        return (
          <View key={textElement.id}>
            {/* Selection rectangle with dotted border */}
            {isSelected && enabled && !showTextEditor && (
              <View
                style={[
                  styles.selectionContainer,
                  {
                    left: textElement.x - padding,
                    top: textElement.y - padding,
                    width: selectionWidth,
                    height: selectionHeight,
                  },
                ]}
                {...panResponder.panHandlers}
              >
                {/* Dashed border using SVG */}
                <Svg
                  width={selectionWidth}
                  height={selectionHeight}
                  style={styles.selectionSvg}
                >
                  <Rect
                    x={1}
                    y={1}
                    width={selectionWidth - 2}
                    height={selectionHeight - 2}
                    stroke="#0CC6FF"
                    strokeWidth={2}
                    strokeDasharray="8, 4"
                    fill="rgba(12, 198, 255, 0.1)"
                    rx={4}
                  />
                </Svg>
                
                {/* Delete icon - top left */}
                <TouchableOpacity
                  style={styles.selectionDeleteButton}
                  onPress={handleDeleteSelectedText}
                  activeOpacity={0.7}
                >
                  <MaterialIcons name="delete" size={20} color="#ffffff" />
                </TouchableOpacity>
                
                {/* Confirm icon - top right */}
                <TouchableOpacity
                  style={styles.selectionConfirmButton}
                  onPress={handleConfirmSelectedText}
                  activeOpacity={0.7}
                >
                  <MaterialIcons name="check" size={20} color="#ffffff" />
                </TouchableOpacity>
              </View>
            )}
            
            {/* Text element */}
            <View
              style={[
                styles.textElement,
                {
                  left: textElement.x,
                  top: textElement.y,
                },
              ]}
              pointerEvents="none"
            >
              <Text
                style={[
                  styles.textContent,
                  {
                    color: textElement.color,
                    fontSize: textElement.fontSize,
                    fontFamily: textElement.fontFamily !== 'System' ? textElement.fontFamily : undefined,
                    textShadowColor: textElement.color === 'white' ? '#000' : '#fff',
                    textShadowOffset: { width: 1, height: 1 },
                    textShadowRadius: 2,
                  },
                ]}
              >
                {textElement.text}
              </Text>

              {/* Delete button - only show when tool is enabled and NOT in editor and NOT locked and NOT selected */}
              {!showTextEditor && enabled && !textElement.locked && !isSelected && (
                <TouchableOpacity
                  style={styles.deleteIconButton}
                  onPress={() => handleDeleteText(textElement.id)}
                  pointerEvents="auto"
                >
                  <MaterialIcons name="close" size={16} color="#ffffff" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        );
      })}

      {/* Text Editor Overlay */}
      {enabled && showTextEditor && inputPosition && (
        <View style={styles.editorOverlay}>
          {/* Font Style Picker */}
          <View style={styles.fontPickerContainer}>
            <TouchableOpacity
              style={styles.fontPickerButton}
              onPress={() => setShowFontPicker(!showFontPicker)}
            >
              <MaterialIcons name="text-format" size={20} color="#ffffff" />
              <Text style={styles.fontPickerButtonText}>
                {fontOptions.find(f => f.value === fontFamily)?.label || 'System'}
              </Text>
              <MaterialIcons name={showFontPicker ? "expand-less" : "expand-more"} size={20} color="#ffffff" />
            </TouchableOpacity>
            {showFontPicker && (
              <FlatList
                data={fontOptions}
                keyExtractor={(item) => item.value}
                style={styles.fontOptionsContainer}
                contentContainerStyle={styles.fontOptionsContent}
                scrollEnabled={true}
                nestedScrollEnabled={true}
                showsVerticalScrollIndicator={true}
                bounces={false}
                keyboardShouldPersistTaps="handled"
                removeClippedSubviews={false}
                renderItem={({ item: font }) => (
                  <TouchableOpacity
                    style={[
                      styles.fontOption,
                      fontFamily === font.value && styles.fontOptionSelected,
                    ]}
                    onPress={() => {
                      setFontFamily(font.value);
                      setShowFontPicker(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.fontOptionText,
                        { fontFamily: font.value !== 'System' ? font.value : undefined },
                      ]}
                    >
                      {font.label}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>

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
                  fontFamily: fontFamily !== 'System' ? fontFamily : undefined,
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
    justifyContent: 'center',
    paddingTop: 60,
    paddingBottom: 60,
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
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
  fontPickerContainer: {
    marginBottom: 40,
    zIndex: 2000,
  },
  fontPickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  fontPickerButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  fontOptionsContainer: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#333',
    height: 180,
  },
  fontOptionsContent: {
    paddingVertical: 4,
  },
  fontOption: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  fontOptionSelected: {
    backgroundColor: '#0CC6FF',
  },
  fontOptionText: {
    color: '#ffffff',
    fontSize: 16,
  },
  selectionContainer: {
    position: 'absolute',
    overflow: 'visible',
  },
  selectionSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  selectionDeleteButton: {
    position: 'absolute',
    top: -10,
    left: -10,
    backgroundColor: '#e84545',
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  selectionConfirmButton: {
    position: 'absolute',
    top: -10,
    right: -10,
    backgroundColor: '#0CC6FF',
    borderRadius: 15,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
});