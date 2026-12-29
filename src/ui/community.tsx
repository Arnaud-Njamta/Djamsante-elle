// Blocs de la communauté réutilisés par plusieurs écrans : bandeau d'espace, carte de cercle, teaser « On en parle ? ».
import { BandeauScene } from './SceneImmersive';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { community, type Cercle } from '../community/api.ts';
import type { Espace } from '../community/moderation.ts';
import { useSession } from '../state/session';
import { Card, Txt } from './components';
import { useLayout } from './layout';
import { Float, PressableScale } from './motion';
import { useRemote } from './states';
import { font } from './theme';

export function CommunityHero({ espace, compact }: { espace: Espace; compact?: boolean }) {
  const { t } = useSession();
  const h = espace === 'ado' ? t.social.heroAdo : t.social.heroAdulte;
  return <BandeauScene scene={espace === 'ado' ? 'folliculaire' : 'ensemble'} sur={h.eyebrow} titre={h.titre} texte={compact ? undefined : h.texte} compact={compact} />;
}

export function CercleCard({ c, onPress }: { c: Cercle; onPress: () => void }) {
  const { t, palette: p } = useSession();
  const s = t.social;
  return (
    <Card fill onPress={onPress} label={s.cercles[c.id].titre}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: c.couleur + '1F', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 26 }}>{c.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="h3">{s.cercles[c.id].titre}</Txt>
          {c.pro ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Feather name="check-circle" size={12} color={p.teal} />
              <Txt variant="small" color={p.teal}>
                {t.communaute.pro}
              </Txt>
            </View>
          ) : null}
        </View>
        <Feather name="chevron-right" size={20} color={p.muted} />
      </View>
      <Txt variant="muted">{s.cercles[c.id].description}</Txt>
    </Card>
  );
}

export function QuestionTeaser({ espace }: { espace: Espace }) {
  const { t } = useSession();
  const L = useLayout();
  const s = t.social.question;
  const q = useRemote(() => community.question(espace), [espace]);
  if (!q.data) return q.error ? null : null;
  const { courante, selection } = q.data;
  return (
    <PressableScale onPress={() => router.push('/on-en-parle')} accessibilityRole="button" accessibilityLabel={`${s.titre} ${courante.texte}`} pressedScale={0.985}>
      <LinearGradient colors={['#EEE9FB', '#F9E3EA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: L.tablet ? 28 : 20, gap: 10, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ alignSelf: 'flex-start', backgroundColor: '#5034A3', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontFamily: font.extrabold, fontSize: 11, letterSpacing: 1, color: '#FFFFFF' }}>{s.eyebrow.toUpperCase()}</Text>
            </View>
            <Text style={{ fontFamily: font.extrabold, fontSize: L.tablet ? 30 : 24, color: '#5034A3', letterSpacing: -0.8 }}>{s.titre}</Text>
            <Text style={{ fontFamily: font.bold, fontSize: L.tablet ? 19 : 16, lineHeight: L.tablet ? 27 : 23, color: '#241847' }}>{courante.texte}</Text>
          </View>
          <Float>
            <Text style={{ fontSize: L.tablet ? 64 : 46 }}>{courante.emoji}</Text>
          </Float>
        </View>
        {selection[0] ? (
          <View style={{ backgroundColor: '#FFFFFFCC', borderRadius: 16, padding: 12 }}>
            <Text style={{ fontFamily: font.medium, fontSize: 14, color: '#241847', lineHeight: 20 }}>« {selection[0].texte} » ({t.social.magazine.exemple.toLowerCase()})</Text>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ fontFamily: font.extrabold, fontSize: 15, color: '#5034A3' }}>{t.social.accueil.repondre}</Text>
          <Feather name="arrow-right" size={16} color="#5034A3" />
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

