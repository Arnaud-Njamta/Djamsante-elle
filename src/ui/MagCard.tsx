// Cartes du magazine : « une » (grande couverture titrée), « tuile » (couverture + texte), « ligne » (vignette).
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import type { Dossier, MagItem } from '../content/magazine';
import { fill } from '../i18n/index.ts';
import { useSession } from '../state/session';
import { Card, Pill, Txt } from './components';
import { Cover } from './Cover';
import { useLayout } from './layout';
import { PressableScale } from './motion';
import { editorial, font } from './theme';

export function MagMeta({ item, light }: { item: MagItem; light?: boolean }) {
  const { t, palette: p } = useSession();
  const m = t.social.magazine;
  const c = light ? '#FFFFFFDD' : p.muted;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      <Feather name={item.auteur.role === 'pro' ? 'check-circle' : 'feather'} size={12} color={c} />
      <Text style={{ fontFamily: font.semibold, fontSize: 12, color: c }}>
        {item.auteur.nom} · {fill(m.minutes, { n: item.minutes })}
      </Text>
    </View>
  );
}

function Badge({ label, light }: { label: string; light?: boolean }) {
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: light ? '#FFFFFF' : '#FFFFFF33', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ fontFamily: font.extrabold, fontSize: 11, letterSpacing: 0.6, color: light ? '#5034A3' : '#FFFFFF' }}>{label}</Text>
    </View>
  );
}

export function MagCard({ item, layout = 'tile' }: { item: MagItem; layout?: 'une' | 'tile' | 'row' }) {
  const { t, palette: p } = useSession();
  const L = useLayout();
  const m = t.social.magazine;
  const open = () => router.push(`/magazine/${item.id}`);
  if (layout === 'une')
    return (
      <PressableScale onPress={open} accessibilityRole="button" accessibilityLabel={item.titre} pressedScale={0.985}>
        <Cover cover={item.cover} height={L.tablet ? 380 : 300} radius={28} artSize={L.tablet ? 300 : 210}>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, padding: L.tablet ? 30 : 20, justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Badge label={m.une.toUpperCase()} light />
              <Badge label={m.exemple} />
            </View>
            <View style={{ gap: 8, maxWidth: L.tablet ? '62%' : '72%' }}>
              <Text style={{ fontFamily: font.extrabold, fontSize: 12, letterSpacing: 1.2, color: '#FFE9F1' }}>{m.formats[item.format].toUpperCase()} · {m.categories[item.categorie].toUpperCase()}</Text>
              <Text style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 40 : 29, lineHeight: L.tablet ? 46 : 34, color: '#FFFFFF' }}>{item.titre}</Text>
              <Text numberOfLines={2} style={{ fontFamily: font.medium, fontSize: L.tablet ? 17 : 15, lineHeight: L.tablet ? 24 : 21, color: '#FFFFFFE6' }}>
                {item.chapo}
              </Text>
              <MagMeta item={item} light />
            </View>
          </View>
        </Cover>
      </PressableScale>
    );
  if (layout === 'row')
    return (
      <Card onPress={open} label={item.titre} style={{ padding: 12 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Cover cover={item.cover} height={L.tablet ? 104 : 84} radius={18} style={{ width: L.tablet ? 132 : 100 }} artSize={L.tablet ? 90 : 72} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: font.extrabold, fontSize: 11, letterSpacing: 1, color: p.primary }}>{m.formats[item.format].toUpperCase()} · {m.exemple.toUpperCase()}</Text>
            <Text numberOfLines={3} style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 19 : 17, lineHeight: L.tablet ? 25 : 22, color: p.ink }}>
              {item.titre}
            </Text>
            <MagMeta item={item} />
          </View>
        </View>
      </Card>
    );
  return (
    <Card fill onPress={open} label={item.titre} style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      <Cover cover={item.cover} height={L.tablet ? 170 : 140} radius={0} artSize={L.tablet ? 130 : 110}>
        <View style={{ position: 'absolute', left: 14, top: 14 }}>
          <Badge label={m.formats[item.format]} light />
        </View>
      </Cover>
      <View style={{ padding: L.tablet ? 20 : 16, gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Pill label={m.categories[item.categorie]} tone="mint" />
          <Pill label={m.exemple} />
        </View>
        <Text style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 21 : 19, lineHeight: L.tablet ? 27 : 25, color: p.ink }}>{item.titre}</Text>
        <Txt variant="muted">{item.chapo}</Txt>
        <MagMeta item={item} />
      </View>
    </Card>
  );
}

export function DossierCard({ d, width }: { d: Dossier; width: number }) {
  const { t } = useSession();
  const L = useLayout();
  const m = t.social.magazine;
  return (
    <PressableScale onPress={() => router.push(`/dossier/${d.id}`)} accessibilityRole="button" accessibilityLabel={d.titre} pressedScale={0.97} style={{ width }}>
      <Cover cover={d.cover} height={L.tablet ? 260 : 220} radius={24} artSize={L.tablet ? 170 : 140}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, padding: 18, justifyContent: 'space-between' }}>
          <Badge label={`${m.formats.dossier.toUpperCase()} · ${fill(m.articlesN, { n: d.items.length })}`} light />
          <View style={{ gap: 6, maxWidth: '78%' }}>
            <Text style={{ fontFamily: editorial.bold, fontSize: L.tablet ? 26 : 22, lineHeight: L.tablet ? 31 : 27, color: '#FFFFFF' }}>{d.titre}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ fontFamily: font.extrabold, fontSize: 13, color: '#5034A3' }}>{m.lireDossier}</Text>
              <Feather name="arrow-right" size={14} color="#5034A3" />
            </View>
          </View>
        </View>
      </Cover>
    </PressableScale>
  );
}
