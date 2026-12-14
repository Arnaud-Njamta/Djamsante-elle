import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { articleById, ARTICLES, THEMES } from '../../content/articles';
import { fill } from '../../i18n/index.ts';
import { useSession } from '../../state/session';
import { Card, Note, Pill, Screen, TopBar, Txt } from '../../ui/components';

export default function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useSession();
  const a = articleById(id ?? '');
  if (!a) return null;
  const related = ARTICLES.filter((x) => x.theme === a.theme && x.id !== a.id).slice(0, 2);
  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pill label={THEMES[a.theme][lang]} tone="mint" />
        <Pill label={fill(t.apprendre.lecture, { n: a.minutes })} />
      </View>
      <Txt variant="title">{a.titre[lang]}</Txt>
      {a.relecture ? (
        <Txt variant="small">{fill(t.apprendre.relu, { qui: a.relecture.par, date: a.relecture.le })}</Txt>
      ) : (
        <Note tone="warning" icon="edit">
          {t.apprendre.brouillon}
        </Note>
      )}
      {a.corps[lang].map((para, i) => (
        <Txt key={i}>{para}</Txt>
      ))}
      <Card>
        <Txt variant="h3">{t.apprendre.aRetenir}</Txt>
        {a.aRetenir[lang].map((x, i) => (
          <Txt key={i} variant="muted">
            • {x}
          </Txt>
        ))}
      </Card>
      <Note icon="info">{t.apprendre.educatif}</Note>
      {related.map((r) => (
        <Card key={r.id} onPress={() => router.replace(`/article/${r.id}`)} label={r.titre[lang]}>
          <Txt variant="h3">{r.titre[lang]}</Txt>
          <Txt variant="small">{r.resume[lang]}</Txt>
        </Card>
      ))}
    </Screen>
  );
}
