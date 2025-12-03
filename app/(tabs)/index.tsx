import PreviousFiles from '@/components/HomePage/PreviousFiles';
import { useUser } from '@clerk/clerk-expo';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { Animated, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import AdobePhotoshootModal from '../../components/HomePage/AdobePhotoshootModal';
import AdobeStockModal from '../../components/HomePage/AdobeStockModal';
import CameraModal from '../../components/HomePage/CameraModal';
import CanvasSizeModal from '../../components/HomePage/CanvasSizeModal';
import CatalogueSourceModal from '../../components/HomePage/CatalogueSourceModal';
import FloatingPlusButton from '../../components/HomePage/FloatingPlusButton';
import MultiImagePicker from '../../components/HomePage/MultiImagePicker';
import PreviousProjects from '../../components/HomePage/PreviousProjects';
import LoadingScreen from '../../components/LoadingScreen';
import PermissionModal from '../../components/PermissionModal';
import SignInPage from '../../components/authentication/sign-in';
import { SignOutButton } from '../../components/authentication/sign-out-button';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useEditor } from '../../contexts/EditorContext';
import { Project, ProjectService } from '../../services/ProjectService';

// Detect whether Clerk publishable key is present at module load time.
const _publishableKey =
  (process.env.CLERK_PUBLISHABLE_KEY as string | undefined) ||
  (Constants.expoConfig?.extra as any)?.CLERK_PUBLISHABLE_KEY ||
  (Constants.manifest as any)?.extra?.CLERK_PUBLISHABLE_KEY ||
  '';
const clerkEnabled = Boolean(_publishableKey);

