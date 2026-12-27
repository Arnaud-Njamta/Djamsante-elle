// Formulaire du profil de communauté : public ou privé, pseudo, nom affiché (adultes seulement), avatar, couleur.
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { ProfilCommunaute } from '../community/api.ts';
import { LIMITES, screenText, type Espace } from '../community/moderation.ts';
import { AVATARS, COULEURS } from '../state/communityProfile';
import { useSession } from '../state/session';
import { OptionList } from './choices';
import { Button, Note, Txt } from './components';
import { PressableScale } from './motion';
import { font, radius } from './theme';
import { Input } from './Input';

export function CommunityProfileForm({ espace, initial, onSave, cta, aide }: { espace: Espace; initial: ProfilCommunaute | null; onSave: (p: ProfilCommunaute) => Promise<void>; cta: string; aide?: string }) {
  const { palette: p, t } = useSession();
  const c = t.communaute;
  const [pub, setPub] = useState(initial?.public ?? false);
  const [pseudo, setPseudo] = useState(initial?.pseudo ?? '');
  const [nom, setNom] = useState(initial?.nomReel ?? '');
  const [avatar, setAvatar] = useState(initial?.avatar ?? AVATARS[0]);
  const [couleur, setCouleur] = useState(initial?.couleur ?? COULEURS[0]);
  const [bio, setBio] = useState(initial?.bio ?? '');
  const bioRefus = bio.trim() ? screenText(bio) : null;
  const [busy, setBusy] = useState(false);
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, color: p.ink, backgroundColor: p.surface } as const;

  return (
    <View style={{ gap: 12 }}>
      <Txt variant="muted">{aide ?? c.profilAide}</Txt>
      <OptionList
        value={pub ? 'public' : 'prive'}
        onChange={(v) => setPub(v === 'public')}
        options={[
          { value: 'prive', label: c.profilPrive, hint: c.profilPriveAide },
          { value: 'public', label: c.profilPublic, hint: c.profilPublicAide },
        ]}
      />
      <Txt variant="h3">{c.pseudo}</Txt>
      <Input value={pseudo} onChangeText={(v) => setPseudo(v.slice(0, 24))} placeholder={c.pseudoPlaceholder} placeholderTextColor={p.muted} accessibilityLabel={c.pseudo} style={input} />
      {espace === 'adulte' ? (
        pub ? (
          <>
            <Txt variant="h3">{c.nomReel}</Txt>
            <Input value={nom} onChangeText={(v) => setNom(v.slice(0, 40))} placeholder={pseudo || c.pseudoPlaceholder} placeholderTextColor={p.muted} accessibilityLabel={c.nomReel} style={input} />
            <Note tone="warning" icon="alert-triangle">
              {c.nomReelAide}
            </Note>
          </>
        ) : null
      ) : (
        <Note icon="shield">{c.nomReelAdo}</Note>
      )}
      {pub ? (
        <>
          <Txt variant="h3">{t.social.profil.bio}</Txt>
          <Input value={bio} onChangeText={(v) => setBio(v.slice(0, LIMITES.bio))} placeholder={t.social.profil.bioPlaceholder} placeholderTextColor={p.muted} multiline accessibilityLabel={t.social.profil.bio} style={[input, { minHeight: 70, textAlignVertical: 'top' }]} />
          {bioRefus ? <Note tone="warning" icon="alert-triangle">{c.refus[bioRefus]}</Note> : null}
        </>
      ) : null}
      <Txt variant="h3">{c.avatar}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {AVATARS.map((a) => (
          <PressableScale
            key={a}
            onPress={() => setAvatar(a)}
            accessibilityRole="radio"
            accessibilityLabel={a}
            accessibilityState={{ selected: avatar === a }}
            pressedScale={0.85}
            style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: avatar === a ? couleur + '22' : p.surface, borderWidth: 2, borderColor: avatar === a ? couleur : p.line }}
          >
            <Text style={{ fontSize: 24 }}>{a}</Text>
          </PressableScale>
        ))}
      </View>
      <Txt variant="h3">{c.couleur}</Txt>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {COULEURS.map((k) => (
          <PressableScale
            key={k}
            onPress={() => setCouleur(k)}
            accessibilityRole="radio"
            accessibilityLabel={k}
            accessibilityState={{ selected: couleur === k }}
            pressedScale={0.85}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: k, borderWidth: 3, borderColor: couleur === k ? p.ink : 'transparent' }}
          />
        ))}
      </View>
      <Button
        label={cta}
        icon="check"
        busy={busy}
        disabled={!pseudo.trim() || !!bioRefus}
        onPress={async () => {
          setBusy(true);
          try {
            await onSave({ espace, public: pub, pseudo, nomReel: espace === 'adulte' && pub ? nom : null, avatar, couleur, bio: pub ? bio.trim() || undefined : undefined, charte: true });
          } finally {
            setBusy(false);
          }
        }}
      />
    </View>
  );
}
