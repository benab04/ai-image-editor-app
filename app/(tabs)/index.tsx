// Import the white image asset as a local URI for canvasUri
import { useUser } from '@clerk/clerk-expo';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useState } from 'react';
import { Animated, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import PosterOpeningModal from '../../components/Canvas/PosterOpeningModal';

import AdobePhotoshootModal from '../../components/HomePage/AdobePhotoshootModal';
import AdobeStockModal from '../../components/HomePage/AdobeStockModal';
import CameraModal from '../../components/HomePage/CameraModal';
import CanvasSizeModal from '../../components/HomePage/CanvasSizeModal';
import CatalogueSourceModal from '../../components/HomePage/CatalogueSourceModal';

import PermissionModal from '../../components/PermissionModal';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useEditor } from '../../contexts/EditorContext';
import { useImage } from '../../contexts/ImageContext';
import whiteImage from '../../components/assets/images/white_image.jpeg';

// Adobe Stock Categories - Complete list with all categories and images
const STOCK_CATEGORIES = [
  {
    name: 'Food',
    images: [
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400',
      'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400',
      'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400',
      'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=400',
      'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400',
      'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=400',
      'https://images.unsplash.com/photo-1565299507177-b0ac66763828?w=400',
      'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=400',
    ],
  },
  {
    name: 'Technology',
    images: [
      'https://images.unsplash.com/photo-1518770660439-4636190af475?w=400',
      'https://images.unsplash.com/photo-1484417894907-623942c8ee29?w=400',
      'https://images.unsplash.com/photo-1542831371-29b0f74f9713?w=400',
      'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=400',
      'https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?w=400',
      'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=400',
      'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=400',
      'https://images.unsplash.com/photo-1531297484001-80022131f5a1?w=400',
    ],
  },
  {
    name: 'Nature',
    images: [
      'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400',
      'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=400',
      'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=400',
      'https://images.unsplash.com/photo-1426604966848-d7adac402bff?w=400',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400',
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=400',
      'https://images.unsplash.com/photo-1511884642898-4c92249e20b6?w=400',
    ],
  },
  {
    name: 'Textures',
    images: [
      'https://images.pexels.com/photos/235985/pexels-photo-235985.jpeg',
      'https://images.pexels.com/photos/1509534/pexels-photo-1509534.jpeg',
      'https://images.pexels.com/photos/172289/pexels-photo-172289.jpeg',
      'https://images.pexels.com/photos/207300/pexels-photo-207300.jpeg',
      'https://images.pexels.com/photos/235525/pexels-photo-235525.jpeg',
      'https://images.pexels.com/photos/2117937/pexels-photo-2117937.jpeg',
      'https://images.pexels.com/photos/317333/pexels-photo-317333.jpeg',
      'https://images.pexels.com/photos/355288/pexels-photo-355288.jpeg',
    ],
  },
  {
    name: 'Portraits',
    images: [
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400',
      'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=400',
      'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400',
      'https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=400',
    ],
  },
  {
    name: 'Objects',
    images: [
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400',
      'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=400',
      'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400',
      'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400',
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400',
      'https://images.unsplash.com/photo-1560343090-f0409e92791a?w=400',
      'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=400',
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400',
    ],
  },
  {
    name: 'Backgrounds',
    images: [
      'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=400',
      'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=400',
      'https://images.unsplash.com/photo-1579546929662-711aa81148cf?w=400',
      'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400',
      'https://images.unsplash.com/photo-1553356084-58ef4a67b2a7?w=400',
      'https://images.unsplash.com/photo-1557683316-973673baf926?w=400',
      'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=400',
      'https://images.pexels.com/photos/1323712/pexels-photo-1323712.jpeg',
    ],
  },
  {
    name: 'Abstract',
    images: [
      'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=400',
      'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=400',
      'https://images.unsplash.com/photo-1557672172-298e090bd0f1?w=400',
      'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=400',
      'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=400',
      'https://images.unsplash.com/photo-1553356084-58ef4a67b2a7?w=400',
      'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400',
      'https://images.unsplash.com/photo-1550859492-d5da9d8e45f3?w=400',
    ],
  },
];

// Detect whether Clerk publishable key is present at module load time.
const _publishableKey =
  (process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY as string | undefined) ||
  (process.env.CLERK_PUBLISHABLE_KEY as string | undefined) ||
  (Constants.expoConfig?.extra as any)?.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  (Constants.expoConfig?.extra as any)?.CLERK_PUBLISHABLE_KEY ||
  (Constants.manifest as any)?.extra?.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  (Constants.manifest as any)?.extra?.CLERK_PUBLISHABLE_KEY ||
  '';