export default function HomeScreen() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const colorScheme = useColorScheme();
  const { setCanvasData } = useCanvas();
  const { setEditorMode, clearAllState } = useEditor();
  const { setCameraImage } = useCameraFlow();
  const router = useRouter();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Always call the `useUser` hook unconditionally to comply with React rules.
  const userHook = useUser();
  let isSignedIn = false;
  let user: any = null;
  if (clerkEnabled) {
    isSignedIn = !!userHook.isSignedIn;
    user = userHook.user;
  }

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
  const [canvasModalMode, setCanvasModalMode] = useState<'manual' | 'ai'>('ai');
  const [showAdobeStockModal, setShowAdobeStockModal] = useState(false);
  const [showAdobePhotoshootModal, setShowAdobePhotoshootModal] = useState(false);
  const [showCatalogueSourceModal, setShowCatalogueSourceModal] = useState(false);
  const [showMultiImagePicker, setShowMultiImagePicker] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [photoshootMode, setPhotoshootMode] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [localFileCount, setLocalFileCount] = useState(0);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [showConnectivityStatus, setShowConnectivityStatus] = useState(false);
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

  // Check internet connectivity
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsConnected(state.isConnected);
    });

    return () => unsubscribe();
  }, []);

  // Load projects when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadProjects();
    }, [])
  );

  async function loadProjects() {
    try {
      const savedProjects = await ProjectService.getProjects();
      setProjects(savedProjects);
    } catch (error: any) {
      console.log('Error', 'Failed to load projects: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  }

  const handleDeleteProject = async (projectId: string) => {
    await ProjectService.deleteProject(projectId);
    loadProjects();
  };

  const handleGenerateImage = () => {
    // Clear any previous state
    clearAllState();
    setCanvasModalMode('ai');
    setEditorMode('ai');
    setShowCanvasSizeModal(true);
  };

  const handleNewBlankCanvas = () => {
    // Clear any previous state
    clearAllState();
    setCanvasModalMode('manual');
    setEditorMode('manual');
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

  function handleMultiImagesSelected(images: string[]) {
    // Navigate to catalogue screen with selected images
    const imagesParam = images.join(',');
    router.push(`/catalogue?images=${encodeURIComponent(imagesParam)}`);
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
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />

      {/* Header with PS logo and top icons */}
      <View style={styles.topBar}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/images/photoshop2030logo.png')}
            style={styles.psLogo}
            resizeMode="contain"
          />
        </View>
        <View style={styles.topRightIcons}>
          <TouchableOpacity
            style={styles.cloudSection}
            onPress={() => setShowConnectivityStatus(!showConnectivityStatus)}
          >
            {isConnected !== null && showConnectivityStatus && (
              <Text style={styles.cloudStatusText}>
                {isConnected ? 'Connected to Internet' : 'No Internet Connection'}
              </Text>
            )}
            <Ionicons name="cloud-outline" size={24} color="#ffffff" />
          </TouchableOpacity>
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
            <View style={styles.profileIcon}>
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
            </View>
          </TouchableOpacity>
        </View>
      </View>


      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Let's get started section */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Let&apos;s get started</Text>
        </View>

        <View style={styles.actionButtons}>
          {/* From your photos – keep current Adobe-style icon */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={checkPermissionAndOpenPhotos}
          >
            <LinearGradient
              colors={['rgba(255,255,255,0.22)', 'rgba(0,0,0,1)']} // tweak to taste
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <Ionicons name="image-outline" size={28} color="#ffffff" />
            </LinearGradient>

            <Text style={styles.actionText}>From your{'\n'}photos</Text>
          </TouchableOpacity>

          {/* New blank canvas – outlined doc */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleNewBlankCanvas}
          >
            <LinearGradient
              colors={['rgba(255,255,255,0.22)', 'rgba(0,0,0,1)']} // tweak to taste
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <Ionicons name="document-text-outline" size={28} color="#ffffff" />
            </LinearGradient>
            <Text style={styles.actionText}>New blank{'\n'}canvas</Text>
          </TouchableOpacity>

          {/* Generate an image – outlined sparkles */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleGenerateImage}
          >
            <LinearGradient
              colors={['rgba(255,255,255,0.22)', 'rgba(0,0,0,1)']} // tweak to taste
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <MaterialIcons name="flare" size={28} color="#ffffff" />
            </LinearGradient>
            <Text style={styles.actionText}>Generate{'\n'}an image</Text>
          </TouchableOpacity>

          {/* From Adobe Stock – new icon similar to PSD */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleAdobeStock}
          >
            <LinearGradient
              colors={['rgba(255,255,255,0.22)', 'rgba(0,0,0,1)']} // tweak to taste
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <Ionicons name="aperture-outline" size={28} color="#ffffff" />
            </LinearGradient>
            <Text style={styles.actionText}>From{'\n'}Adobe Stock</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.actionButtons}>
          {/* Smart Creation */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleSmartCreation}
          >
            <LinearGradient
              colors={['rgba(40, 144, 224, 1)', 'rgba(100, 100, 100, 0.5)']}  // tweak to taste
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <MaterialIcons name="auto-awesome" size={32} color="#ffffff" />
            </LinearGradient>
            <Text style={styles.actionText}>Smart{'\n'}Creation</Text>
          </TouchableOpacity>

          {/* Adobe Camera */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleAdobeCamera}
          >
            <LinearGradient
              colors={['rgba(40, 144, 224, 1)', 'rgba(100, 100, 100, 0.5)']} // tweak to taste
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <Ionicons name="camera" size={32} color="#ffffff" />
            </LinearGradient>
            <Text style={styles.actionText}>Adobe{'\n'}Camera</Text>
          </TouchableOpacity>

          {/* Adobe Photoshoot */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleAdobePhotoshoot}
          >
            <LinearGradient
              colors={['rgba(40, 144, 224, 1)', 'rgba(100, 100, 100, 0.5)']}  // tweak to taste
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <MaterialIcons name="videocam" size={32} color="#ffffff" />
            </LinearGradient>
            <Text style={styles.actionText}>Adobe{'\n'}Photoshoot</Text>
          </TouchableOpacity>

          {/* Catalogue */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleCatalogue}
          >
            <LinearGradient
              colors={['rgba(40, 144, 224, 1)', 'rgba(100, 100, 100, 0.5)']} // tweak to taste
              start={{ x: 0.3, y: 0.0 }}
              end={{ x: 0.7, y: 1 }}
              style={styles.iconCircle}
            >
              <Ionicons name="book" size={32} color="#ffffff" />
            </LinearGradient>
            <Text style={styles.actionText}>Catalogue</Text>
          </TouchableOpacity>
        </View>

        {/* Previous Files Section */}
        <View style={styles.projectsSection}>
          {localFileCount > 0 && (
            <Text style={styles.sectionTitle}>Previous Files</Text>
          )}
          <PreviousFiles onLoaded={setLocalFileCount} onSelectFile={handleOpenLocalFile} />
        </View>

        {/* Previous Projects Section */}
        <View style={styles.projectsSection}>
          <Text style={styles.sectionTitle}>Previous Projects</Text>
          {isLoading ? (
            <LoadingScreen />
          ) : (
            <PreviousProjects
              projects={projects}
              onDelete={handleDeleteProject}
              onRefresh={loadProjects}
            />
          )}
        </View>

      </ScrollView>

      {/* Floating Plus Button */}
      <FloatingPlusButton />

      {/* Canvas Size Modal */}
      <CanvasSizeModal
        visible={showCanvasSizeModal}
        onClose={() => setShowCanvasSizeModal(false)}
        mode={canvasModalMode}
      />

      {/* Sign-in Modal (animated pop-in) */}
      <Modal
        visible={showSignInModal}
        transparent
        animationType="none"
        onRequestClose={() => setShowSignInModal(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.signInContainer, { transform: [{ scale: scaleAnim }], opacity: opacityAnim }]}>
            <View style={styles.signInHeader}>
              <Text style={styles.signInTitle}>Sign in</Text>
              <Pressable onPress={() => setShowSignInModal(false)} style={styles.signInClose}>
                <Text style={styles.signInCloseText}>✕</Text>
              </Pressable>
            </View>
            {clerkEnabled ? (
              <SignInPage />
            ) : (
              <View style={styles.signInFallback}>
                <Text style={{ color: '#fff' }}>Authentication is not configured.</Text>
                <Text style={{ color: '#999', marginTop: 8 }}>Set CLERK_PUBLISHABLE_KEY to enable sign-in.</Text>
              </View>
            )}
          </Animated.View>
        </View>
      </Modal>

      {/* Profile menu shown when signed in */}
      <Modal visible={showProfileMenu} transparent animationType="fade" onRequestClose={() => setShowProfileMenu(false)}>
        <View style={{ flex: 1 }}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowProfileMenu(false)} />
          <View style={{ position: 'absolute', top: 60, right: 18, backgroundColor: '#0b0b0d', padding: 10, borderRadius: 10, width: 220, borderWidth: 1, borderColor: 'rgba(255,255,255,0.04)' }}>
            <Text style={{ color: '#fff', fontWeight: '700', marginBottom: 8 }}>{isSignedIn && user ? ((user.firstName || user.username || (user.primaryEmailAddress && user.primaryEmailAddress.emailAddress) || (user.emailAddresses && user.emailAddresses[0]?.emailAddress) || '?').toString()) : 'Account'}</Text>
            <View style={{ height: 6 }} />
            <SignOutButton onSignOut={() => setShowProfileMenu(false)} />
          </View>
        </View>
      </Modal>

      {/* Adobe Stock Modal */}
      <AdobeStockModal
        visible={showAdobeStockModal}
        onClose={() => setShowAdobeStockModal(false)}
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

      {/* Multi Image Picker */}
      <MultiImagePicker
        visible={showMultiImagePicker}
        onClose={() => setShowMultiImagePicker(false)}
        onImagesSelected={handleMultiImagesSelected}
        maxImages={5}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  cloudSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cloudStatusText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '400',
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
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  actionButton: {
    alignItems: 'center',
    flex: 1,
    paddingVertical: 4,
  },
  iconCircle: {
    width: 55,
    height: 55,
    borderRadius: 34.5,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,

    // Core look
    backgroundColor: "rgba(0,0,0,0.85)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",

    // Glow + depth
    shadowColor: "#000",
    shadowOpacity: 0.8,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12, // Android
    overflow: "hidden",
  },
  actionText: {
    color: '#f5f5f5',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
  projectsSection: {
    paddingTop: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  signInContainer: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: '#0f0f0f',
    borderRadius: 12,
    padding: 12,
  },
  signInHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  signInTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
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