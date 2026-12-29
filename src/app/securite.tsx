// « En sécurité » : violences faites aux femmes et aux filles. Publique, sans code.
// Rien de ce qui est lu ou ouvert ici n'est gardé, et la sortie rapide reste visible en haut.
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { NUMEROS } from '../content/numeros.ts';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Button, Card, Note, Screen, TopBar, Txt, type IconName } from '../ui/components';
import { PressableScale } from '../ui/motion';
import { BandeauScene } from '../ui/SceneImmersive';
import { font } from '../ui/theme';

export default function Securite() {
  const { t, palette: p, quickExit } = useSession();
  const x = t.securite;
  const [ouverte, setOuverte] = useState<string | null>(null);
  const appeler = (num: string) => void Linking.openURL(`tel:${num}`);
  return (
    <Screen
      header={
        <>
          <TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace('/apprendre'))} />
          <View style={{ paddingHorizontal: 20, paddingVertical: 8, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
            <Button label={x.quitter} icon="log-out" onPress={quickExit} />
          </View>
        </>
      }
    >
      <BandeauScene scene="luteale" sur={x.titre} titre={x.accroche} texte={x.intro} />
      <Note icon="eye-off">{x.trace}</Note>

      <Card style={{ borderColor: p.danger, borderWidth: 1.5 }}>
        <Txt variant="h2">{x.danger}</Txt>
        <Txt>{x.dangerTexte}</Txt>
        <Button label={`${x.numeros.police.nom} · ${fill(x.appeler, { num: '117' })}`} kind="danger" icon="phone" onPress={() => appeler('117')} />
        {NUMEROS.filter((n) => ['enfants', 'medical', 'gendarmerie', 'droits'].includes(n.nom)).map((n) => (
          <PressableScale
            key={n.num}
            onPress={() => appeler(n.num)}
            accessibilityRole="button"
            accessibilityLabel={`${x.numeros[n.nom].nom}. ${x.numeros[n.nom].aide} ${fill(x.appeler, { num: n.num })}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: p.line }}
          >
            <View style={{ flex: 1 }}>
              <Txt variant="h3">{x.numeros[n.nom].nom}</Txt>
              <Txt variant="small">{x.numeros[n.nom].aide}</Txt>
            </View>
            <Text style={{ fontFamily: font.extrabold, fontSize: 24, color: p.primary }}>{n.num}</Text>
            <Feather name="phone" size={18} color={p.primary} />
          </PressableScale>
        ))}
      </Card>

      <Txt variant="h2">{x.guides}</Txt>
      {x.parties.map((s) => {
        const on = ouverte === s.id;
        return (
          <Card key={s.id}>
            <PressableScale onPress={() => setOuverte(on ? null : s.id)} accessibilityRole="button" accessibilityLabel={s.titre} accessibilityState={{ expanded: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48 }}>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: p.lavender, alignItems: 'center', justifyContent: 'center' }}>
                <Feather name={s.icone as IconName} size={19} color={p.primary} />
              </View>
              <Txt variant="h3" style={{ flex: 1 }}>
                {s.titre}
              </Txt>
              <Feather name={on ? 'chevron-up' : 'chevron-down'} size={20} color={p.muted} />
            </PressableScale>
            {on ? (
              <View style={{ gap: 12, paddingTop: 6 }}>
                <Txt>{s.texte}</Txt>
                {s.points.map((q) => (
                  <View key={q} style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 9, backgroundColor: p.primary2 }} />
                    <Txt style={{ flex: 1 }}>{q}</Txt>
                  </View>
                ))}
                <Note icon="heart">{s.fin}</Note>
              </View>
            ) : null}
          </Card>
        );
      })}
      <Txt variant="small">{x.limite}</Txt>
    </Screen>
  );
}
