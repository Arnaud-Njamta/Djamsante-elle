// Écran de verrouillage : couvre l'application au retour d'arrière-plan et après 2 minutes d'inactivité.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AutoLock } from '../security/autoLock.ts';
import { PinGuard } from '../security/pinGuard.ts';
import { deviceRandom } from '../platform/random.ts';
import { deviceSecretStore } from '../platform/secureStore.ts';
import { colors } from './theme';

export const pinGuard = new PinGuard(deviceSecretStore, deviceRandom);

function formatWait(ms: number) {
  const s = Math.ceil(ms / 1000);
  return s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`;
}

export function LockGate({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(false);
  const [reason, setReason] = useState<string>('');
  const autoLock = useMemo(() => {
    const l = new AutoLock((r) => {
      setReason(r === 'background' ? 'Verrouillée en quittant l’application.' : 'Verrouillée après 2 minutes sans activité.');
      setLocked(true);
    });
    return l;
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => autoLock.appStateChanged(s));
    const timer = setInterval(() => autoLock.tick(), 5_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [autoLock]);

  return (
    <View style={styles.fill} onTouchStart={() => autoLock.activity()}>
      {locked ? (
        <LockScreen
          reason={reason}
          onUnlocked={() => {
            autoLock.unlock();
            setLocked(false);
          }}
        />
      ) : (
        children
      )}
    </View>
  );
}

function LockScreen({ reason, onUnlocked }: { reason: string; onUnlocked: () => void }) {
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [hasPin, setHasPin] = useState<boolean | null>(null);

  useEffect(() => {
    pinGuard.hasPin().then(setHasPin);
  }, []);

  const submit = async () => {
    setBusy(true);
    const started = Date.now();
    const r = await pinGuard.unlock(pin);
    const ms = Date.now() - started;
    setBusy(false);
    setPin('');
    if (r.status === 'ok') return onUnlocked();
    if (r.status === 'locked') setMessage(`Trop d’essais. Réessayez dans ${formatWait(r.waitMs)}.`);
    else if (r.status === 'wrong')
      setMessage(
        `Code incorrect (${r.failures} erreur${r.failures > 1 ? 's' : ''}, vérification ${ms} ms).` +
          (r.waitMs > 0 ? ` Prochain essai dans ${formatWait(r.waitMs)}.` : ''),
      );
    else setMessage('Aucun code défini.');
  };

  return (
    <View style={[styles.fill, styles.lock]}>
      <Text style={styles.title} accessibilityRole="header">
        Application verrouillée
      </Text>
      <Text style={styles.muted}>{reason}</Text>
      {hasPin === null ? (
        <ActivityIndicator color={colors.primary} />
      ) : hasPin ? (
        <>
          <TextInput
            value={pin}
            onChangeText={setPin}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={8}
            autoFocus
            accessibilityLabel="Code secret"
            style={styles.input}
            onSubmitEditing={submit}
          />
          <Pressable style={styles.button} onPress={submit} disabled={busy || pin.length < 4} accessibilityRole="button">
            {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.buttonText}>Déverrouiller</Text>}
          </Pressable>
          {message ? (
            <Text style={styles.message} accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
        </>
      ) : (
        <>
          <Text style={styles.muted}>Aucun code n’est défini : ce verrou de démonstration s’ouvre d’un geste.</Text>
          <Pressable style={styles.button} onPress={onUnlocked} accessibilityRole="button">
            <Text style={styles.buttonText}>Ouvrir</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lock: { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  muted: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  input: {
    width: 200,
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  button: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 28, minWidth: 200, alignItems: 'center' },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '600' },
  message: { color: colors.fail, fontSize: 15, textAlign: 'center' },
});