const clerkEnabled = Boolean(_publishableKey);

export default function HomeScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const isLaptopView = screenWidth > 800;

  const { setCanvasData } = useCanvas();
  const { setEditorMode, clearAllState } = useEditor();
  const { setCameraImage } = useCameraFlow();
  const { setSharedImage } = useImage();
  const router = useRouter();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Always call useUser hook - React requires hooks to be called unconditionally
  // This hook requires ClerkProvider to be in the component tree
  // Once EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY is read correctly in _layout.tsx, 
  // ClerkProvider will wrap this component and this hook will work
  const userHook = useUser();
  const isSignedIn = clerkEnabled ? !!userHook.isSignedIn : false;
  const user = clerkEnabled ? userHook.user : null;

  // Close sign-in modal automatically when user signs in
  React.useEffect(() => {
    if (isSignedIn) {
      // Close any open popups/modals when the user signs in so the home
      // screen is visible without navigation.
      setShowSignInModal(false);
      setShowAdobeStockModal(false);
      setShowCamera(false);
      setShowCanvasSizeModal(false);
      setShowPermissionModal(false);
      setShowProfileMenu(false);
    }
  }, [isSignedIn]);
  const [showCanvasSizeModal, setShowCanvasSizeModal] = useState(false);
  const [showPosterModal, setShowPosterModal] = useState(false);
  const [posterReferenceImage, setPosterReferenceImage] = useState<string | null>(null);
  const [posterCanvasUri, setPosterCanvasUri] = useState<string>(whiteImage);
  const [showCanvasOptionsModal, setShowCanvasOptionsModal] = useState(false);
  const [canvasModalMode, setCanvasModalMode] = useState<'manual' | 'ai'>('ai');
  const [canvasSizeModalAction, setCanvasSizeModalAction] = useState<'poster' | 'canvas' | null>(null);
  const [showAdobeStockModal, setShowAdobeStockModal] = useState(false);
  const [showAdobePhotoshootModal, setShowAdobePhotoshootModal] = useState(false);
  const [showCatalogueSourceModal, setShowCatalogueSourceModal] = useState(false);
  const [showMultiImagePicker, setShowMultiImagePicker] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [photoshootMode, setPhotoshootMode] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [localFileCount, setLocalFileCount] = useState(0);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const scaleAnim = React.useRef(new Animated.Value(0.9)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (showSignInModal) {
      // pop-in animation
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, friction: 8 }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
    } else {
      // reset values for next open
      Animated.parallel([
        Animated.timing(opacityAnim, { toValue: 0, duration: 120, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 0.9, duration: 120, useNativeDriver: true }),
      ]).start();
    }
  }, [showSignInModal, scaleAnim, opacityAnim]);

  // Load projects when screen comes into focus
  useFocusEffect(
    useCallback(() => {
    }, [])
  );


  const handleGenerateImage = () => {
    // Clear any previous state
    clearAllState();
    setCanvasModalMode('ai');
    setEditorMode('ai');
    setShowCanvasSizeModal(true);
  };

  const handleAdobeStock = () => {
    setShowAdobeStockModal(true);
  };

  async function checkPermissionAndOpenPhotos() {
    const { status } = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (status === 'granted') {
      openImagePicker();
    } else if (status === 'undetermined') {
      setShowPermissionModal(true);
    } else {
      setShowPermissionModal(true);
    }
  }

  async function handleAllowPermission() {
    setShowPermissionModal(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status === 'granted') {
      openImagePicker();
    }
  }

  function handleDenyPermission() {
    setShowPermissionModal(false);
  }

  async function openImagePicker() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      Image.getSize(uri, (width, height) => {
        // console.log('📸 PhotoPicker - Actual image dimensions:', width, 'x', height);
        // Set mode to 'manual' for imported photos - they shouldn't have blank canvas background
        setCanvasData('Imported Photo', `${width} x ${height}`, 'manual');
        setCameraImage(uri);
        router.push('/canvas-editor');
      });
    }
  }

  async function handleSmartCreation() {
    // First, open image picker to load an image from gallery
    const { status } = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (status === 'granted') {
      openSmartCreationImagePicker();
    } else if (status === 'undetermined') {
      const newStatus = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (newStatus.status === 'granted') {
        openSmartCreationImagePicker();
      }
    } else {
      setShowPermissionModal(true);
    }
  }

  async function openSmartCreationImagePicker() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      // Get image dimensions and automatically load in AI mode
      Image.getSize(uri, (width, height) => {
        // Set canvas data with image dimensions in AI mode
        setCanvasData('Imported Photo', `${width} x ${height}`, 'ai', [0, 1, 3]); // Disable buttons 1, 2, and 4 (Smart Suggestions, Replication, Dashboard)
        setEditorMode('ai');
        setCameraImage(uri);
        router.push('/canvas-editor');
      }, (error) => {
        console.error('Failed to get image size:', error);
        // Fallback to default size if we can't get dimensions
        setCanvasData('Imported Photo', '1080 x 1080', 'ai', [0, 1, 3]);
        setEditorMode('ai');
        setCameraImage(uri);
        router.push('/canvas-editor');
      });
    }
  }

  function handleAdobeCamera() {
    // Open the in-app camera modal and route to the AI editor after capture
    setPhotoshootMode(false);
    setShowCamera(true);
  }

  function handleAdobePhotoshoot() {
    // Open the Adobe Photoshoot modal
    setShowAdobePhotoshootModal(true);
  }

  function handlePhotoshootContinue(shootContext: string) {
    // Close modal and open image picker (upload photos)
    setShowAdobePhotoshootModal(false);
    // Store shoot context if needed for later use
    console.log('📸 Photoshoot context:', shootContext);
    // Open image picker to upload photos
    checkPermissionAndOpenPhotos();
  }

  function handleCatalogue() {
    setShowCatalogueSourceModal(true);
  }

  function handleCatalogueGallery() {
    setShowCatalogueSourceModal(false);
    setShowMultiImagePicker(true);
  }

  function handleCatalogueAdobeStock() {
    setShowCatalogueSourceModal(false);
    // Open Adobe Stock modal with multi-select support
    setShowAdobeStockModal(true);
  }

  // When a previously saved local file is tapped, open it in the editor
  const handleOpenLocalFile = (uri: string) => {
    Image.getSize(uri, (width, height) => {
      setCanvasData('Imported Photo', `${width} x ${height}`, 'manual');
      setCameraImage(uri);
      router.push('/canvas-editor');
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="light" />

      {/* Header with PS logo and top icons */}
      <View style={styles.topBar}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/images/icon.png')}
            style={styles.psLogo}
            resizeMode="contain"
          />
        </View>
        <View style={styles.topRightIcons}>
          <TouchableOpacity
            onPress={() => {
              if (isSignedIn) {
                // Open a small profile menu with sign-out
                setShowProfileMenu(true);
              } else {
                // Open sign-in modal instead of navigating
                setShowSignInModal(true);
              }
            }}
          >
            {/* <View style={styles.profileIcon}>
              <Text style={styles.profileText}>
                {isSignedIn && user ? (
                  // First letter of display name / firstName / username / email
                  (user.firstName || user.username || (user.primaryEmailAddress && user.primaryEmailAddress.emailAddress) || (user.emailAddresses && user.emailAddresses[0]?.emailAddress) || '?')
                    .toString()
                    .charAt(0)
                    .toUpperCase()
                ) : (
                  <Ionicons name="person-add" size={22} color="#ffffff" />
                )}
              </Text>
            </View> */}
          </TouchableOpacity>
        </View>
      </View>



      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Let's get started section */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Let&apos;s get started</Text>
        </View>
        <View style={styles.actionButtons}>
          {/* Create Poster Button */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              clearAllState();
              setPosterReferenceImage(null);
              setCanvasSizeModalAction('poster');
              setPosterCanvasUri(whiteImage); 
              setCanvasModalMode('ai');
              setShowCanvasSizeModal(true);
            }}
          >
            <LinearGradient
              colors={['#1e3c72', '#2a5298']}
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <MaterialIcons name="auto-fix-high" size={32} color="#fff" />
            </LinearGradient>
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '500' }}>Create Poster</Text>
          </TouchableOpacity>
          {/* Poster Opening Modal */}
          <PosterOpeningModal
            visible={showPosterModal}
            onClose={() => setShowPosterModal(false)}
            onSend={(prompt: string, mainImage: string) => {
              // TODO: Implement API call for poster creation
              setShowPosterModal(false);
            }}
            onAddReferenceImage={(uri: string | null) => setPosterReferenceImage(uri)}
            referenceImage={posterReferenceImage}
            canvasUri={posterCanvasUri}
          />

          {/* Canvas Button */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              clearAllState();
              setPosterReferenceImage(null);
              setPosterCanvasUri(whiteImage);
              setShowCanvasOptionsModal(true);
            }}
          >
            <LinearGradient
              colors={['#1e3c72', '#2a5298']}
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <MaterialIcons name="insert-drive-file" size={32} color="#fff" />
            </LinearGradient>
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '500' }}>Canvas</Text>
          </TouchableOpacity>
        </View>

        {/* Adobe Stock Image Buttons */}
        <View style={[styles.stockImagesContainer, { marginTop: 28, paddingHorizontal: 20, flexDirection: 'row', gap: 16, justifyContent: 'center' }]}>
          <TouchableOpacity
            style={styles.stockImageButton}
            onPress={() => {
              // Open first Adobe Stock image directly in canvas
              const stockImageUrl = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400';
              setSharedImage(stockImageUrl);
              setEditorMode('ai');
              router.push('/canvas-editor');
            }}
          >
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200&h=200' }}
              style={styles.stockImageThumbnail}
              resizeMode="cover"
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.stockImageButton}
            onPress={() => {
              // Open second Adobe Stock image directly in canvas
              const stockImageUrl = 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=400';
              setSharedImage(stockImageUrl);
              setEditorMode('ai');
              router.push('/canvas-editor');
            }}
          >
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=200&h=200' }}
              style={styles.stockImageThumbnail}
              resizeMode="cover"
            />
          </TouchableOpacity>
        </View>

        {/* Adobe Stock Section */}
        <View style={[styles.adobeStockSection, isLaptopView && styles.adobeStockSectionCentered]}>
          <Text style={styles.adobeStockHeading}>Adobe Stock</Text>

          {STOCK_CATEGORIES.map((category, categoryIndex) => (
            <View key={categoryIndex} style={styles.categoryContainer}>
              <Text style={styles.categoryName}>{category.name}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.horizontalScroll}
                contentContainerStyle={[styles.horizontalScrollContent, isLaptopView && styles.horizontalScrollContentCentered]}
              >
                {category.images.map((imageUrl, imageIndex) => (
                  <TouchableOpacity
                    key={imageIndex}
                    style={styles.stockImageCard}
                    onPress={() => {
                      setSharedImage(imageUrl);
                      setEditorMode('ai');
                      router.push('/canvas-editor');
                    }}
                    activeOpacity={0.8}
                  >
                    <Image
                      source={{ uri: imageUrl }}
                      style={styles.stockImageCardImage}
                      resizeMode="cover"
                    />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          ))}
        </View>

      </ScrollView>

      {/* Adobe Stock Modal */}
      < AdobeStockModal
        visible={showAdobeStockModal}
        onClose={() => setShowAdobeStockModal(false)
        }
      />

      {/* Adobe Photoshoot Modal */}
      <AdobePhotoshootModal
        visible={showAdobePhotoshootModal}
        onClose={() => setShowAdobePhotoshootModal(false)}
        onContinue={handlePhotoshootContinue}
      />

      {/* Catalogue Source Modal */}
      <CatalogueSourceModal
        visible={showCatalogueSourceModal}
        onClose={() => setShowCatalogueSourceModal(false)}
        onSelectGallery={handleCatalogueGallery}
        onSelectAdobeStock={handleCatalogueAdobeStock}
      />

      {/* AdobeStockModalermission Modal */}
      <PermissionModal
        visible={showPermissionModal}
        onAllow={handleAllowPermission}
        onDeny={handleDenyPermission}
        title="Photos2030 needs permissions for accessing camera. You've already granted permission to another Expo experience. Allow Photos2030 to also use it?"
        message=""
      />

      <CameraModal
        visible={showCamera}
        onClose={() => setShowCamera(false)}
        onSelect={(uri) => {
          // CameraModal already sets canvas data and camera flow state, but ensure navigation
          setCameraImage(uri);
          setShowCamera(false);
          router.push('/canvas-editor');
        }}
      />

      {/* Canvas Options Modal - bottom sheet */}
      <Modal
        visible={showCanvasOptionsModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCanvasOptionsModal(false)}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}
          activeOpacity={1}
          onPress={() => setShowCanvasOptionsModal(false)}
        >
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <TouchableOpacity activeOpacity={1} onPress={(e) => e.stopPropagation()}>
              <View style={{
                backgroundColor: '#232323',
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                padding: 24,
                paddingBottom: 40,
              }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                  <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>Create new</Text>
                  <TouchableOpacity onPress={() => setShowCanvasOptionsModal(false)}>
                    <MaterialIcons name="close" size={26} color="#aaa" />
                  </TouchableOpacity>
                </View>
                {/* Option 1: Create a new canvas */}
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16 }}
                  onPress={() => {
                    setShowCanvasOptionsModal(false);
                    clearAllState();
                    setPosterReferenceImage(null);
                    setPosterCanvasUri(whiteImage); 
                    setCanvasSizeModalAction('canvas');
                    setCanvasModalMode('manual');
                    setTimeout(() => setShowCanvasSizeModal(true), 200);
                  }}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#111', justifyContent: 'center', alignItems: 'center', marginRight: 16, borderWidth: 1, borderColor: '#444' }}>
                    <MaterialIcons name="add" size={26} color="#fff" />
                  </View>
                  <View>
                    <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Create a new canvas</Text>
                    <Text style={{ color: '#aaa', fontSize: 13, marginTop: 2 }}>Start with a blank canvas</Text>
                  </View>
                </TouchableOpacity>
                {/* Option 2: Add from Photos */}
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16 }}
                  onPress={() => {
                    setShowCanvasOptionsModal(false);
                    setTimeout(() => checkPermissionAndOpenPhotos(), 200);
                  }}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#111', justifyContent: 'center', alignItems: 'center', marginRight: 16, borderWidth: 1, borderColor: '#444' }}>
                    <MaterialIcons name="photo-library" size={24} color="#fff" />
                  </View>
                  <View>
                    <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Add from Photos</Text>
                    <Text style={{ color: '#aaa', fontSize: 13, marginTop: 2 }}>Start with an image from your camera roll</Text>
                  </View>
                </TouchableOpacity>
                {/* Option 3: Camera */}
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16 }}
                  onPress={() => {
                    setShowCanvasOptionsModal(false);
                    setTimeout(() => setShowCamera(true), 200);
                  }}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#111', justifyContent: 'center', alignItems: 'center', marginRight: 16, borderWidth: 1, borderColor: '#444' }}>
                    <MaterialIcons name="photo-camera" size={24} color="#fff" />
                  </View>
                  <View>
                    <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Camera</Text>
                    <Text style={{ color: '#aaa', fontSize: 13, marginTop: 2 }}>Capture a new photo with your camera</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* CanvasSizeModal - rendered as a proper modal outside ScrollView */}
      <CanvasSizeModal
        visible={showCanvasSizeModal}
        onClose={() => {
          setShowCanvasSizeModal(false);
          setCanvasSizeModalAction(null);
        }}
        mode={canvasModalMode}
        onSizeSelected={async (label: string, size: string) => {
          const action = canvasSizeModalAction;
          setCanvasSizeModalAction(null);

          if (action === 'poster') {
            // For poster: generate blank canvas and show poster modal
            try {
              const { generateBlankCanvas } = await import('../../utils/imageUtils');
              const blankCanvasUri = await generateBlankCanvas(size);
              setPosterCanvasUri(blankCanvasUri);
              setShowPosterModal(true);
            } catch (error) {
              console.error('Failed to generate blank canvas for poster:', error);
              // Fallback to default white image
              setPosterCanvasUri(whiteImage);
              setShowPosterModal(true);
            }
          } else {
            // For canvas: navigate to canvas-editor which will auto-generate the blank canvas
            setTimeout(() => {
              router.push('/canvas-editor');
            }, 100);
          }
        }}
      />
    </SafeAreaView >
  );
}

const styles = StyleSheet.create({

  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
  },
  actionButton: {
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  adobeStockSection: {
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  adobeStockSectionCentered: {
    alignItems: 'center',
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  adobeStockHeading: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 20,
  },
  categoryContainer: {
    marginBottom: 24,
    width: '100%',
  },
  categoryName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 12,
    paddingLeft: 4,
  },
  horizontalScroll: {
    marginLeft: -4,
  },
  horizontalScrollContent: {
    paddingRight: 20,
    gap: 12,
  },
  horizontalScrollContentCentered: {
    justifyContent: 'center',
  },
  stockImageCard: {
    width: 140,
    height: 180,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#2a2a2a',
    marginRight: 12,
  },
  stockImageCardImage: {
    width: '100%',
    height: '100%',
  },
  actionText: {
    color: '#ffffff',
  },
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  logoContainer: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  psLogo: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  topRightIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  profileIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#31a8ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '600',
    color: '#ffffff',
  },
  signInClose: {
    padding: 6,
  },
  signInCloseText: {
    color: '#ffffff',
    fontSize: 16,
  },
  signInFallback: {
    padding: 16,
    alignItems: 'center',
  },
});