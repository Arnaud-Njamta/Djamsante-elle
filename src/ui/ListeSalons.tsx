// Les salons de groupe. Même écran avec le serveur et dans la démonstration.
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import type { Salon } from '../community/echanges.ts';
import { DEMONSTRATION, discussions, useServeur } from '../state/compte';
import { useSession } from '../state/session';
import { Echec, Pile } from './compte';
import { Grid, Txt } from './components';
import { BandeauPresence } from './echanges';
import { NdopPattern } from './Illustration';
import { useLayout } from './layout';
import { PressableScale } from './motion';
import { EmptyState, SkeletonCard } from './states';
import { font } from './theme';

function CarteSalon({ s }: { s: Salon }) {
  const { t, lang } = useSession();
  const x = t.echanges.salons;
  const etiquette = !s.ouvert ? t.echanges.erreurs.salon_ferme : s.membre ? x.membre : null;
  return (
    <PressableScale onPress={() => router.push(`/salon/${s.id}`)} accessibilityRole="button" accessibilityLabel={`${s.titre[lang]}. ${s.description[lang]}`} pressedScale={0.98} containerStyle={{ flex: 1 }} style={{ flex: 1, borderRadius: 26, overflow: 'hidden' }}>
      {/* Voile sombre : le blanc reste lisible sur toutes les couleurs de sujet. */}
      <LinearGradient colors={[s.couleur, '#1C1740']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1.2 }} style={{ flex: 1, padding: 20, gap: 8, minHeight: 168 }}>
        <NdopPattern opacity={0.1} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF26', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 24 }}>{s.emoji}</Text>
          </View>
          {etiquette ? (
            <View style={{ backgroundColor: '#00000040', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 12, color: '#FFFFFF' }}>{etiquette}</Text>
            </View>
          ) : null}
        </View>
        <Txt variant="h2" color="#FFFFFF">
          {s.titre[lang]}
        </Txt>
        <Text style={{ flex: 1, fontFamily: font.medium, fontSize: 14, lineHeight: 20, color: '#F3EFFF' }}>{s.description[lang]}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: 14, color: '#FFFFFF' }}>{s.membre ? x.ouvrir : x.decouvrir}</Text>
          <Feather name="arrow-right" size={16} color="#FFFFFF" />
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

export function ListeSalons() {
  const { t } = useSession();
  const L = useLayout();
  const s = t.echanges.salons;
  const { vue, erreur, recharger } = useServeur(() => discussions.salons());
  if (!vue) return erreur ? <Echec erreur={erreur} recharger={recharger} /> : <SkeletonCard />;
  return (
    <Pile>
      {erreur ? <Echec erreur={erreur} recharger={recharger} /> : null}
      <Txt variant="muted">{s.intro}</Txt>
      {DEMONSTRATION ? null : <BandeauPresence m={vue.moderation} />}
      {vue.salons.length ? (
        <Grid cols={L.wide ? 2 : 1}>
          {vue.salons.map((x) => (
            <CarteSalon key={x.id} s={x} />
          ))}
        </Grid>
      ) : (
        <EmptyState emoji="🪴" title={s.vide} text={s.videTexte} />
      )}
    </Pile>
  );
}
