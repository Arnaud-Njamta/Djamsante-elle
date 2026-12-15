// Actualités (M13) et bibliothèque : espace public, lisible sans code, aucune donnée personnelle lue ni affichée.
// Mise en page de magazine : une, articles de l'équipe et des pros, témoignages validés, bibliothèque.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { community, type Publication } from '../../community/api.ts';
import { NdopPattern } from '../../ui/Illustration';
import { AuthorLine } from '../../ui/PostCard';
import { ARTICLES, THEMES, type Theme } from '../../content/articles';
import { fill } from '../../i18n/index.ts';
import { useSession } from '../../state/session';
import { Feather } from '@expo/vector-icons';
import { Card, Choice, Grid, Pill, Screen, TopBar, Txt, type IconName } from '../../ui/components';
import { Portrait } from '../../ui/Illustration';
import { useLayout } from '../../ui/layout';
import { font, radius } from '../../ui/theme';

const THEME_ICON: Record<Theme, IconName> = { premieres_regles: 'star', cycle: 'refresh-cw', douleurs: 'activity', hygiene: 'droplet', sante: 'heart', bien_etre: 'sun', parent: 'users' };

const norm = (x: string) => x.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export default function Apprendre() {
  const { t, lang, palette: p } = useSession();
  const L = useLayout();
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState<Theme | 'tous'>('tous');
  const list = ARTICLES.filter((a) => a.theme !== 'parent')
    .filter((a) => theme === 'tous' || a.theme === theme)
    .filter((a) => !q.trim() || norm(`${a.titre[lang]} ${a.resume[lang]} ${a.corps[lang].join(' ')}`).includes(norm(q.trim())));
  const themes = (Object.keys(THEMES) as Theme[]).filter((k) => k !== 'parent');
  const [news, setNews] = useState<Publication[]>([]);
  useEffect(() => {
    community.articles().then(setNews).catch(() => {});
  }, []);
  const a = t.actualites;
  const match = (x: Publication) => !q.trim() || norm(`${x.titre ?? ''} ${x.texte}`).includes(norm(q.trim()));
  const une = news.find((x) => x.aLaUne && match(x));
  const equipe = news.filter((x) => x !== une && x.auteur.role !== 'membre' && match(x));
  const temoignages = news.filter((x) => x !== une && x.auteur.role === 'membre' && match(x));
  const excerpt = (x: Publication) => x.texte.split('\n')[0].slice(0, 180);

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} />}>
      <Txt variant="eyebrow">{a.eyebrow}</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>{a.titre}</Txt>
      <Txt variant="muted">{a.sousTitre}</Txt>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={t.apprendre.recherche}
        placeholderTextColor={p.muted}
        accessibilityLabel={t.apprendre.recherche}
        style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, color: p.ink, backgroundColor: p.surface }}
      />

      {une ? (
        <Card onPress={() => router.push(`/actualite/${une.id}`)} label={une.titre} style={{ padding: 0, overflow: 'hidden' }}>
          <LinearGradient colors={[p.heroFrom, p.heroTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: L.tablet ? 32 : 22, gap: 10, minHeight: L.tablet ? 240 : 190, justifyContent: 'flex-end' }}>
            <NdopPattern />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ fontFamily: font.extrabold, fontSize: 12, color: '#5034A3' }}>{a.aLaUne.toUpperCase()}</Text>
              </View>
              {une.demo ? (
                <View style={{ backgroundColor: '#FFFFFF33', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 12, color: '#FFFFFF' }}>{a.exemple}</Text>
                </View>
              ) : null}
            </View>
            <Txt variant={L.tablet ? 'big' : 'title'} color="#FFFFFF">
              {une.titre}
            </Txt>
            <Txt color="#EEE9FF">{excerpt(une)}</Txt>
          </LinearGradient>
          <View style={{ padding: L.tablet ? 24 : 18 }}>
            <AuthorLine a={une.auteur} date={une.date} extra={fill(t.apprendre.lecture, { n: une.minutes ?? 2 })} />
          </View>
        </Card>
      ) : null}

      {equipe.length ? <Txt variant="h2">{a.equipe}</Txt> : null}
      {equipe.length ? (
        <Grid>
          {equipe.map((x) => (
            <Card key={x.id} fill onPress={() => router.push(`/actualite/${x.id}`)} label={x.titre}>
              <Pill label={t.communaute.rubriques[x.rubrique]} tone="mint" />
              <Txt variant="h2">{x.titre}</Txt>
              <Txt variant="muted">{excerpt(x)}</Txt>
              <AuthorLine a={x.auteur} date={x.date} extra={fill(t.apprendre.lecture, { n: x.minutes ?? 2 })} />
            </Card>
          ))}
        </Grid>
      ) : null}

      {temoignages.length ? <Txt variant="h2">{a.temoignages}</Txt> : null}
      {temoignages.map((x) => (
        <Card key={x.id} onPress={() => router.push(`/actualite/${x.id}`)} label={x.titre} style={{ backgroundColor: p.periodSoft, borderColor: p.periodSoft }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: 40, lineHeight: 40, color: p.period }}>“</Text>
          <Txt variant="h2">{x.titre}</Txt>
          <Txt variant="muted">{excerpt(x)}</Txt>
          <AuthorLine a={x.auteur} date={x.date} />
        </Card>
      ))}

      <Txt variant="h2">{a.bibliotheque}</Txt>
      <Choice<Theme | 'tous'> value={theme} onChange={setTheme} options={[{ value: 'tous', label: t.apprendre.tous }, ...themes.map((k) => ({ value: k, label: THEMES[k][lang] }))]} />
      {list.length === 0 ? <Txt variant="muted">{t.apprendre.aucun}</Txt> : null}
      <Grid>
        {list.map((a) => (
          <Card key={a.id} fill onPress={() => router.push(`/article/${a.id}`)} label={a.titre[lang]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center' }}>
                <Feather name={THEME_ICON[a.theme]} size={19} color={p.primary} />
              </View>
              <Pill label={THEMES[a.theme][lang]} tone="mint" />
              <Pill label={fill(t.apprendre.lecture, { n: a.minutes })} />
            </View>
            <Txt variant="h2">{a.titre[lang]}</Txt>
            <Txt variant="muted">{a.resume[lang]}</Txt>
          </Card>
        ))}
      </Grid>
      <Card onPress={() => router.push('/parent')} label={t.apprendre.parent} style={{ backgroundColor: p.periodSoft, borderColor: p.periodSoft }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 1, gap: 8 }}>
            <Pill label={t.apprendre.parent} tone="period" />
            <Txt variant="h2">{t.apprendre.parentSous}</Txt>
          </View>
          <Portrait variant="femme" size={L.tablet ? 110 : 80} bg={p.surface} />
        </View>
      </Card>
    </Screen>
  );
}
