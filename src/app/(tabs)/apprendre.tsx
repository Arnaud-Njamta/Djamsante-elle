// Magazine « À découvrir » (M13) : espace public, lisible sans code, aucune donnée personnelle lue ni envoyée.
// Une, dossiers, sélection, infographie, interviews, recommandations, témoignages validés, puis la bibliothèque.
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { community, type Publication } from '../../community/api.ts';
import { ARTICLES, THEMES, type Theme } from '../../content/articles';
import { DOSSIERS, visibleMagazine, type Categorie } from '../../content/magazine';
import { fill } from '../../i18n/index.ts';
import { useSession } from '../../state/session';
import { Card, Grid, Note, Pill, Screen, TopBar, Txt, type IconName } from '../../ui/components';
import { Portrait } from '../../ui/Illustration';
import { Chip, HScroll, SectionTitle } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { DossierCard, MagCard } from '../../ui/MagCard';
import { AuthorLine } from '../../ui/PostCard';
import { PUBLIQUE } from '../../version.ts';
import { editorial, font, radius } from '../../ui/theme';

const THEME_ICON: Record<Theme, IconName> = { premieres_regles: 'star', cycle: 'refresh-cw', douleurs: 'activity', hygiene: 'droplet', sante: 'heart', bien_etre: 'sun', parent: 'users' };
const CATS: Categorie[] = ['cycle', 'sante', 'corps', 'bien_etre', 'conseils', 'societe'];
const norm = (x: string) => x.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export default function Magazine() {
  const { t, lang, palette: p, profil } = useSession();
  const L = useLayout();
  const m = t.social.magazine;
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Categorie | null>(null);
  const [theme, setTheme] = useState<Theme | 'tous'>('tous');
  const [temoignages, setTemoignages] = useState<Publication[]>([]);
  useEffect(() => {
    if (PUBLIQUE) return;
    community.articles().then(setTemoignages).catch(() => {});
  }, []);

  const adulte = profil?.type_profil === 'adulte';
  const items = visibleMagazine(adulte);
  const search = q.trim() ? norm(q.trim()) : '';
  const filtering = !!search || !!cat;
  const results = items.filter((x) => (!cat || x.categorie === cat) && (!search || norm(`${x.titre} ${x.chapo} ${x.blocs.map((b) => JSON.stringify(b)).join(' ')}`).includes(search)));
  const une = items.find((x) => x.une) ?? items[0];
  const selection = items.filter((x) => x.selection && x !== une && x.format !== 'interview');
  const interviews = items.filter((x) => x.format === 'interview');
  const infographie = items.find((x) => x.format === 'infographie');
  const reco = profil
    ? items.filter((x) => x !== une && (profil.type_profil === 'adulte' ? x.audience !== 'ado' : x.audience !== 'adulte')).filter((x) => !selection.includes(x) && !interviews.includes(x) && x !== infographie).slice(0, 3)
    : [];
  const themes = (Object.keys(THEMES) as Theme[]).filter((k) => k !== 'parent');
  const library = ARTICLES.filter((a) => a.theme !== 'parent')
    .filter((a) => theme === 'tous' || a.theme === theme)
    .filter((a) => !search || norm(`${a.titre[lang]} ${a.resume[lang]} ${a.corps[lang].join(' ')}`).includes(search));
  const cols = L.split ? 3 : L.wide ? 2 : 1;
  const dossierW = L.tablet ? 380 : 290;

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} />}>
      <Txt variant="eyebrow">{m.eyebrow}</Txt>
      <Text accessibilityRole="header" style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 48 : 36, lineHeight: L.tablet ? 54 : 42, letterSpacing: -0.6, color: p.ink }}>
        {m.titre}
      </Text>
      <Txt variant="muted">{PUBLIQUE ? m.sousTitrePublic : m.sousTitre}</Txt>
      {lang === 'en' ? <Note icon="globe">{m.langue}</Note> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, backgroundColor: p.surface, paddingHorizontal: 14 }}>
        <Feather name="search" size={18} color={p.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={m.recherche}
          placeholderTextColor={p.muted}
          accessibilityLabel={m.recherche}
          style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 10, fontFamily: font.regular, fontSize: 16, color: p.ink }}
        />
        {q ? <Feather name="x" size={18} color={p.muted} onPress={() => setQ('')} accessibilityLabel={t.social.actions.fermer} /> : null}
      </View>
      {PUBLIQUE ? null : <HScroll>
        <Chip label={t.social.tout} on={!cat} onPress={() => setCat(null)} />
        {CATS.map((c) => (
          <Chip key={c} label={m.categories[c]} on={cat === c} onPress={() => setCat(cat === c ? null : c)} />
        ))}
      </HScroll>}

      {filtering ? (
        <>
          {results.length === 0 && library.length === 0 ? <Txt variant="muted">{m.aucun}</Txt> : null}
          {results.map((x) => (
            <MagCard key={x.id} item={x} layout="row" />
          ))}
        </>
      ) : (
        <>
          {une ? <MagCard item={une} layout="une" /> : null}

          {PUBLIQUE ? null : <SectionTitle title={m.dossiers} />}
          <HScroll gap={14}>
            {(PUBLIQUE ? [] : DOSSIERS).map((d) => (
              <DossierCard key={d.id} d={d} width={dossierW} />
            ))}
          </HScroll>

          {selection.length ? <SectionTitle title={m.selection} /> : null}
          <Grid cols={cols}>
            {selection.map((x) => (
              <MagCard key={x.id} item={x} />
            ))}
          </Grid>

          {infographie ? (
            <>
              <SectionTitle title={m.infographie} />
              <MagCard item={infographie} layout="row" />
            </>
          ) : null}

          {interviews.length ? <SectionTitle title={m.interviews} /> : null}
          <Grid cols={L.wide ? 2 : 1}>
            {interviews.map((x) => (
              <MagCard key={x.id} item={x} layout="row" />
            ))}
          </Grid>

          {reco.length ? <SectionTitle title={m.pourToi} /> : null}
          {reco.map((x) => (
            <MagCard key={x.id} item={x} layout="row" />
          ))}

          {temoignages.length ? <SectionTitle title={m.temoignages} /> : null}
          {temoignages.map((x) => (
            <Card key={x.id} onPress={() => router.push(`/actualite/${x.id}`)} label={x.titre} style={{ backgroundColor: p.periodSoft, borderColor: p.periodSoft }}>
              <Text style={{ fontFamily: editorial.bold, fontSize: 52, lineHeight: 52, color: p.period }}>“</Text>
              <Text style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 24 : 20, lineHeight: L.tablet ? 30 : 26, color: p.ink }}>{x.titre}</Text>
              <Txt variant="muted">{x.texte.split('\n')[0].slice(0, 180)}</Txt>
              <Pill label={m.exemple} />
              <AuthorLine a={x.auteur} date={x.date} extra={fill(m.minutes, { n: x.minutes ?? 2 })} />
            </Card>
          ))}
        </>
      )}

      <SectionTitle title={m.bibliotheque} />
      <HScroll gap={8}>
        <Chip label={t.apprendre.tous} on={theme === 'tous'} onPress={() => setTheme('tous')} />
        {themes.map((k) => (
          <Chip key={k} label={THEMES[k][lang]} on={theme === k} onPress={() => setTheme(k)} />
        ))}
      </HScroll>
      <Grid cols={L.wide ? 2 : 1}>
        {library.map((a) => (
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
      <Card onPress={() => router.push('/securite')} label={t.securite.lien} style={{ backgroundColor: p.lavender, borderColor: p.lavender }}>
        <Pill label={t.securite.titre} />
        <Txt variant="h2">{t.securite.accroche}</Txt>
        <Txt variant="muted">{t.securite.intro}</Txt>
      </Card>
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
