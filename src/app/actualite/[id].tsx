// Témoignage de membre validé par l'équipe éditoriale, lu dans le magazine (M13). Espace public.
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { community } from '../../community/api.ts';
import { fill } from '../../i18n/index.ts';
import { useSession } from '../../state/session';
import { Note, Pill, Screen, TopBar } from '../../ui/components';
import { useLayout } from '../../ui/layout';
import { AuthorLine } from '../../ui/PostCard';
import { EmptyState, ErrorState, SkeletonCard, useRemote } from '../../ui/states';
import { editorial, font } from '../../ui/theme';
import { DemoBanner } from '../../ui/DemoBanner';

export default function Temoignage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, palette: p } = useSession();
  const L = useLayout();
  const r = useRemote(() => (id ? community.get(id, 'adulte') : Promise.resolve(null)), [id]);
  const header = <TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />;
  const a = r.data && r.data.type === 'article' && r.data.statut === 'publie' ? r.data : null;
  if (r.loading && !r.data)
    return (
      <Screen header={header} animate={false}>
        <SkeletonCard lines={6} />
      </Screen>
    );
  if (r.error && !r.data)
    return (
      <Screen header={header}>
      <DemoBanner />
        <ErrorState kind={r.error} onRetry={r.reload} />
      </Screen>
    );
  if (!a)
    return (
      <Screen header={header}>
      <DemoBanner />
        <EmptyState emoji="📰" title={t.social.detail.introuvable} />
      </Screen>
    );
  return (
    <Screen header={header}>
      <DemoBanner />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pill label={t.social.magazine.formats.temoignage} tone="period" />
        {a.demo ? <Pill label={t.social.magazine.exemple} /> : null}
      </View>
      <Text style={{ fontFamily: editorial.bold, fontSize: 64, lineHeight: 60, color: p.period }}>“</Text>
      <Text accessibilityRole="header" style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 42 : 30, lineHeight: L.tablet ? 49 : 36, color: p.ink }}>
        {a.titre}
      </Text>
      <AuthorLine a={a.auteur} date={a.date} extra={fill(t.social.magazine.minutes, { n: a.minutes ?? 2 })} />
      <View style={{ height: 1, backgroundColor: p.line }} />
      {a.texte
        .split('\n')
        .filter(Boolean)
        .map((para, i) => (
          <Text key={i} style={{ fontFamily: font.regular, fontSize: Math.round(18 * L.scale), lineHeight: Math.round(30 * L.scale), color: p.ink }}>
            {para}
          </Text>
        ))}
      <Note icon="info">{t.common.remplacePas}</Note>
    </Screen>
  );
}
