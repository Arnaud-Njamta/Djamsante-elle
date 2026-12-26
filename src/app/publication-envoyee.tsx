// Confirmation après publication ou soumission, avec ce qui se passe ensuite (envoyé → relecture → publié).
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { useSession } from '../state/session';
import { Button, Card, Screen, TopBar, Txt } from '../ui/components';
import { DistressCard } from '../ui/DistressCard';
import { Portrait } from '../ui/Illustration';
import { useLayout } from '../ui/layout';
import { FadeIn, Float } from '../ui/motion';
import { PrivateGate } from '../ui/PrivateGate';
import { font } from '../ui/theme';
import { DemoBanner } from '../ui/DemoBanner';

function Envoyee() {
  const { statut, id, type, detresse } = useLocalSearchParams<{ statut: 'publie' | 'en_attente'; id: string; type: string; detresse?: string }>();
  const { t, palette: p, profil } = useSession();
  const e = t.social.envoye;
  const L = useLayout();
  const publie = statut === 'publie';
  const article = type === 'article';
  const title = publie ? e.publieTitre : article ? e.articleTitre : e.attenteTitre;
  const text = publie ? e.publieTexte : article ? e.articleTexte : e.attenteTexte;
  const etapes = [e.etapes.envoye, e.etapes.relecture, e.etapes.publie];
  const current = publie ? 2 : 1;
  const ado = profil?.type_profil !== 'adulte';
  return (
    <Screen header={<TopBar onBack={() => router.replace('/communaute')} backLabel={e.retour} />} center>
      {detresse ? <DistressCard /> : null}
      <DemoBanner />
      <FadeIn>
        <Card style={{ alignItems: 'center', paddingVertical: L.tablet ? 44 : 30, gap: 14 }}>
          <Float>
            <View>
              <Portrait variant={ado ? 'jeune' : 'femme'} size={L.tablet ? 150 : 120} />
              {detresse ? null : <Text style={{ position: 'absolute', right: -6, top: -6, fontSize: L.tablet ? 40 : 32 }}>{publie ? '👀' : '💌'}</Text>}
            </View>
          </Float>
          <Txt variant={L.tablet ? 'big' : 'title'} center>
            {title}
          </Txt>
          <Txt variant="muted" center>
            {text}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', alignSelf: 'stretch', marginVertical: 8 }}>
            {etapes.map((l, i) => {
              const done = i < current || (publie && i === current);
              const on = i === current && !publie;
              return (
                <View key={l} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
                    <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? 'transparent' : i <= current ? p.primary : p.line }} />
                    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? p.primary : on ? p.lavender : p.paper, borderWidth: 2, borderColor: done || on ? p.primary : p.line }}>
                      {done ? <Feather name="check" size={16} color={p.onPrimary} /> : on ? <Feather name="clock" size={15} color={p.primary} /> : <Text style={{ fontFamily: font.bold, color: p.muted }}>{i + 1}</Text>}
                    </View>
                    <View style={{ flex: 1, height: 3, backgroundColor: i === etapes.length - 1 ? 'transparent' : i < current ? p.primary : p.line }} />
                  </View>
                  <Text style={{ fontFamily: on || done ? font.extrabold : font.semibold, fontSize: 13, color: on || done ? p.primary : p.muted }}>{l}</Text>
                </View>
              );
            })}
          </View>
          <View style={{ alignSelf: 'stretch', gap: 10 }}>
            {id ? <Button label={e.voirPublication} icon="eye" onPress={() => router.replace(`/publication/${id}`)} /> : null}
            <Button label={e.voirMes} kind="secondary" icon="user" onPress={() => router.replace('/profil-communaute')} />
            <Button label={e.retour} kind="ghost" onPress={() => router.replace('/communaute')} />
          </View>
        </Card>
      </FadeIn>
    </Screen>
  );
}

export default function PublicationEnvoyee() {
  return (
    <PrivateGate>
      <Envoyee />
    </PrivateGate>
  );
}
