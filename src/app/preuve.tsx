import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { runtimeLabel } from '../platform/runtime.ts';
import Constants from 'expo-constants';
import { runProof, type ProofResult } from '../proof/runProof';

// Écran de développement : couleurs locales, indépendantes du thème.
const colors = {
  background: '#FAF9F7',
  surface: '#FFFFFF',
  primary: '#5034A3',
  onPrimary: '#FFFFFF',
  text: '#241847',
  muted: '#6B6580',
  ok: '#08796F',
  fail: '#A03142',
  info: '#5034A3',
  border: '#E9E5EE',
};

const LABEL: Record<ProofResult['status'], string> = { ok: 'RÉUSSI', echec: 'ÉCHEC', info: 'MESURE' };
const COLOR: Record<ProofResult['status'], string> = { ok: colors.ok, echec: colors.fail, info: colors.info };

function deviceLine() {
  // Modèle et version d'Android seulement : jamais le nom donné au téléphone, qui peut contenir un prénom.
  if (Platform.OS === 'ios') {
    const c = Platform.constants as { systemName?: string; osVersion?: string; interfaceIdiom?: string };
    return `${c.interfaceIdiom === 'pad' ? 'iPad' : 'iPhone'} · ${c.systemName ?? 'iOS'} ${c.osVersion ?? Platform.Version}`;
  }
  const c = Platform.constants as { Brand?: string; Model?: string; Release?: string };
  return `${c.Brand ?? ''} ${c.Model ?? ''} · ${Platform.OS} ${c.Release ?? Platform.Version} (API ${Platform.Version})`.trim();
}

function buildReport(results: ProofResult[]) {
  const lines = [
    'DjamSanté Femme — preuve technique sécurité',
    `Application ${Constants.expoConfig?.version ?? '?'} · ${deviceLine()}`,
    `Exécution : ${runtimeLabel()}`,
    `Date : ${new Date().toISOString()}`,
    '',
    ...results.map((r) => `[${LABEL[r.status]}] ${r.id} — ${r.title} (${r.ms} ms)\n    ${r.detail}`),
  ];
  return lines.join('\n');
}

export default function ProofScreen() {
  // Hors du thème : pas de SafeArea, simple défilement.
  const [results, setResults] = useState<ProofResult[]>([]);
  const [running, setRunning] = useState(false);

  const start = async () => {
    setResults([]);
    setRunning(true);
    try {
      await runProof((r) => setResults((prev) => [...prev, r]));
    } finally {
      setRunning(false);
    }
  };

  const failed = results.filter((r) => r.status === 'echec').length;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.lead}>
        Cette version vérifie sur votre téléphone que les données sont chiffrées, que le code secret résiste aux essais et que
        l’effacement ne laisse rien. Elle n’enregistre aucune donnée personnelle.
      </Text>

      <View style={styles.card}>
        <Text style={styles.h2}>1. Tests automatiques</Text>
        <Pressable style={styles.button} onPress={start} disabled={running} accessibilityRole="button">
          {running ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.buttonText}>Lancer la preuve</Text>}
        </Pressable>
        {results.map((r, i) => (
          <View key={i} style={styles.result}>
            <Text style={[styles.badge, { color: COLOR[r.status] }]}>
              {LABEL[r.status]} · {r.id} · {r.ms} ms
            </Text>
            <Text style={styles.resultTitle}>{r.title}</Text>
            <Text style={styles.muted}>{r.detail}</Text>
          </View>
        ))}
        {!running && results.length > 0 ? (
          <>
            <Text style={[styles.summary, { color: failed ? colors.fail : colors.ok }]}>
              {failed ? `${failed} test(s) en échec.` : 'Tous les tests automatiques ont réussi.'}
            </Text>
            <Pressable style={styles.secondary} onPress={() => Share.share({ message: buildReport(results) })} accessibilityRole="button">
              <Text style={styles.secondaryText}>Partager le rapport</Text>
            </Pressable>
          </>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>2. Vérifications à la main</Text>
        {Platform.OS === 'ios' ? (
          <>
            <Text style={styles.muted}>• Lancez un enregistrement d’écran : l’application doit y apparaître vide.</Text>
            <Text style={styles.muted}>• Ouvrez le sélecteur d’applications : l’aperçu doit être flou.</Text>
          </>
        ) : (
          <>
            <Text style={styles.muted}>• Faites une capture d’écran : elle doit être refusée ou noire.</Text>
            <Text style={styles.muted}>• Ouvrez les applications récentes : l’aperçu doit être masqué.</Text>
          </>
        )}
        <Text style={styles.muted}>• Laissez l’écran 2 minutes sans le toucher : l’application se verrouille.</Text>
        <Text style={styles.muted}>• Relancez l’application et refaites la preuve : SEC-01 doit dire « retrouvée ».</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 16, paddingBottom: 48 },
  lead: { fontSize: 16, color: colors.text, lineHeight: 22 },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: colors.border },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  input: { fontSize: 20, letterSpacing: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, color: colors.text },
  button: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '600' },
  secondary: { borderColor: colors.primary, borderWidth: 1.5, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  secondaryText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  result: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 2 },
  badge: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  resultTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  summary: { fontSize: 15, fontWeight: '700' },
});
