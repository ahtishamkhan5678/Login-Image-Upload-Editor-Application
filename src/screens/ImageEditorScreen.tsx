import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  Alert, 
  Modal, 
  TextInput,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Platform,
  FlatList,
  TouchableWithoutFeedback
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Device from 'expo-device';
import { captureRef } from 'react-native-view-shot';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../theme';
import { DraggableItem } from '../components/DraggableItem';
import { Button } from '../components/Button';
import { 
  ImageIcon, 
  Type, 
  Upload, 
  RotateCcw,
  X,
  Plus,
  Minus,
  Trash2,
  Image as GalleryIcon,
  LogOut,
  Eye,
  Edit2,
  Camera,
  Image as PhotoIcon,
  Sparkles,
  MousePointer2,
  Maximize2
} from 'lucide-react-native';
import { apiService } from '../services/apiService';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STORAGE_KEY = '@filmhook_uploads';

const EMOJIS = ['❤️', '🔥', '😂', '🎬', '✨', '🚀', '💯', '🌈', '😎', '🎉'];

interface OverlayItem {
  id: string;
  type: 'text' | 'emoji';
  content: string;
  color?: string;
  size: number;
}

interface UploadRecord {
  capturedUri: string;
  originalImage: string;
  overlays: OverlayItem[];
}

