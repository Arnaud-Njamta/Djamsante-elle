// Lecture d'un article des Actualités (M13) : espace public, sans code, mise en page de magazine.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { community, type Publication } from '../../community/api.ts';
import { fill } from '../../i18n/index.ts';
import { useSession } from '../../state/session';
import { Note, Pill, Screen, TopBar, Txt } from '../../ui/components';
import { useLayout } from '../../ui/layout';
import { AuthorLine } from '../../ui/PostCard';

export default function Actualite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, palette: p } = useSession();
  const L = useLayout();
  const [a, setA] = useState<Publication | null>(null);
  useEffect(() => {
    if (id) community.get(id).then((x) => setA(x && x.type === 'article' && x.statut === 'publie' ? x : null));
  }, [id]);
  if (!a) return null;
  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pill label={t.communaute.rubriques[a.rubrique]} tone="mint" />
        {a.demo ? <Pill label={t.actualites.exemple} /> : null}
      </View>
      <Txt variant="big">{a.titre}</Txt>
      <AuthorLine a={a.auteur} date={a.date} extra={fill(t.apprendre.lecture, { n: a.minutes ?? 2 })} />
      <View style={{ height: 1, backgroundColor: p.line }} />
      {a.texte.split('\n').filter(Boolean).map((para, i) => (
        <Txt key={i} style={{ fontSize: Math.round(18 * L.scale), lineHeight: Math.round(29 * L.scale) }}>
          {para}
        </Txt>
      ))}
      <Note icon="info">{t.common.remplacePas}</Note>
    </Screen>
  );
}
