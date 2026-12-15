// Design system vivant (outil d'équipe, en français) : palette clair/sombre, typographies, composants et états.
// Rendu avec les vrais composants de l'application : ce qui est montré ici est ce qui est livré.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { Publication } from '../community/api.ts';
import { MAGAZINE } from '../content/magazine';
import { Button, Card, Divider, Note, Pill, Screen, ToggleRow, TopBar, Txt, usePal } from '../ui/components';
import { Cover } from '../ui/Cover';
import { Avatar, CheckRow, Chip, Segmented, Steps } from '../ui/kit';
import { useLayout } from '../ui/layout';
import { MagCard } from '../ui/MagCard';
import { PostCard } from '../ui/PostCard';
import { EmptyState, ErrorState, OfflineBanner, SkeletonCard } from '../ui/states';
import { dark, editorial, font, light, radius, type Palette } from '../ui/theme';

const EXEMPLE: Publication = {
  id: 'ds-1',
  espace: 'adulte',
  type: 'publication',
  nature: 'astuce',
  cercle: 'douleurs',
  texte: 'Une bouillotte tiède sur le ventre et une marche douce m’aident les premiers jours. Et vous ?',
  auteur: { nom: 'Awa (exemple)', avatar: '🌺', couleur: '#F9E3EA', role: 'membre', anonyme: false },
  date: new Date(Date.now() - 3 * 3600_000).toISOString(),
  statut: 'publie',
  mesReactions: ['soutien'],
  reponses: [],
  mienne: false,
  demo: true,
};

