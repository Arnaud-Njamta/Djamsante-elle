// Publier dans la communauté (M12) ou proposer un article pour Actualités (M13, validé par un admin).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { community, RUBRIQUES, type Rubrique } from '../community/api.ts';
import { LIMITES, espaceFor, screenText, type TypePublication } from '../community/moderation.ts';
import { useCommunityProfile } from '../state/communityProfile';
import { useSession } from '../state/session';
import { OptionList } from '../ui/choices';
import { Button, Card, Choice, Note, Screen, ToggleRow, TopBar, Txt } from '../ui/components';
import { useLayout } from '../ui/layout';
import { PrivateGate } from '../ui/PrivateGate';
import { font, radius } from '../ui/theme';

function Publier() {
  const s = useSession();
  const { t, profil, palette: p } = s;
  const c = t.communaute;
  const L = useLayout();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  const [type, setType] = useState<TypePublication>('publication');
  const [rub, setRub] = useState<Rubrique>('astuces');
  const [titre, setTitre] = useState('');
  const [texte, setTexte] = useState('');
  const [anonyme, setAnonyme] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);

  useEffect(() => {
    if (cp.loaded && !cp.profil) router.replace('/communaute');
  }, [cp.loaded, cp.profil]);
  if (!espace || !cp.loaded || !cp.profil) return null;
  const max = LIMITES[type];
  // Le filtre est montré pendant la saisie : on corrige avant d'envoyer.
  const live = texte.trim() ? screenText(`${titre}\n${texte}`) : null;
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, color: p.ink, backgroundColor: p.surface } as const;

  const send = async () => {
    setBusy(true);
    try {
      const r = await community.publish(cp.profil!, { type, rubrique: rub, titre: type === 'article' ? titre : undefined, texte, anonyme: anonyme || !cp.profil!.public });
      if (r.statut === 'refuse') return setMsg({ tone: 'warning', text: c.refus[r.raison] });
      setMsg({ tone: 'info', text: r.statut === 'publie' ? c.publie : type === 'article' ? c.attenteArticle : c.attente });
      setTimeout(() => router.back(), 1400);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<TopBar onBack={() => router.back()} backLabel={t.common.fermer} onHelp={() => router.push('/aide')} />}>
      <Txt variant="eyebrow">{espace === 'ado' ? c.espaceAdo : c.espaceAdulte}</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>{c.publierTitre}</Txt>
      <OptionList
        value={type}
        onChange={setType}
        options={[
          { value: 'publication', label: c.typePublication, hint: c.typePublicationAide },
          { value: 'article', label: c.typeArticle, hint: c.typeArticleAide },
        ]}
      />
      <Card>
        <Txt variant="h3">{c.rubrique}</Txt>
        <Choice<Rubrique> value={rub} onChange={setRub} options={RUBRIQUES.filter((r) => espace === 'adulte' || r !== 'contraception').map((r) => ({ value: r, label: c.rubriques[r] }))} />
        {type === 'article' ? (
          <>
            <Txt variant="h3">{c.titreArticle}</Txt>
            <TextInput value={titre} onChangeText={(v) => setTitre(v.slice(0, LIMITES.titre))} accessibilityLabel={c.titreArticle} style={[input, { fontFamily: font.bold, fontSize: 18 }]} />
          </>
        ) : null}
        <Txt variant="h3">{c.texte}</Txt>
        <TextInput
          value={texte}
          onChangeText={(v) => setTexte(v.slice(0, max))}
          placeholder={c.textePlaceholder}
          placeholderTextColor={p.muted}
          multiline
          accessibilityLabel={c.texte}
          style={[input, { minHeight: type === 'article' ? 260 : 140, textAlignVertical: 'top', lineHeight: 24 }]}
        />
        <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted, textAlign: 'right' }}>
          {texte.length} / {max}
        </Text>
        {live ? <Note tone="warning" icon="alert-triangle">{c.refus[live]}</Note> : null}
        {cp.profil.public ? <ToggleRow title={c.publierAnonyme} value={anonyme} onChange={setAnonyme} /> : <Note icon="eye-off">{c.profilPriveAide}</Note>}
      </Card>
      <Note icon="shield">{c.regles}</Note>
      {msg ? <Note tone={msg.tone} icon={msg.tone === 'info' ? 'check-circle' : 'alert-triangle'}>{msg.text}</Note> : null}
      <View style={{ gap: 8 }}>
        <Button label={c.envoyer} icon="send" onPress={send} busy={busy} disabled={!texte.trim() || !!live || (type === 'article' && !titre.trim())} />
      </View>
    </Screen>
  );
}

export default function PublierScreen() {
  return (
    <PrivateGate>
      <Publier />
    </PrivateGate>
  );
}