export const ImageEditorScreen = () => {
  const [image, setImage] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<OverlayItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isTextModalVisible, setIsTextModalVisible] = useState(false);
  const [currentText, setCurrentText] = useState('');
  const [textColor, setTextColor] = useState('#ffffff');
  const [textSize, setTextSize] = useState(24);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedRecords, setUploadedRecords] = useState<UploadRecord[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  
  const viewShotRef = useRef(null);
  const scrollRef = useRef<ScrollView>(null);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  useEffect(() => {
    loadPersistedData();
  }, []);

  const loadPersistedData = async () => {
    try {
      const savedData = await AsyncStorage.getItem(STORAGE_KEY);
      if (savedData) setUploadedRecords(JSON.parse(savedData));
    } catch (error) {
      console.error('Error loading data', error);
    }
  };

  const saveData = async (records: UploadRecord[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (error) {
      console.error('Error saving data', error);
    }
  };

  useEffect(() => {
    if (Platform.OS === 'web') {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (!selectedId) return;
        if (e.key === '+' || e.key === '=') adjustSize(selectedId, 2);
        else if (e.key === '-' || e.key === '_') adjustSize(selectedId, -2);
        else if (e.key === 'Backspace' || e.key === 'Delete') removeOverlay(selectedId);
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [selectedId, overlays]);

  const pickImage = async (useCamera: boolean) => {
    if (useCamera && !Device.isDevice && Platform.OS !== 'web') {
      Alert.alert('Simulator Detected', 'The camera is not available on simulators.', [{ text: 'OK' }]);
      return;
    }
    try {
      const permissionResult = useCamera 
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permissionResult.granted === false) return;
      const result = useCamera 
        ? await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 1, aspect: [1, 1] })
        : await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, quality: 1, aspect: [1, 1] });
      if (!result.canceled) {
        setImage(result.assets[0].uri);
        setOverlays([]);
        setSelectedId(null);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image.');
    }
  };

  const addText = () => {
    if (currentText.trim()) {
      const newItem: OverlayItem = { id: Date.now().toString(), type: 'text', content: currentText, size: textSize, color: textColor };
      setOverlays([...overlays, newItem]);
      setSelectedId(newItem.id);
      setCurrentText('');
      setIsTextModalVisible(false);
      setTextColor('#ffffff');
      setTextSize(24);
    }
  };

  const addEmoji = (emoji: string) => {
    const newItem: OverlayItem = { id: Date.now().toString(), type: 'emoji', content: emoji, size: 40 };
    setOverlays([...overlays, newItem]);
    setSelectedId(newItem.id);
  };

  const adjustSize = (id: string, delta: number) => {
    setOverlays(prev => prev.map(item => item.id === id ? { ...item, size: Math.max(10, Math.min(200, item.size + delta)) } : item));
  };

  const removeOverlay = (id: string) => {
    setOverlays(prev => prev.filter(item => item.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const handleUpload = async () => {
    if (!image) return;
    const currentOverlays = [...overlays];
    const currentImage = image;
    setSelectedId(null);
    try {
      setIsUploading(true);
      setUploadProgress(0);
      await new Promise(resolve => setTimeout(resolve, 100));
      const uri = await captureRef(viewShotRef, { format: 'jpg', quality: 0.8 });
      await apiService.uploadImage(uri, (p) => setUploadProgress(p));
      const newRecord: UploadRecord = { capturedUri: uri, originalImage: currentImage, overlays: currentOverlays };
      const updatedRecords = [newRecord, ...uploadedRecords];
      setUploadedRecords(updatedRecords);
      saveData(updatedRecords);
      Alert.alert('Success', 'Image uploaded successfully!');
    } catch (error: any) {
      Alert.alert('Upload Failed', error.message || 'Could not upload image');
    } finally {
      setIsUploading(false);
    }
  };

  const editFromGrid = (record: UploadRecord) => {
    setImage(record.originalImage);
    setOverlays(record.overlays);
    setSelectedId(null);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const renderUploadedItem = ({ item }: { item: UploadRecord }) => (
    <View style={styles.gridItem}>
      <Image source={{ uri: item.capturedUri }} style={styles.gridImage} />
      <View style={styles.gridOverlay}>
        <TouchableOpacity style={styles.gridAction} onPress={() => setPreviewImage(item.capturedUri)}><Eye size={18} color={theme.colors.white} /></TouchableOpacity>
        <TouchableOpacity style={styles.gridAction} onPress={() => editFromGrid(item)}><Edit2 size={18} color={theme.colors.white} /></TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { setImage(null); setOverlays([]); setSelectedId(null); }} style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Filmhook Editor</Text>
        </TouchableOpacity>
        <View style={styles.headerRight}>
          {image && (
            <TouchableOpacity onPress={() => { setImage(null); setOverlays([]); }} style={styles.resetButton}>
              <RotateCcw size={20} color={theme.colors.textMuted} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => navigation.replace('Login')} style={styles.logoutButton}>
            <LogOut size={20} color={theme.colors.error} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.mainScroll} showsVerticalScrollIndicator={false}>
        {!image ? (
          <View style={styles.homeContainer}>
            {/* Welcome Section */}
            <View style={styles.welcomeSection}>
              <Text style={styles.welcomeTitle}>Hello, Creator!</Text>
              <Text style={styles.welcomeSubtitle}>What are we making today?</Text>
            </View>

            {/* Quick Stats */}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Sparkles size={20} color={theme.colors.primary} />
                <Text style={styles.statValue}>{uploadedRecords.length}</Text>
                <Text style={styles.statLabel}>Creations</Text>
              </View>
              <View style={styles.statCard}>
                <MousePointer2 size={20} color="#10b981" />
                <Text style={styles.statValue}>Drag</Text>
                <Text style={styles.statLabel}>Enabled</Text>
              </View>
              <View style={styles.statCard}>
                <Maximize2 size={20} color="#f59e0b" />
                <Text style={styles.statValue}>Resize</Text>
                <Text style={styles.statLabel}>Ready</Text>
              </View>
            </View>

            {/* Main Action Cards */}
            <View style={styles.actionCards}>
              <TouchableOpacity style={styles.actionCard} onPress={() => pickImage(true)}>
                <View style={[styles.actionIcon, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}>
                  <Camera size={32} color="#ef4444" />
                </View>
                <Text style={styles.actionTitle}>Use Camera</Text>
                <Text style={styles.actionDesc}>Capture a fresh shot</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionCard} onPress={() => pickImage(false)}>
                <View style={[styles.actionIcon, { backgroundColor: 'rgba(99, 102, 241, 0.1)' }]}>
                  <PhotoIcon size={32} color={theme.colors.primary} />
                </View>
                <Text style={styles.actionTitle}>From Gallery</Text>
                <Text style={styles.actionDesc}>Edit existing photos</Text>
              </TouchableOpacity>
            </View>

            {/* Recent Uploads Grid in Home */}
            {uploadedRecords.length > 0 && (
              <View style={styles.historySection}>
                <View style={styles.sectionHeader}><GalleryIcon size={18} color={theme.colors.text} /><Text style={styles.sectionTitle}>Recent Uploads</Text></View>
                <FlatList data={uploadedRecords} renderItem={renderUploadedItem} keyExtractor={(item, index) => index.toString()} numColumns={3} scrollEnabled={false} contentContainerStyle={styles.gridContainer} />
              </View>
            )}
          </View>
        ) : (
          <View style={styles.editorArea}>
            <View style={styles.editorWrapper}>
              <View ref={viewShotRef} style={styles.imageWrapper} collapsable={false}>
                <TouchableWithoutFeedback onPress={() => setSelectedId(null)}>
                  <Image source={{ uri: image }} style={styles.mainImage} />
                </TouchableWithoutFeedback>
                {overlays.map((item) => (
                  <DraggableItem key={item.id} initialX={SCREEN_WIDTH/2 - 50} initialY={100}>
                    <TouchableOpacity onPress={() => setSelectedId(item.id)} activeOpacity={1} style={[styles.overlayContainer, selectedId === item.id ? styles.selectedOverlay : styles.viewModeOverlay]}>
                      <Text style={[styles.overlayText, { fontSize: item.size, color: item.color || theme.colors.white }]}>{item.content}</Text>
                    </TouchableOpacity>
                  </DraggableItem>
                ))}
              </View>
              {selectedId && (
                <View style={styles.selectionControls}>
                  <TouchableOpacity onPress={() => adjustSize(selectedId, -4)} style={styles.controlBtn}><Minus size={20} color={theme.colors.text} /></TouchableOpacity>
                  <Text style={styles.sizeLabel}>Size: {overlays.find(o => o.id === selectedId)?.size}</Text>
                  <TouchableOpacity onPress={() => adjustSize(selectedId, 4)} style={styles.controlBtn}><Plus size={20} color={theme.colors.text} /></TouchableOpacity>
                  <TouchableOpacity onPress={() => removeOverlay(selectedId)} style={[styles.controlBtn, styles.deleteBtn]}><Trash2 size={20} color={theme.colors.error} /></TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {image && (
        <View style={styles.toolbar}>
          <TouchableOpacity style={styles.toolItem} onPress={() => setIsTextModalVisible(true)}><Type size={24} color={theme.colors.text} /><Text style={styles.toolLabel}>Text</Text></TouchableOpacity>
          <View style={styles.emojiScrollContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {EMOJIS.map((emoji) => (
                <TouchableOpacity key={emoji} style={styles.emojiItem} onPress={() => addEmoji(emoji)}><Text style={styles.emojiText}>{emoji}</Text></TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <TouchableOpacity style={[styles.toolItem, styles.uploadButton]} onPress={handleUpload} disabled={isUploading}><Upload size={24} color={theme.colors.white} /><Text style={[styles.toolLabel, { color: theme.colors.white }]}>Upload</Text></TouchableOpacity>
        </View>
      )}

      <Modal visible={!!previewImage} transparent animationType="fade">
        <View style={styles.modalOverlay}><View style={styles.previewContainer}><TouchableOpacity style={styles.closePreview} onPress={() => setPreviewImage(null)}><X size={32} color={theme.colors.white} /></TouchableOpacity>{previewImage && <Image source={{ uri: previewImage }} style={styles.fullPreviewImage} />}</View></View>
      </Modal>

      <Modal visible={isTextModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Add Text</Text><TouchableOpacity onPress={() => setIsTextModalVisible(false)}><X size={24} color={theme.colors.text} /></TouchableOpacity></View>
            <TextInput style={styles.textInput} placeholder="Enter your text here..." placeholderTextColor={theme.colors.textMuted} value={currentText} onChangeText={setCurrentText} autoFocus multiline />
            <Text style={styles.modalSubTitle}>Color</Text>
            <View style={styles.colorPicker}>{['#ffffff', '#000000', '#ef4444', '#10b981', '#6366f1', '#f43f5e', '#eab308'].map((color) => (<TouchableOpacity key={color} style={[styles.colorOption, { backgroundColor: color }, textColor === color && styles.selectedOption]} onPress={() => setTextColor(color)} />))}</View>
            <Button title="Add Text" onPress={addText} style={{ marginTop: theme.spacing.lg }} />
          </View>
        </View>
      </Modal>

      <Modal visible={isUploading} transparent>
        <View style={styles.modalOverlay}><View style={styles.progressContainer}><ActivityIndicator size="large" color={theme.colors.primary} /><Text style={styles.progressText}>Uploading... {Math.round(uploadProgress * 100)}%</Text><View style={styles.progressBarBg}><View style={[styles.progressBarFill, { width: `${uploadProgress * 100}%` }]} /></View></View></View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { height: 100, paddingTop: 50, paddingHorizontal: theme.spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.surfaceLight },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  headerTitle: { fontSize: 20, fontWeight: '700', color: theme.colors.text },
  resetButton: { padding: theme.spacing.sm },
  logoutButton: { padding: theme.spacing.sm, backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: theme.borderRadius.md },
  mainScroll: { paddingBottom: 120 },
  homeContainer: { flex: 1, padding: theme.spacing.lg },
  welcomeSection: { marginBottom: theme.spacing.xl, marginTop: theme.spacing.md },
  welcomeTitle: { fontSize: 28, fontWeight: '800', color: theme.colors.text, marginBottom: 4 },
  welcomeSubtitle: { fontSize: 16, color: theme.colors.textMuted },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: theme.spacing.xxl },
  statCard: { backgroundColor: theme.colors.surface, padding: 16, borderRadius: 20, alignItems: 'center', width: (SCREEN_WIDTH - 64) / 3, borderWidth: 1, borderColor: theme.colors.surfaceLight },
  statValue: { fontSize: 18, fontWeight: '700', color: theme.colors.text, marginTop: 8 },
  statLabel: { fontSize: 10, color: theme.colors.textMuted, fontWeight: '600' },
  actionCards: { flexDirection: 'row', gap: theme.spacing.md, marginBottom: theme.spacing.xxl },
  actionCard: { flex: 1, backgroundColor: theme.colors.surface, padding: 20, borderRadius: 24, alignItems: 'center', borderWidth: 1, borderColor: theme.colors.surfaceLight, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 4 },
  actionIcon: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  actionTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.text, marginBottom: 4 },
  actionDesc: { fontSize: 12, color: theme.colors.textMuted, textAlign: 'center' },
  editorArea: { padding: theme.spacing.md, alignItems: 'center' },
  editorWrapper: { width: '100%', alignItems: 'center' },
  imageWrapper: { width: SCREEN_WIDTH - 40, aspectRatio: 1, backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.lg, overflow: 'hidden', position: 'relative' },
  mainImage: { width: '100%', height: '100%', resizeMode: 'contain' },
  overlayContainer: { padding: 4, borderRadius: 4, borderStyle: 'dashed', borderWidth: 1 },
  viewModeOverlay: { borderColor: 'transparent' },
  selectedOverlay: { borderColor: theme.colors.primary, backgroundColor: 'rgba(99, 102, 241, 0.1)' },
  overlayText: { fontWeight: 'bold', textShadowColor: 'rgba(0, 0, 0, 0.75)', textShadowOffset: { width: -1, height: 1 }, textShadowRadius: 10 },
  selectionControls: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, padding: 8, borderRadius: 12, marginTop: 16, gap: 12 },
  controlBtn: { width: 36, height: 36, backgroundColor: theme.colors.surfaceLight, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  deleteBtn: { backgroundColor: 'rgba(239, 68, 68, 0.1)' },
  sizeLabel: { color: theme.colors.text, fontWeight: '600', fontSize: 14, minWidth: 60, textAlign: 'center' },
  toolbar: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 100, backgroundColor: theme.colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: theme.spacing.md, borderTopLeftRadius: theme.borderRadius.xl, borderTopRightRadius: theme.borderRadius.xl },
  toolItem: { alignItems: 'center', justifyContent: 'center', width: 60 },
  toolLabel: { color: theme.colors.textMuted, fontSize: 10, marginTop: 4, fontWeight: '600' },
  emojiScrollContainer: { flex: 1, marginHorizontal: theme.spacing.sm },
  emojiItem: { padding: theme.spacing.sm, justifyContent: 'center', alignItems: 'center' },
  emojiText: { fontSize: 24 },
  uploadButton: { backgroundColor: theme.colors.primary, borderRadius: theme.borderRadius.lg, height: 70, width: 70 },
  historySection: { marginTop: theme.spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  sectionTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
  gridContainer: { gap: 12 },
  gridItem: { flex: 1/3, aspectRatio: 1, padding: 4, position: 'relative' },
  gridImage: { width: '100%', height: '100%', borderRadius: 12, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.surfaceLight },
  gridOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 36, backgroundColor: 'rgba(0,0,0,0.6)', borderBottomLeftRadius: 12, borderBottomRightRadius: 12, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  gridAction: { flex: 1, height: '100%', justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: theme.spacing.lg },
  previewContainer: { width: '100%', height: '80%', justifyContent: 'center', alignItems: 'center' },
  fullPreviewImage: { width: '100%', height: '100%', resizeMode: 'contain' },
  closePreview: { position: 'absolute', top: -40, right: 0, padding: 10, zIndex: 10 },
  modalContent: { backgroundColor: theme.colors.surface, borderRadius: theme.borderRadius.xl, padding: theme.spacing.lg, width: '100%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: theme.spacing.lg },
  modalTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.text },
  textInput: { backgroundColor: theme.colors.surfaceLight, borderRadius: theme.borderRadius.md, color: theme.colors.text, padding: theme.spacing.md, fontSize: 16, minHeight: 80, textAlignVertical: 'top', marginBottom: theme.spacing.md },
  modalSubTitle: { color: theme.colors.text, fontSize: 14, fontWeight: '600', marginBottom: theme.spacing.sm, marginTop: theme.spacing.sm },
  colorPicker: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginBottom: theme.spacing.md },
  colorOption: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: 'transparent' },
  selectedOption: { borderColor: theme.colors.primary },
  progressContainer: { backgroundColor: theme.colors.surface, padding: theme.spacing.xl, borderRadius: theme.borderRadius.xl, alignItems: 'center', width: '100%' },
  progressText: { color: theme.colors.text, fontSize: 16, fontWeight: '600', marginVertical: theme.spacing.md },
  progressBarBg: { width: '100%', height: 8, backgroundColor: theme.colors.surfaceLight, borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: theme.colors.primary },
});
