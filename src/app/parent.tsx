import { router } from 'expo-router';
import { ARTICLES } from '../content/articles';
import { useSession } from '../state/session';
import { Card, Note, Screen, TopBar, Txt } from '../ui/components';

// Espace parent : public, ne donne jamais accès aux données de l'utilisatrice (F8.2).
export default function Parent() {
  const { t, lang } = useSession();
  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} />}>
      <Txt variant="eyebrow">{t.parent.eyebrow}</Txt>
      <Txt variant="title">{t.parent.titre}</Txt>
      <Txt variant="muted">{t.parent.sousTitre}</Txt>
      {ARTICLES.filter((a) => a.theme === 'parent').map((a) => (
        <Card key={a.id} onPress={() => router.push(`/article/${a.id}`)} label={a.titre[lang]}>
          <Txt variant="h2">{a.titre[lang]}</Txt>
          <Txt variant="muted">{a.resume[lang]}</Txt>
        </Card>
      ))}
      <Note icon="shield">{t.parent.garantie}</Note>
    </Screen>
  );
}
