// Espace éducatif public : lisible sans code, aucune donnée personnelle lue ni affichée.
import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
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

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} />}>
      <Txt variant="eyebrow">{t.apprendre.eyebrow}</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>{t.apprendre.titre}</Txt>
      <Txt variant="muted">{t.apprendre.sousTitre}</Txt>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={t.apprendre.recherche}
        placeholderTextColor={p.muted}
        accessibilityLabel={t.apprendre.recherche}
        style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, color: p.ink, backgroundColor: p.surface }}
      />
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
