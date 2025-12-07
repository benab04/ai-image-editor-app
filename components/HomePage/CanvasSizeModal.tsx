import AntDesign from '@expo/vector-icons/AntDesign';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Dimensions, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useEditor } from '../../contexts/EditorContext';


interface CanvasSizeModalProps {
  visible: boolean;
  onClose: () => void;
  mode?: 'manual' | 'ai';
  enabledOptions?: number[] | null; // Array of option indices to enable (all others disabled)
  smartCreationImageUri?: string | null; // Image URI for smart creation flow
  onSizeSelected?: (label: string, size: string) => void; // Optional callback when size is selected
}


const { height } = Dimensions.get('window');


type TabType = 'recent' | 'social' | 'other';


const socialPlatforms = [
  {
    name: 'Instagram',
    icon: <AntDesign name="instagram" size={20} color="#E4405F" />,
    options: [
      { label: 'Square', size: '1080 x 1080', icon: '□' },
      { label: 'Story', size: '1080 x 1920', icon: '▯' },
      { label: 'Portrait', size: '1080 x 1350', icon: '▯' },
      { label: 'Landscape', size: '1080 x 566', icon: '▭' },
      { label: 'Profile Photo', size: '320 x 320', icon: '○' },
    ]
  },
  {
    name: 'X / Twitter',
    icon: <AntDesign name="twitter" size={20} color="#ffffff" />,
    options: [
      { label: 'Post', size: '1200 x 675', icon: '▭' },
      { label: 'Header', size: '1500 x 500', icon: '▭' },
      { label: 'Profile Photo', size: '400 x 400', icon: '○' },
    ]
  },
  {
    name: 'Facebook',
    icon: <FontAwesome name="facebook" size={20} color="#1877F2" />,
    options: [
      { label: 'Story', size: '1080 x 1920', icon: '▯' },
      { label: 'Post - Portrait', size: '1200 x 1500', icon: '▯' },
      { label: 'Post - Landscape', size: '1200 x 630', icon: '▭' },
      { label: 'Profile Photo', size: '180 x 180', icon: '○' },
    ]
  },
  {
    name: 'YouTube',
    icon: <AntDesign name="youtube" size={20} color="#FF0000" />,
    options: [
      { label: 'Thumbnail', size: '1280 x 720', icon: '▭' },
      { label: 'Banner', size: '2560 x 1440', icon: '▭' },
      { label: 'Profile Photo', size: '800 x 800', icon: '○' },
    ]
  },
];


const recentOptions = [
  { label: 'Instagram Square', size: '1080 x 1080', icon: '□' },
  { label: 'Instagram Story', size: '1080 x 1920', icon: '▯' },
  { label: 'Facebook Post', size: '1200 x 1500', icon: '▯' },
];


const otherOptions = [
  { label: 'Custom', size: '1920 x 1080', icon: '▭' },
  { label: 'A4', size: '2480 x 3508', icon: '▯' },
  { label: 'Letter', size: '2550 x 3300', icon: '▯' },
  { label: 'Square 1:1', size: '2000 x 2000', icon: '□' },
  { label: '16:9', size: '1920 x 1080', icon: '▭' },
  { label: '4:3', size: '1600 x 1200', icon: '▭' },
];


