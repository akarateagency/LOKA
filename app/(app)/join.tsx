import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { previewGroupByCode } from '@/services/groups';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/Button';
import { radii, spacing, fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function JoinGroupScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const resolveAndNavigate = async (rawCode: string) => {
    const inviteCode = rawCode.trim().toUpperCase();
    if (inviteCode.length !== 6) return;
    setBusy(true);
    try {
      const group = await previewGroupByCode(inviteCode);
      if (!group) {
        Alert.alert('Code invalide', "Ce code d'invitation ne correspond à aucun groupe.");
        return;
      }
      router.push(`/(app)/consent/${group.id}?code=${inviteCode}`);
    } catch (e: any) {
      Alert.alert('Erreur', e.message);
    } finally {
      setBusy(false);
    }
  };

  const onScan = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    setScanning(true);
  };

  if (scanning) {
    return (
      <View style={{ flex: 1, backgroundColor: 'black' }}>
        <CameraView
          style={{ flex: 1 }}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            setScanning(false);
            const match = data.match(/code=([A-Z0-9]{6})/i);
            resolveAndNavigate(match ? match[1] : data);
          }}
        />
        <Pressable style={styles.cancelScan} onPress={() => setScanning(false)}>
          <Text style={styles.cancelScanText}>Annuler</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <Text style={styles.title}>Rejoindre un groupe</Text>

      <TextInput
        style={styles.input}
        placeholder="Code à 6 caractères"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="characters"
        maxLength={6}
        value={code}
        onChangeText={setCode}
      />

      <Button
        title="Continuer"
        onPress={() => resolveAndNavigate(code)}
        loading={busy}
        disabled={code.length !== 6}
      />

      <Pressable style={styles.scanButton} onPress={onScan}>
        <Text style={styles.scanButtonText}>Scanner un QR code</Text>
      </Pressable>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.backgroundTop, padding: spacing.lg },
    title: { fontFamily: fonts.display, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.lg },
    input: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
      color: colors.textPrimary,
      fontFamily: fonts.body,
      letterSpacing: 4,
      fontSize: 18,
      textAlign: 'center',
      marginBottom: spacing.md,
    },
    submit: {
      backgroundColor: colors.live,
      borderRadius: radii.md,
      padding: spacing.md,
      alignItems: 'center',
    },
    submitText: { fontFamily: fonts.bodyMedium, color: colors.onLive, fontSize: 16 },
    scanButton: { alignItems: 'center', marginTop: spacing.lg },
    scanButtonText: { fontFamily: fonts.bodyMedium, color: colors.live, fontSize: 15 },
    cancelScan: {
      position: 'absolute',
      bottom: spacing.xl,
      alignSelf: 'center',
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radii.pill,
    },
    cancelScanText: { color: colors.textPrimary, fontFamily: fonts.bodyMedium },
  });
}
