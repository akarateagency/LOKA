import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signInWithEmail, signUpWithEmail, signInWithGoogle, signInAsGuest } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/Button';
import { radii, spacing, fonts } from '@/theme/tokens';
import type { ThemeColors } from '@/theme/tokens';

export default function LoginScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const { error } =
        mode === 'signin'
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(email, password, name, phone);
      if (error) Alert.alert('Erreur', error.message);
    } finally {
      setBusy(false);
    }
  };

  const submitGoogle = async () => {
    setBusy(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) Alert.alert('Erreur', error.message);
    } finally {
      setBusy(false);
    }
  };

  const submitGuest = async () => {
    setBusy(true);
    try {
      const { error } = await signInAsGuest(name);
      if (error) Alert.alert('Erreur', error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top','bottom']}>
      <Text style={styles.title}>Loka</Text>
      <Text style={styles.tagline}>Localiser. Protéger. Connecter.</Text>
      <Text style={styles.subtitle}>
        {mode === 'signin' ? 'Connecte-toi' : 'Crée ton compte'}
      </Text>

      {mode === 'signup' && (
        <TextInput
          style={styles.input}
          placeholder="Prénom"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
        />
      )}
      {mode === 'signup' && (
        <TextInput
          style={styles.input}
          placeholder="Numéro de téléphone"
          placeholderTextColor={colors.textMuted}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />
      )}
      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        placeholder="Mot de passe"
        placeholderTextColor={colors.textMuted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Button
        title={mode === 'signin' ? 'Se connecter' : "S'inscrire"}
        onPress={submit}
        loading={busy}
        style={{ marginTop: spacing.sm }}
      />

      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        <Text style={styles.dividerText}>ou</Text>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      </View>

      <Button
        title="Continuer avec Google"
        onPress={submitGoogle}
        variant="secondary"
        loading={busy}
      />

      {mode === 'signin' && (
        <>
          <TextInput
            style={[styles.input, { marginTop: spacing.sm }]}
            placeholder="Prénom (facultatif)"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />
          <Button title="Entrer sans compte" onPress={submitGuest} variant="secondary" loading={busy} />
        </>
      )}

      <Pressable onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
        <Text style={styles.switchText}>
          {mode === 'signin' ? "Pas de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.backgroundTop,
      padding: spacing.lg,
      justifyContent: 'center',
      gap: spacing.sm,
    },
    title: {
      fontFamily: fonts.display,
      fontSize: 40,
      color: colors.live,
      marginBottom: spacing.xs,
    },
    subtitle: {
      fontFamily: fonts.body,
      fontSize: 16,
      color: colors.textSecondary,
      marginBottom: spacing.lg,
    },
    tagline: {
      fontFamily: fonts.bodyMedium,
      fontSize: 12,
      color: colors.textMuted,
      letterSpacing: 1.5,
      textTransform: 'uppercase',
      marginBottom: spacing.md,
    },
    input: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radii.md,
      padding: spacing.md,
      color: colors.textPrimary,
      fontFamily: fonts.body,
      marginBottom: spacing.sm,
    },
    switchText: {
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.md,
      fontFamily: fonts.body,
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginVertical: spacing.md,
    },
    dividerLine: { flex: 1, height: 1 },
    dividerText: { fontFamily: fonts.body, color: colors.textMuted, fontSize: 12 },
  });
}