export default function CanvasSizeModal({
  visible,
  onClose,
  mode = 'manual',
  enabledOptions = null,
  smartCreationImageUri = null,
  onSizeSelected = null
}: CanvasSizeModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [activeTab, setActiveTab] = useState<TabType>('recent');
  const router = useRouter();
  const { setCanvasData } = useCanvas();
  const { setEditorMode } = useEditor();
  const { setCameraImage } = useCameraFlow();


  const handleSelectSize = (label: string, size: string) => {
    // Set canvas data with the current mode
    setCanvasData(label, size, mode);

    // Set the editor mode based on the passed mode
    setEditorMode(mode);

    // If smart creation image is provided, set it as camera image
    if (smartCreationImageUri) {
      setCameraImage(smartCreationImageUri);
    }

    // If onSizeSelected callback is provided, call it first, then close
    if (onSizeSelected) {
      onSizeSelected(label, size);
      // Close modal after callback
      setTimeout(() => {
        onClose();
      }, 100);
    } else {
      // Default behavior: close modal and navigate to canvas-editor
      onClose();
      setTimeout(() => {
        router.push('/canvas-editor');
      }, 20);
    }
  };


  const renderOptions = (options: any[], showPlatformName = false, platformName = '', platformIcon?: any, tabType: TabType = 'recent') => {
    // Determine if this option should be enabled
    // enabledOptions format: [recentIndex, otherIndex] for smart creation
    // For Recent tab: check if index matches enabledOptions[0]
    // For Other tab: check if index matches enabledOptions[1]
    const isOptionEnabled = (index: number) => {
      // If enabledOptions is null or undefined, all options are enabled
      if (!enabledOptions) {
        return true;
      }
      // If enabledOptions is an empty array, all options are enabled
      if (Array.isArray(enabledOptions) && enabledOptions.length === 0) {
        return true;
      }
      // If enabledOptions is provided with specific indices
      if (tabType === 'recent' && enabledOptions[0] !== undefined) {
        return index === enabledOptions[0];
      }
      if (tabType === 'other' && enabledOptions[1] !== undefined) {
        return index === enabledOptions[1];
      }
      // For social tab, if enabledOptions is explicitly set with values, disable all
      // Otherwise, enable all
      if (tabType === 'social') {
        // Only disable if enabledOptions has actual values (not null/empty)
        if (Array.isArray(enabledOptions) && enabledOptions.length > 0) {
          return false;
        }
        return true;
      }
      return true;
    };

    return (
      <View>
        {showPlatformName && (
          <View style={styles.platformHeader}>
            <View style={styles.platformIconContainer}>
              {platformIcon}
            </View>
            <Text style={[styles.platformName, isDarkMode ? styles.textDark : styles.textLight]}>
              {platformName}
            </Text>
          </View>
        )}
        {options.map((item, index) => {
          const enabled = isOptionEnabled(index);
          return (
            <TouchableOpacity
              key={index}
              style={[
                styles.optionItem,
                isDarkMode ? styles.optionItemDark : styles.optionItemLight,
                !enabled && styles.optionItemDisabled,
              ]}
              onPress={() => enabled && handleSelectSize(item.label, item.size)}
              activeOpacity={enabled ? 0.7 : 1}
              disabled={!enabled}
            >
              <View style={styles.optionLeft}>
                <View style={styles.optionIconContainer}>
                  <Text style={styles.iconShape}>{item.icon}</Text>
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionLabel, isDarkMode ? styles.textDark : styles.textLight]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.optionSize, isDarkMode ? styles.textSecondaryDark : styles.textSecondaryLight]}>
                    {item.size}
                  </Text>
                </View>
              </View>
              <MaterialIcons name="more-vert" size={20} color={enabled ? (isDarkMode ? '#666' : '#999') : (isDarkMode ? '#333' : '#ccc')} />
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };


  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdropTouchable}
          activeOpacity={1}
          onPress={onClose}
        />


        <View style={[
          styles.modalContainer,
          isDarkMode ? styles.modalContainerDark : styles.modalContainerLight
        ]}>
          <View style={styles.header}>
            <Text style={[styles.title, isDarkMode ? styles.textDark : styles.textLight]}>
              Create new canvas
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <MaterialIcons name="close" size={24} color={isDarkMode ? '#ffffff' : '#1a1a1a'} />
            </TouchableOpacity>
          </View>


          <View style={styles.tabsContainer}>
            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'recent' && (isDarkMode ? styles.tabActiveDark : styles.tabActiveLight)
              ]}
              onPress={() => setActiveTab('recent')}
            >
              <Text style={[
                styles.tabText,
                activeTab === 'recent'
                  ? (isDarkMode ? styles.tabTextActiveDark : styles.tabTextActiveLight)
                  : (isDarkMode ? styles.tabTextInactiveDark : styles.tabTextInactiveLight)
              ]}>
                Recent
              </Text>
            </TouchableOpacity>


            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'social' && (isDarkMode ? styles.tabActiveDark : styles.tabActiveLight)
              ]}
              onPress={() => setActiveTab('social')}
            >
              <Text style={[
                styles.tabText,
                activeTab === 'social'
                  ? (isDarkMode ? styles.tabTextActiveDark : styles.tabTextActiveLight)
                  : (isDarkMode ? styles.tabTextInactiveDark : styles.tabTextInactiveLight)
              ]}>
                Social
              </Text>
            </TouchableOpacity>


            <TouchableOpacity
              style={[
                styles.tab,
                activeTab === 'other' && (isDarkMode ? styles.tabActiveDark : styles.tabActiveLight)
              ]}
              onPress={() => setActiveTab('other')}
            >
              <Text style={[
                styles.tabText,
                activeTab === 'other'
                  ? (isDarkMode ? styles.tabTextActiveDark : styles.tabTextActiveLight)
                  : (isDarkMode ? styles.tabTextInactiveDark : styles.tabTextInactiveLight)
              ]}>
                Other
              </Text>
            </TouchableOpacity>
          </View>


          <ScrollView style={styles.contentContainer} showsVerticalScrollIndicator={false}>
            {activeTab === 'recent' && renderOptions(recentOptions, false, '', undefined, 'recent')}


            {activeTab === 'social' && (
              <View>
                {socialPlatforms.map((platform, idx) => (
                  <View key={idx}>
                    {renderOptions(platform.options, true, platform.name, platform.icon, 'social')}
                  </View>
                ))}
              </View>
            )}


            {activeTab === 'other' && renderOptions(otherOptions, false, '', undefined, 'other')}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}


const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  backdropTouchable: {
    flex: 1,
  },
  modalContainer: {
    height: height * 0.4, // decreased by 20%
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 20,
  },
  modalContainerLight: {
    backgroundColor: '#ffffff',
  },
  modalContainerDark: {
    backgroundColor: '#1a1a1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 15,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  tabActiveLight: {
    backgroundColor: '#31a8ff',
  },
  tabActiveDark: {
    backgroundColor: '#31a8ff',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  tabTextActiveLight: {
    color: '#ffffff',
  },
  tabTextActiveDark: {
    color: '#ffffff',
  },
  tabTextInactiveLight: {
    color: '#666666',
  },
  tabTextInactiveDark: {
    color: '#999999',
  },
  contentContainer: {
    paddingHorizontal: 20,
    flex: 1,
  },
  platformHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 12,
  },
  platformIconContainer: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformName: {
    fontSize: 15,
    fontWeight: '600',
    paddingLeft: 5,
  },
  optionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  optionItemLight: {
    backgroundColor: '#f5f5f5',
  },
  optionItemDark: {
    backgroundColor: '#2a2a2a',
  },
  optionItemDisabled: {
    opacity: 0.4,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionIconContainer: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconShape: {
    fontSize: 20,
    color: '#888',
  },
  optionTextContainer: {
    flex: 1,
    paddingLeft: 10,
  },
  textLight: {
    color: '#1a1a1a',
  },
  textDark: {
    color: '#ffffff',
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 2,
  },
  optionSize: {
    fontSize: 12,
  },
  textSecondaryLight: {
    color: '#666666',
  },
  textSecondaryDark: {
    color: '#999999',
  },
});