function Swatches({ pal, title }: { pal: Palette; title: string }) {
  const keys = Object.keys(pal) as (keyof Palette)[];
  return (
    <View style={{ backgroundColor: pal.paper, borderRadius: radius.card, padding: 14, gap: 10, borderWidth: 1, borderColor: pal.line, flex: 1, minWidth: 280 }}>
      <Text style={{ fontFamily: font.extrabold, color: pal.ink, fontSize: 15 }}>{title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {keys.map((k) => (
          <View key={k} style={{ width: 84, gap: 4 }}>
            <View style={{ height: 40, borderRadius: 12, backgroundColor: pal[k], borderWidth: 1, borderColor: pal.line }} />
            <Text style={{ fontFamily: font.semibold, fontSize: 11, color: pal.ink }}>{k}</Text>
            <Text style={{ fontFamily: font.regular, fontSize: 10, color: pal.muted }}>{pal[k]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Bloc({ titre, regle, children }: { titre: string; regle?: string; children: React.ReactNode }) {
  return (
    <Card>
      <Txt variant="h2">{titre}</Txt>
      {regle ? <Txt variant="muted">{regle}</Txt> : null}
      <View style={{ gap: 12 }}>{children}</View>
    </Card>
  );
}

export default function DesignSystem() {
  const p = usePal();
  const L = useLayout();
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('a');
  const [chip, setChip] = useState(true);
  const [check, setCheck] = useState(false);
  const [toggle, setToggle] = useState(true);
  const [post, setPost] = useState(EXEMPLE);

  return (
    <Screen header={<TopBar onBack={() => router.back()} />}>
      <Pill label="Outil d’équipe · prototype" />
      <Txt variant="eyebrow">DjamSanté Femme</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>Design system</Txt>
      <Txt variant="muted">Composants réels de l’application. Principes : douceur, clarté, jamais de compteur de popularité, discrétion par défaut, deux expériences distinctes (13-17 ans et adultes).</Txt>

      <Bloc titre="Couleurs" regle="Contrastes vérifiés WCAG ≥ 4,5:1 pour le texte. Le mode sombre n’est pas une inversion : chaque teinte est ajustée.">
        <View style={{ flexDirection: L.split ? 'row' : 'column', gap: 12 }}>
          <Swatches pal={light} title="Clair" />
          <Swatches pal={dark} title="Sombre" />
        </View>
      </Bloc>

      <Bloc titre="Typographie" regle="Manrope pour toute l’interface. Fraunces uniquement pour les titres du magazine (registre éditorial).">
        <Txt variant="big">Big · Manrope 800</Txt>
        <Txt variant="title">Title · Manrope 800</Txt>
        <Txt variant="h2">H2 · Manrope 800</Txt>
        <Txt variant="h3">H3 · Manrope 700</Txt>
        <Txt>Body · Manrope 400, 16/24 — texte courant, phrases courtes.</Txt>
        <Txt variant="muted">Muted · aide et explications</Txt>
        <Txt variant="small">Small · métadonnées</Txt>
        <Txt variant="eyebrow">Eyebrow · rubrique</Txt>
        <Divider />
        <Text style={{ fontFamily: editorial.bold, fontSize: 30, lineHeight: 36, color: p.ink }}>Fraunces 700 · Titre de une</Text>
        <Text style={{ fontFamily: editorial.semibold, fontSize: 20, lineHeight: 26, color: p.ink }}>Fraunces 600 · Titre d’article</Text>
      </Bloc>

      <Bloc titre="Boutons" regle="Zone tactile ≥ 48 pt. Un seul bouton principal par écran.">
        <Button label="Principal" icon="check" onPress={() => {}} />
        <Button label="Secondaire" kind="secondary" icon="edit-3" onPress={() => {}} />
        <Button label="Discret" kind="ghost" icon="info" onPress={() => {}} />
        <Button label="Désactivé" disabled onPress={() => {}} />
        <Button label="En cours" busy onPress={() => {}} />
      </Bloc>

      <Bloc titre="Contrôles">
        <Segmented value={seg} onChange={setSeg} options={[{ value: 'a', label: 'Les voix' }, { value: 'b', label: 'Les cercles' }, { value: 'c', label: 'On en parle' }]} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="Témoignage" emoji="💬" on={chip} onPress={() => setChip(!chip)} />
          <Chip label="Question" emoji="❓" on={!chip} onPress={() => setChip(!chip)} />
        </View>
        <CheckRow checked={check} onChange={setCheck} label="J’ai lu et j’accepte la charte" />
        <ToggleRow title="Publier anonymement" subtitle="Par défaut" value={toggle} onChange={setToggle} />
        <Steps labels={['Écrire', 'Aperçu', 'Envoyer']} current={1} />
      </Bloc>

      <Bloc titre="Pastilles et notes">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pill label="Lavande" />
          <Pill label="Menthe" tone="mint" />
          <Pill label="Règles" tone="period" />
        </View>
        <Note icon="lock">Info : reste sur ce téléphone, chiffré.</Note>
        <Note tone="warning">Attention : en relecture par l’équipe.</Note>
        <Note tone="danger">Urgence : appelle le 119 ou va aux urgences.</Note>
      </Bloc>

      <Bloc titre="Avatars" regle="Illustrés uniquement — jamais de photo, a fortiori dans l’espace 13-17 ans.">
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {[['🌺', '#F9E3EA'], ['🌙', '#EEE9FB'], ['🦋', '#D9F4EF'], ['🌻', '#FFF3DF']].map(([e, c]) => (
            <Avatar key={e} emoji={e} color={c} size={52} />
          ))}
        </View>
      </Bloc>

      <Bloc titre="Publication" regle="Réactions sans chiffre : on voit seulement ce que l’on a soi-même exprimé.">
        <PostCard
          post={post}
          preview
          onReact={(r) => setPost((x) => ({ ...x, mesReactions: x.mesReactions.includes(r) ? x.mesReactions.filter((y) => y !== r) : [...x.mesReactions, r] }))}
        />
      </Bloc>

      <Bloc titre="Magazine" regle="Couvertures illustrées (dégradé, formes, motif ndop). Aucune photo de personne réelle.">
        <Cover cover={{ from: '#5034A3', to: '#B83A62', art: 'femme' }} height={160} />
        <MagCard item={MAGAZINE[1]} layout="row" />
      </Bloc>

      <Bloc titre="États" regle="Chaque écran connecté prévoit : chargement, vide, erreur, hors ligne.">
        <Txt variant="small">Chargement</Txt>
        <SkeletonCard />
        <Txt variant="small">Vide</Txt>
        <EmptyState title="Rien pour l’instant" text="Les premières voix arrivent bientôt." />
        <Txt variant="small">Hors ligne</Txt>
        <OfflineBanner onRetry={() => {}} />
        <ErrorState kind="hors_ligne" onRetry={() => {}} />
        <Txt variant="small">Erreur serveur</Txt>
        <ErrorState kind="serveur" onRetry={() => {}} />
      </Bloc>
    </Screen>
  );
}
