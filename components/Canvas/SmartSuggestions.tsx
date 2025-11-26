import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions, TouchableWithoutFeedback } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

const suggestions = [
  { id: '1', title: 'Add warm color grade', level: 'Medium', time: '3s' },
  { id: '2', title: 'Brighten face +8% • Apply soft vignette', level: 'High', time: '2s' },
  { id: '3', title: 'Boost contrast & clarity', level: 'Low', time: '1s' },
];

type SmartSuggestionsProps = {
  visible: boolean;
  onClose: () => void;
};

export default function SmartSuggestions({ visible, onClose }: SmartSuggestionsProps) {
  if (!visible) return null;
  
  return (
    <>
      {/* Transparent backdrop for tap-outside-to-close */}
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>
      
      {/* Panel */}
      <View style={styles.panelContainer}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Smart Suggestions</Text>
          <TouchableOpacity onPress={onClose}>
            <MaterialIcons name="close" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.suggestionsRow}
        >
          {suggestions.map((s) => (
            <View style={styles.suggestionBox} key={s.id}>
              <View
                style={[
                  styles.suggestionDot,
                  s.level === 'High'
                    ? { backgroundColor: '#1dd75b' }
                    : s.level === 'Medium'
                    ? { backgroundColor: '#ffc300' }
                    : { backgroundColor: '#888' },
                ]}
              />
              <Text style={styles.suggestionTitle}>{s.title}</Text>
              <View style={styles.suggestionMeta}>
                <Text style={[
                  styles.suggestionLevel,
                  s.level === 'High'
                    ? { color: '#1dd75b' }
                    : s.level === 'Medium'
                    ? { color: '#ffc300' }
                    : { color: '#999' }
                ]}>
                  {s.level}
                </Text>
                <Text style={styles.suggestionTime}>{s.time}</Text>
              </View>
              <View style={styles.suggestionButtons}>
                <TouchableOpacity style={styles.suggestionPreview}>
                  <Text style={styles.suggestionPreviewText}>Preview</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.suggestionApply}>
                  <Text style={styles.suggestionApplyText}>Apply</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    </>
  );
}

const { width } = Dimensions.get('window');
const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    zIndex: 39,
  },
  panelContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 180, // Moved up above the bottom bar
    backgroundColor: '#232325',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    elevation: 12,
    minHeight: 124,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    zIndex: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 11,
    marginBottom: 3,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  suggestionsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: 14,
    paddingRight: 14,
    paddingBottom: 18,
  },
  suggestionBox: {
    width: width * 0.65,
    marginRight: 17,
    backgroundColor: '#141416',
    borderRadius: 14,
    paddingHorizontal: 17,
    paddingVertical: 13,
  },
  suggestionDot: {
    width: 10, height: 10, borderRadius: 5, marginBottom: 7, alignSelf: 'flex-start',
  },
  suggestionTitle: {
    fontWeight: '600',
    color: '#fff',
    fontSize: 15,
    marginBottom: 6,
  },
  suggestionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
    gap: 8,
  },
  suggestionLevel: {
    fontWeight: '500',
    fontSize: 12,
    marginRight: 10,
  },
  suggestionTime: {
    fontWeight: '400',
    fontSize: 12,
    color: '#888',
  },
  suggestionButtons: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 8,
  },
  suggestionPreview: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#1a73e8',
    borderRadius: 7,
    alignItems: 'center',
    paddingVertical: 7,
    marginRight: 3,
  },
  suggestionPreviewText: {
    color: '#1a73e8',
    fontSize: 13,
    fontWeight: '700',
  },
  suggestionApply: {
    flex: 1,
    backgroundColor: '#1a73e8',
    borderRadius: 7,
    alignItems: 'center',
    paddingVertical: 7,
    marginLeft: 3,
  },
  suggestionApplyText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});