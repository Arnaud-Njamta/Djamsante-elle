// Un dossier thématique du magazine : couverture, présentation, lectures dans l'ordre.
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { dossierById, magazineById } from '../../content/magazine';
import { fill } from '../../i18n/index.ts';
import { useSession } from '../../state/session';
import { Note, Screen, TopBar, Txt } from '../../ui/components';
import { Cover } from '../../ui/Cover';
import { useLayout } from '../../ui/layout';
import { MagCard } from '../../ui/MagCard';
import { EmptyState } from '../../ui/states';
import { editorial, font } from '../../ui/theme';

export default function DossierScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, palette: p } = useSession();
  const L = useLayout();
  const m = t.social.magazine;
  const d = dossierById(id ?? '');
  const header = <TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />;
  if (!d)
    return (
      <Screen header={header}>
        <EmptyState emoji="📰" title={t.social.detail.introuvable} />
      </Screen>
    );
  const items = d.items.map((x) => magazineById(x)).filter((x) => !!x);
  return (
    <Screen header={header}>
      <Cover cover={d.cover} height={L.tablet ? 300 : 220} radius={28} artSize={L.tablet ? 240 : 170} />
      <Txt variant="eyebrow">
        {m.formats.dossier} · {fill(m.articlesN, { n: items.length })}
      </Txt>
      <Text accessibilityRole="header" style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 44 : 32, lineHeight: L.tablet ? 50 : 38, color: p.ink }}>
        {d.titre}
      </Text>
      <Txt variant="muted" style={{ fontSize: Math.round(18 * L.scale), lineHeight: Math.round(27 * L.scale) }}>
        {d.chapo}
      </Txt>
      {items.map((x, i) => (
        <View key={x.id} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Text style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 44 : 34, color: p.line, width: L.tablet ? 48 : 36, textAlign: 'center' }}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <MagCard item={x} layout="row" />
          </View>
        </View>
      ))}
      <Note icon="info">{m.relecture}</Note>
      <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted }}>{t.common.remplacePas}</Text>
    </Screen>
  );
}
