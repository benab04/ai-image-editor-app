import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useColorScheme, Image } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';

export default function LayersContent() {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [opacity, setOpacity] = React.useState(100);

  const layers = [
    { id: '1', name: 'Background', opacity: 100, thumbnail: null, visible: true },
    { id: '2', name: 'Layer 1', opacity: 100, thumbnail: null, visible: true },
    { id: '3', name: 'Adjustments', opacity: 85, thumbnail: null, visible: true, active: true },
  ];

  return (
    <View>
      {/* Blend Mode */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, isDarkMode ? styles.textDark : styles.textLight]}>
          Blend Mode
        </Text>
        <TouchableOpacity style={[styles.dropdown, isDarkMode ? styles.dropdownDark : styles.dropdownLight]}>
          <Text style={[styles.dropdownText, isDarkMode ? styles.textDark : styles.textLight]}>
            Normal
          </Text>
          <MaterialIcons name="keyboard-arrow-down" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
        </TouchableOpacity>
      </View>

      {/* Opacity Slider */}
      <View style={styles.section}>
        <View style={styles.opacityHeader}>
          <Text style={[styles.sectionTitle, isDarkMode ? styles.textDark : styles.textLight]}>
            Opacity
          </Text>
          <Text style={[styles.opacityValue, isDarkMode ? styles.textDark : styles.textLight]}>
            {opacity}%
          </Text>
        </View>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={100}
          value={opacity}
          onValueChange={setOpacity}
          minimumTrackTintColor="#1a73e8"
          maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
          thumbTintColor="#1a73e8"
        />
      </View>

      {/* Layers List */}
      <View style={styles.layersList}>
        {layers.map((layer) => (
          <TouchableOpacity
            key={layer.id}
            style={[
              styles.layerItem,
              isDarkMode ? styles.layerItemDark : styles.layerItemLight,
              layer.active && styles.layerItemActive,
            ]}
          >
            <TouchableOpacity style={styles.visibilityButton}>
              <MaterialIcons 
                name={layer.visible ? 'visibility' : 'visibility-off'} 
                size={20} 
                color={isDarkMode ? '#ffffff' : '#000000'} 
              />
            </TouchableOpacity>

            <View style={[styles.thumbnail, isDarkMode ? styles.thumbnailDark : styles.thumbnailLight]}>
              {layer.thumbnail ? (
                <Image source={{ uri: layer.thumbnail }} style={styles.thumbnailImage} />
              ) : (
                <MaterialIcons name="image" size={24} color={isDarkMode ? '#666' : '#999'} />
              )}
            </View>

            <View style={styles.layerInfo}>
              <Text style={[styles.layerName, isDarkMode ? styles.textDark : styles.textLight]}>
                {layer.name}
              </Text>
              <Text style={[styles.layerOpacity, isDarkMode ? styles.textDark : styles.textLight]}>
                {layer.opacity}%
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity style={styles.newLayerButton}>
          <MaterialIcons name="add" size={20} color="#ffffff" />
          <Text style={styles.newLayerButtonText}>New Layer</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.iconOnlyButton, isDarkMode ? styles.iconOnlyButtonDark : styles.iconOnlyButtonLight]}>
          <MaterialIcons name="content-copy" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.iconOnlyButton, isDarkMode ? styles.iconOnlyButtonDark : styles.iconOnlyButtonLight]}>
          <MaterialIcons name="delete" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  dropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
  },
  dropdownLight: {
    backgroundColor: '#f5f5f5',
  },
  dropdownDark: {
    backgroundColor: '#2a2a2a',
  },
  dropdownText: {
    fontSize: 14,
  },
  opacityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  opacityValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  layersList: {
    gap: 8,
    marginBottom: 20,
  },
  layerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 12,
  },
  layerItemLight: {
    backgroundColor: '#f5f5f5',
  },
  layerItemDark: {
    backgroundColor: '#2a2a2a',
  },
  layerItemActive: {
    borderWidth: 2,
    borderColor: '#1a73e8',
  },
  visibilityButton: {
    padding: 4,
  },
  thumbnail: {
    width: 40,
    height: 40,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbnailLight: {
    backgroundColor: '#e0e0e0',
  },
  thumbnailDark: {
    backgroundColor: '#404040',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
    borderRadius: 6,
  },
  layerInfo: {
    flex: 1,
  },
  layerName: {
    fontSize: 14,
    fontWeight: '500',
  },
  layerOpacity: {
    fontSize: 12,
    opacity: 0.7,
    marginTop: 2,
  },
  actionButtons: {
    paddingBottom: 20,
    flexDirection: 'row',
    gap: 8,
  },
  newLayerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#1a73e8',
    paddingVertical: 12,
    borderRadius: 8,
  },
  newLayerButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  iconOnlyButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  iconOnlyButtonLight: {
    backgroundColor: '#f5f5f5',
  },
  iconOnlyButtonDark: {
    backgroundColor: '#2a2a2a',
  },
  textLight: {
    color: '#1a1a1a',
  },
  textDark: {
    color: '#ffffff',
  },
});
