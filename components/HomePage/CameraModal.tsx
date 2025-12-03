import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, Image as RNImage, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';

interface CameraModalProps {
    visible: boolean;
    onClose: () => void;
    onSelect: (uri: string) => void;
}

export default function CameraModal({ visible, onClose, onSelect }: CameraModalProps) {
    const cameraRef = useRef<any>(null);
    const [photoUri, setPhotoUri] = useState<string | null>(null);
    const [facing, setFacing] = useState<CameraType>('back');
    const [torchOn, setTorchOn] = useState<boolean>(false);
    const [permission, requestPermission] = useCameraPermissions();

    // Add needed hooks
    useEffect(() => {
        // Turn off torch when switching to front camera (most devices don't support torch on front)
        if (facing === 'front') setTorchOn(false);
    }, [facing]);
    const { setCanvasData } = useCanvas();
    const { setCameraImage } = useCameraFlow();
    const router = useRouter();

    const takePhoto = async () => {
        if (cameraRef.current) {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 1,
                skipProcessing: false,
            });
            setPhotoUri(photo.uri);
            // turn off torch after capture
            setTorchOn(false);
        }
    };

    // -- If you want to allow picking from gallery from camera modal
    async function openImagePicker() {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 1,
        });

        if (!result.canceled) {
            const uri = result.assets[0].uri;
            // Get image size before navigating
            RNImage.getSize(uri, (width, height) => {
                setCanvasData('Image', `${width} x ${height}`, 'ai');
                setCameraImage(uri);
                setPhotoUri(null);
                onSelect(uri); // optionally, to close modal and propagate
            });
        }
    }

    // When user selects/accepts the taken photo
    const handleSelect = (uri: string) => {
        RNImage.getSize(uri, (width, height) => {
            setCanvasData('Image', `${width} x ${height}`, 'ai');
            setCameraImage(uri);
            setPhotoUri(null);
            onSelect(uri); // propagate to parent, e.g. to close modal
        });
    };

    const handleClose = () => {
        setPhotoUri(null);
        setTorchOn(false);
        onClose();
    };

    useEffect(() => {
        if (!visible) {
            setPhotoUri(null);
            setTorchOn(false);
        }
    }, [visible]);

    if (!visible) return null;
    if (!permission) return <View />;
    if (!permission.granted) {
        return (
            <Modal visible={visible} transparent>
                <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ color: '#fff', marginBottom: 14 }}>We need your permission to show the camera</Text>
                    <TouchableOpacity onPress={requestPermission} style={styles.permissionBtn}>
                        <Text style={{ color: '#fff', fontSize: 17, fontWeight: 'bold' }}>Grant permission</Text>
                    </TouchableOpacity>
                </View>
            </Modal>
        );
    }

    return (
        <Modal visible={visible} transparent>
            <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }} edges={['top']}>
                {!photoUri ? (
                    <>
                        <CameraView
                            style={{ flex: 1 }}
                            ref={cameraRef}
                            facing={facing}
                            enableTorch={torchOn}
                        />

                        {/* Top-right torch toggle */}
                        <TouchableOpacity
                            onPress={() => setTorchOn(prev => !prev)}
                            style={[styles.topRightBtn, torchOn ? styles.topRightBtnActive : null]}
                            accessibilityLabel={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
                        >
                            <MaterialIcons name={torchOn ? 'flash-on' : 'flash-off'} size={22} color={torchOn ? '#ffd54f' : '#fff'} />
                        </TouchableOpacity>

                        <View style={styles.cameraControls}>
                            <TouchableOpacity onPress={handleClose} style={styles.roundBtn}>
                                <MaterialIcons name="close" size={32} color="#fff" />
                            </TouchableOpacity>

                            <TouchableOpacity onPress={takePhoto} style={styles.captureBtn}>
                                <MaterialIcons name="camera-alt" size={40} color="#fff" />
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => setFacing((prev) => (prev === 'back' ? 'front' : 'back'))}
                                style={styles.roundBtn}
                            >
                                <MaterialIcons name="flip-camera-ios" size={32} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    </>
                ) : (
                    <>
                        <Image source={{ uri: photoUri }} style={{ flex: 1 }} resizeMode="cover" />
                        <View style={styles.previewControls}>
                            <TouchableOpacity onPress={() => setPhotoUri(null)} style={styles.roundBtn}>
                                <MaterialCommunityIcons name="camera-retake" size={32} color="#fff" />
                                <Text style={styles.btnText}>Retake</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={handleClose} style={styles.roundBtn}>
                                <MaterialIcons name="close" size={32} color="#fff" />
                                <Text style={styles.btnText}>Close</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => photoUri && handleSelect(photoUri)} style={styles.roundBtn}>
                                <MaterialIcons name="check" size={32} color="#fff" />
                                <Text style={styles.btnText}>Select</Text>
                            </TouchableOpacity>
                        </View>
                    </>
                )}
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    cameraControls: {
        position: 'absolute',
        bottom: 40,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 36,
        zIndex: 2,
    },
    roundBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(32,32,32,0.7)',
        borderRadius: 100,
        padding: 10,
        marginHorizontal: 10,
        minWidth: 45,
        minHeight: 45,
    },
    captureBtn: {
        backgroundColor: '#fff',
        borderRadius: 36,
        width: 72,
        height: 72,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: '#363B4E',
        marginHorizontal: 4,
    },
    previewControls: {
        position: 'absolute',
        bottom: 44,
        left: 0, right: 0,
        flexDirection: 'row',
        justifyContent: 'space-evenly',
        alignItems: 'center',
        zIndex: 2,
    },
    btnText: {
        color: '#fff',
        fontSize: 13,
        fontWeight: "600",
        marginTop: 2,
        letterSpacing: 0.3,
    },
    permissionBtn: {
        backgroundColor: '#31a8ff',
        paddingHorizontal: 18,
        paddingVertical: 11,
        borderRadius: 9,
    }
    ,
    topRightBtn: {
        position: 'absolute',
        top: 36,
        right: 18,
        backgroundColor: 'rgba(32,32,32,0.6)',
        padding: 8,
        borderRadius: 18,
        zIndex: 5,
        justifyContent: 'center',
        alignItems: 'center',
    },
    topRightBtnActive: {
        backgroundColor: 'rgba(255,215,79,0.15)',
        borderWidth: 1,
        borderColor: '#ffd54f',
    }
});
