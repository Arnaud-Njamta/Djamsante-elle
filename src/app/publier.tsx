// Partager une voix (M12) ou proposer un article au magazine (M13, adultes seulement).
// Trois temps : écrire → aperçu → consentement explicite. Brouillons chiffrés sur le téléphone.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { cercleById, cerclesFor, community, NATURES, type CercleId, type Nature, type Publication } from '../community/api.ts';
import { detecteDetresse } from '../community/distress.ts';
import { LIMITES, espaceFor, screenText } from '../community/moderation.ts';
import type { BrouillonLocal } from '../data/repository.ts';
import { fill } from '../i18n/index.ts';
import { useCommunityProfile } from '../state/communityProfile';
import { useSession } from '../state/session';
import { useDraft } from '../state/useDraft';
import { DistressCard } from '../ui/DistressCard';
import { DraftNotice } from '../ui/DraftNotice';
import { OptionList } from '../ui/choices';
import { Button, Card, Note, Screen, ToggleRow, TopBar, Txt } from '../ui/components';
import { CheckRow, Chip, HScroll, Steps } from '../ui/kit';
import { useLayout } from '../ui/layout';
import { FadeIn, PressableScale } from '../ui/motion';
import { PostCard } from '../ui/PostCard';
import { PrivateGate } from '../ui/PrivateGate';
import { font, radius } from '../ui/theme';
import { Input } from '../ui/Input';
import { DemoBanner } from '../ui/DemoBanner';

const NATURE_EMOJI: Record<Nature, string> = { temoignage: '💬', question: '❓', astuce: '💡' };

