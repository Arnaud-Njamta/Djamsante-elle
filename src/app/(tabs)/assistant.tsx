import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { articleById } from '../../content/articles';
import { GUIDED } from '../../content/guided';
import { useSession } from '../../state/session';
import { Button, Choice, Note, Pill, Screen, TopBar, Txt } from '../../ui/components';
import { PrivateGate } from '../../ui/PrivateGate';

type Msg = { role: 'assistant' | 'utilisatrice'; text: string; topic?: string };

function Assistant() {
  const s = useSession();
  const { t, lang, palette: p } = s;
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'assistant', text: t.assistant.bonjour }]);
  const ask = (id: string) => {
    const g = GUIDED.find((x) => x.id === id);
    if (!g) return;
    setMsgs((m) => [...m, { role: 'utilisatrice', text: g.question[lang] }, { role: 'assistant', text: g.answer[lang], topic: g.id }]);
  };
  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Txt variant="eyebrow">{t.assistant.eyebrow}</Txt>
      <Txt variant="title">{t.assistant.titre}</Txt>
      <Pill label={t.common.pasUnMedecin} tone="mint" />
      <Txt variant="small">{t.assistant.guide}</Txt>
      {msgs.map((m, i) => {
        const g = m.topic ? GUIDED.find((x) => x.id === m.topic) : undefined;
        const art = g?.articleId ? articleById(g.articleId) : undefined;
        return (
          <View
            key={i}
            style={{
              alignSelf: m.role === 'assistant' ? 'flex-start' : 'flex-end',
              maxWidth: '88%',
              backgroundColor: m.role === 'assistant' ? p.lavender : p.mint,
              borderRadius: 18,
              borderBottomLeftRadius: m.role === 'assistant' ? 4 : 18,
              borderBottomRightRadius: m.role === 'assistant' ? 18 : 4,
              padding: 14,
              gap: 8,
            }}
          >
            <Txt color={m.role === 'assistant' ? p.ink : p.onMint}>{m.text}</Txt>
            {art ? <Button label={art.titre[lang]} kind="light" icon="book-open" onPress={() => router.push(`/article/${art.id}`)} /> : null}
            {g?.aide ? <Button label={t.common.besoinAide} kind="danger" icon="phone-call" onPress={() => router.push('/aide')} /> : null}
          </View>
        );
      })}
      <Choice value={null} onChange={ask} options={GUIDED.map((g) => ({ value: g.id, label: g.question[lang] }))} />
      <Note tone="warning" icon="edit">
        {t.assistant.brouillon}
      </Note>
      <Note icon="info">{t.assistant.iaBientot}</Note>
    </Screen>
  );
}

export default function AssistantTab() {
  return (
    <PrivateGate>
      <Assistant />
    </PrivateGate>
  );
}