function Publier() {
  const s = useSession();
  const { t, profil, palette: p, repo } = s;
  const so = t.social;
  const pu = so.publier;
  const L = useLayout();
  const params = useLocalSearchParams<{ cercle?: string }>();
  const espace = espaceFor(profil?.annee_naissance, new Date().getFullYear());
  const cp = useCommunityProfile(espace);
  const cercles = espace ? cerclesFor(espace) : [];
  const initialCercle = cercles.find((c) => c.id === params.cercle)?.id ?? cercles[0]?.id ?? 'bien_etre';

  const [step, setStep] = useState<0 | 1>(0);
  const [nature, setNature] = useState<Nature>('astuce');
  const [cercle, setCercle] = useState<CercleId>(initialCercle);
  const [article, setArticle] = useState(false);
  const [titre, setTitre] = useState('');
  const [texte, setTexte] = useState('');
  const [anonyme, setAnonyme] = useState(true);
  const [consent, setConsent] = useState({ visible: false, identite: false, retrait: false });
  const [draftId, setDraftId] = useState<string | undefined>();
  const [drafts, setDrafts] = useState<BrouillonLocal[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);

  const draft = useDraft('publier', { draftId, nature, cercle, article, titre, texte, anonyme }, !texte.trim() && !titre.trim(), (d) => {
    setNature(d.nature);
    setCercle(cercles.find((c) => c.id === d.cercle)?.id ?? initialCercle);
    setArticle(d.article && espace === 'adulte');
    setTitre(d.titre);
    setTexte(d.texte);
    setAnonyme(d.anonyme);
    // Le brouillon d'origine a pu être supprimé depuis : dans ce cas, un nouveau sera créé.
    repo?.listBrouillons().then((l) => setDraftId(l.find((b) => b.id === d.draftId)?.id)).catch(() => {});
  });

  useEffect(() => {
    if (cp.loaded && !cp.profil) router.replace('/communaute');
  }, [cp.loaded, cp.profil]);
  useEffect(() => {
    repo?.listBrouillons().then(setDrafts).catch(() => {});
  }, [repo]);
  if (!espace || !cp.loaded || !cp.profil) return null;
  const prof = cp.profil;
  const anonymeFinal = anonyme || !prof.public;
  const type = article && espace === 'adulte' ? 'article' : 'publication';
  const max = LIMITES[type];
  const live = texte.trim() ? screenText(`${titre}\n${texte}`) : null;
  const detresse = detecteDetresse(`${titre}\n${texte}`);
  const effacer = () => {
    setDraftId(undefined);
    setTitre('');
    setTexte('');
    setStep(0);
    void draft.discard();
  };
  const ready = !!texte.trim() && !live && (type !== 'article' || !!titre.trim());
  const espaceLabel = espace === 'ado' ? t.communaute.espaceAdo : t.communaute.espaceAdulte;
  const input = { borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, color: p.ink, backgroundColor: p.surface } as const;

  const saveDraft = async () => {
    if (!repo) return;
    try {
      const id = await repo.saveBrouillon({ id: draftId, nature, cercle, titre: type === 'article' ? titre : null, texte, anonyme: anonymeFinal });
      setDraftId(id);
      setDrafts(await repo.listBrouillons());
      setMsg({ tone: 'info', text: pu.brouillonOk });
    } catch {
      setMsg({ tone: 'warning', text: t.communaute.refus.vide });
    }
  };
  const garderPourMoi = async () => {
    await saveDraft();
    setStep(0);
  };
  /** Efface aussi le brouillon enregistré : rien de ce message ne reste sur le téléphone. */
  const effacerTout = async () => {
    if (draftId) await repo?.deleteBrouillon(draftId).catch(() => {});
    effacer();
    setDrafts((await repo?.listBrouillons().catch(() => [])) ?? []);
  };
  const resume = (b: BrouillonLocal) => {
    setDraftId(b.id);
    setNature(NATURES.includes(b.nature as Nature) ? (b.nature as Nature) : 'astuce');
    setCercle(cercles.find((c) => c.id === b.cercle)?.id ?? initialCercle);
    setArticle(!!b.titre && espace === 'adulte');
    setTitre(b.titre ?? '');
    setTexte(b.texte);
    setAnonyme(b.anonyme);
    setMsg(null);
  };

  const preview: Publication = {
    id: 'apercu',
    espace,
    type,
    nature,
    cercle,
    titre: type === 'article' ? titre.trim() : undefined,
    texte: texte.trim(),
    auteur: { nom: anonymeFinal ? null : espace === 'adulte' ? prof.nomReel || prof.pseudo : prof.pseudo, avatar: anonymeFinal ? '🌙' : prof.avatar, couleur: anonymeFinal ? '#6B6580' : prof.couleur, role: 'membre', anonyme: anonymeFinal },
    date: new Date().toISOString(),
    statut: 'publie',
    mesReactions: [],
    reponses: [],
    mienne: false,
    demo: false,
  };

  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await community.publish(prof, { type, nature, cercle, titre: type === 'article' ? titre : undefined, texte, anonyme: anonymeFinal, consentement: consent.visible && consent.identite && consent.retrait });
      if (r.statut === 'refuse') return setMsg({ tone: 'warning', text: t.communaute.refus[r.raison] });
      if (draftId && repo) await repo.deleteBrouillon(draftId).catch(() => {});
      await draft.discard().catch(() => {});
      router.replace({ pathname: '/publication-envoyee', params: { statut: r.statut, id: r.id, type, detresse: r.detresse ? '1' : '' } });
    } catch {
      setMsg({ tone: 'warning', text: so.etats.erreurTexte });
    } finally {
      setBusy(false);
    }
  };

  const header = <TopBar onBack={() => (step === 1 ? setStep(0) : router.back())} backLabel={step === 1 ? pu.modifier : t.common.fermer} onHelp={() => router.push('/aide')} />;
  const steps = [pu.etapes.ecrire, pu.etapes.apercu, pu.etapes.envoyer];

  if (step === 1) {
    const allOk = consent.visible && consent.identite && consent.retrait;
    const c = cercleById(cercle);
    return (
      <Screen header={header} animate={false}>
        <Steps labels={steps} current={allOk ? 2 : 1} />
        <DemoBanner />
        <FadeIn>
          <View style={{ gap: 14 }}>
            <Txt variant={L.tablet ? 'big' : 'title'}>{pu.apercuTitre}</Txt>
            <PostCard post={preview} preview />
            <Txt variant="small">{fill(pu.apercuOu, { espace: espaceLabel, cercle: c ? so.cercles[c.id].titre : '' })}</Txt>
            <Note icon="shield">{type === 'article' ? pu.moderationArticle : espace === 'ado' || detresse ? pu.moderationAdo : pu.moderationAdulte}</Note>
            <Card>
              <Txt variant="h3">{pu.consentTitre}</Txt>
              <CheckRow checked={consent.visible} onChange={(v) => setConsent({ ...consent, visible: v })} label={fill(pu.consentVisible, { espace: espaceLabel.toLowerCase() })} />
              <CheckRow checked={consent.identite} onChange={(v) => setConsent({ ...consent, identite: v })} label={pu.consentIdentite} />
              <CheckRow checked={consent.retrait} onChange={(v) => setConsent({ ...consent, retrait: v })} label={pu.consentRetrait} />
              <Txt variant="small">{pu.donnees}</Txt>
            </Card>
            {msg ? <Note tone={msg.tone} icon="alert-triangle">{msg.text}</Note> : null}
            {detresse ? (
              allOk ? <DistressCard choix={{ envoyer: send, garder: garderPourMoi, effacer: () => void effacerTout() }} busy={busy} /> : <DistressCard />
            ) : (
              <Button label={type === 'article' || espace === 'ado' ? pu.envoyerRelecture : pu.envoyer} icon="send" onPress={send} busy={busy} disabled={!allOk} />
            )}
            <Button label={pu.modifier} kind="ghost" icon="edit-3" onPress={() => setStep(0)} />
          </View>
        </FadeIn>
      </Screen>
    );
  }

  return (
    <Screen header={header}>
      <Steps labels={steps} current={0} />
      <DemoBanner />
      <Txt variant="eyebrow">{espaceLabel}</Txt>
      <Txt variant={L.tablet ? 'big' : 'title'}>{pu.titre}</Txt>

      <DraftNotice
        visible={draft.retrouve}
        onErase={effacer}
      />
      {drafts.length ? (
        <Card>
          <Txt variant="h3">{pu.brouillons}</Txt>
          {drafts.map((b) => (
            <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: p.line, paddingTop: 10 }}>
              <Text numberOfLines={2} style={{ flex: 1, fontFamily: font.medium, fontSize: 14, color: p.ink }}>
                {b.titre ? `${b.titre} · ` : ''}
                {b.texte}
              </Text>
              <PressableScale onPress={() => resume(b)} accessibilityRole="button" style={{ paddingHorizontal: 10, minHeight: 40, justifyContent: 'center' }}>
                <Text style={{ fontFamily: font.extrabold, fontSize: 14, color: p.primary }}>{pu.reprendre}</Text>
              </PressableScale>
              <PressableScale
                onPress={async () => {
                  await repo?.deleteBrouillon(b.id);
                  if (draftId === b.id) setDraftId(undefined);
                  setDrafts((await repo?.listBrouillons()) ?? []);
                }}
                accessibilityRole="button"
                accessibilityLabel={pu.supprimer}
                style={{ paddingHorizontal: 10, minHeight: 40, justifyContent: 'center' }}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 14, color: p.danger }}>{pu.supprimer}</Text>
              </PressableScale>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Txt variant="h3">{pu.nature}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {NATURES.map((n) => (
            <Chip key={n} label={so.natures[n]} emoji={NATURE_EMOJI[n]} on={nature === n} onPress={() => setNature(n)} />
          ))}
        </View>
        <Txt variant="h3" style={{ marginTop: 6 }}>
          {pu.cercle}
        </Txt>
        <HScroll gap={8}>
          {cercles.map((c) => (
            <Chip key={c.id} label={so.cercles[c.id].titre} emoji={c.emoji} on={cercle === c.id} onPress={() => setCercle(c.id)} color={c.couleur} />
          ))}
        </HScroll>
        {espace === 'adulte' ? <ToggleRow title={pu.article} subtitle={pu.articleAide} value={article} onChange={setArticle} /> : null}
        {type === 'article' ? (
          <Input value={titre} onChangeText={(v) => setTitre(v.slice(0, LIMITES.titre))} placeholder={pu.titreArticle} placeholderTextColor={p.muted} accessibilityLabel={pu.titreArticle} style={[input, { fontFamily: font.bold, fontSize: 18 }]} />
        ) : null}
        <Input
          value={texte}
          editable={draft.loaded}
          onChangeText={(v) => setTexte(v.slice(0, max))}
          placeholder={pu.placeholders[nature]}
          placeholderTextColor={p.muted}
          multiline
          accessibilityLabel={t.communaute.texte}
          style={[input, { minHeight: type === 'article' ? 260 : 150, textAlignVertical: 'top', lineHeight: 24 }]}
        />
        <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted, textAlign: 'right' }}>
          {texte.length} / {max}
        </Text>
        {live ? <Note tone="warning" icon="alert-triangle">{t.communaute.refus[live]}</Note> : null}
      </Card>
      {detresse ? <DistressCard /> : null}

      <Card>
        <Txt variant="h3">{pu.identite}</Txt>
        {prof.public ? (
          <OptionList
            value={anonyme ? 'anonyme' : 'pseudo'}
            onChange={(v) => setAnonyme(v === 'anonyme')}
            options={[
              { value: 'pseudo', label: espace === 'adulte' ? prof.nomReel || prof.pseudo : prof.pseudo, emoji: prof.avatar, hint: pu.pseudoAide },
              { value: 'anonyme', label: pu.anonyme, emoji: '🌙', hint: pu.anonymeAide },
            ]}
          />
        ) : (
          <Note icon="eye-off">{pu.profilPrive}</Note>
        )}
      </Card>
      <Note icon="shield">{t.communaute.regles}</Note>
      {msg ? <Note tone={msg.tone} icon={msg.tone === 'info' ? 'check-circle' : 'alert-triangle'}>{msg.text}</Note> : null}
      <Button label={pu.voirApercu} icon="eye" onPress={() => setStep(1)} disabled={!ready} />
      {repo ? <Button label={pu.brouillon} kind="secondary" icon="save" onPress={saveDraft} disabled={!texte.trim()} /> : null}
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
