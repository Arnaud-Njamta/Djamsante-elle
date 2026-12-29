// Discussion de groupe. Relue toutes les quelques secondes tant que l'écran est ouvert ; rien n'est gardé sur le téléphone.
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { detecteDetresse } from '../../community/distress.ts';
import type { MessageSalon, Texte, VueSalon } from '../../community/echanges.ts';
import { LIMITES } from '../../community/moderation.ts';
import { fill } from '../../i18n/index.ts';
import { DEMONSTRATION, discussions, useAction } from '../../state/compte';
import { Fond } from '../../ui/Fond';
import { useSession } from '../../state/session';
import { Alerte, Echec, versCommunaute } from '../../ui/compte';
import { Button, Card, Note, TopBar, Txt } from '../../ui/components';
import { DemoBanner } from '../../ui/DemoBanner';
import { DistressCard } from '../../ui/DistressCard';
import { BandeauPresence, heure, jourDe, nomDe, useMenuTexte } from '../../ui/echanges';
import { Input } from '../../ui/Input';
import { ActionSheet, Avatar } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { PressableScale } from '../../ui/motion';
import { REACTION_EMOJI } from '../../ui/PostCard';
import { font } from '../../ui/theme';

const RYTHME_MS = 5000;
type Ouverte = Extract<VueSalon, { inchange: false }>;

export default function EcranSalon() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useSession();
  const { t, lang, palette: p } = s;
  const x = t.echanges.salons;
  const L = useLayout();
  const insets = useSafeAreaInsets();
  const [vue, setVue] = useState<Ouverte | null>(null);
  const [anciens, setAnciens] = useState<{ messages: MessageSalon[]; suite: boolean } | null>(null);
  const [erreur, setErreur] = useState<unknown>(null);
  const [texte, setTexte] = useState('');
  const [cite, setCite] = useState<Texte | null>(null);
  const [edite, setEdite] = useState<Texte | null>(null);
  const [quitter, setQuitter] = useState(false);
  const { occupe, message, lancer } = useAction(t);
  const revision = useRef<string | undefined>(undefined);

  const lire = useCallback(async () => {
    try {
      const v = await discussions.salon(id, { revision: revision.current });
      if (!v.inchange) {
        revision.current = v.revision;
        setVue(v);
      }
      setErreur(null);
    } catch (e) {
      setErreur(e);
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void lire();
      // Écran caché ou application en arrière-plan : aucune demande ne part.
      const minuterie = setInterval(() => {
        if (AppState.currentState === 'active') void lire();
      }, RYTHME_MS);
      return () => {
        clearInterval(minuterie);
        // Au retour, tout est relu : un message supprimé entre-temps ne reste pas affiché.
        revision.current = undefined;
        setAnciens(null);
      };
    }, [lire]),
  );

  const menu = useMenuTexte({
    onReagir: true,
    apres: () => {
      setAnciens(null);
      void lire();
    },
    onRepondre: vue?.salon.ecriture === 'ouverte' ? (m) => (setEdite(null), setCite(m)) : undefined,
    onModifier: (m) => {
      setCite(null);
      setEdite(m);
      setTexte(m.texte ?? '');
    },
  });
  const plusAnciens = () =>
    lancer(async () => {
      const premier = (anciens?.messages ?? vue?.messages ?? [])[0];
      if (!premier) return;
      const v = await discussions.salon(id, { avant: premier.ordre });
      if (!v.inchange) setAnciens({ messages: [...v.messages, ...(anciens?.messages ?? [])], suite: v.suite });
    });
  const envoyer = () =>
    lancer(async () => {
      // Le champ se vide tout de suite : ce qu'elle tape pendant l'envoi n'est jamais effacé. En cas d'échec, son texte revient.
      const envoi = { texte, cite, edite };
      setTexte('');
      setCite(null);
      setEdite(null);
      try {
        if (edite) await discussions.modifier(edite.id, null, texte, edite.version);
        else await discussions.ecrire(id, texte, cite?.id ?? null);
      } catch (e) {
        setTexte((suite) => [envoi.texte, suite].filter(Boolean).join('\n').slice(0, LIMITES.reponse));
        setCite(envoi.cite);
        setEdite(envoi.edite);
        throw e;
      }
      await lire();
    });
  const entrer = () =>
    lancer(async () => {
      await discussions.entrer(id);
      await lire();
    });

  const entete = <TopBar onBack={() => (router.canGoBack() ? router.back() : versCommunaute())} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />;
  const cadre = { width: '100%', maxWidth: L.maxWidth, alignSelf: 'center', paddingHorizontal: L.gutter } as const;
  if (!vue)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: p.paper }} edges={['top', 'left', 'right']}>
      <Fond />
        {entete}
        <View style={[cadre, { paddingTop: 20 }]}>{erreur ? <Echec erreur={erreur} recharger={() => void lire()} /> : <Txt variant="muted">{t.social.etats.chargement}</Txt>}</View>
      </SafeAreaView>
    );

  const { salon, moderation } = vue;
  const messages = [...(anciens?.messages ?? []), ...vue.messages];
  const suite = anciens ? anciens.suite : vue.suite;
  const peutEcrire = salon.ecriture === 'ouverte' || !!edite;
  const detresse = detecteDetresse(texte);

  const bulle = (m: MessageSalon, i: number) => {
    const avant = messages[i - 1];
    const nouveauJour = !avant || jourDe(avant.date, t) !== jourDe(m.date, t);
    const suiteDe = !nouveauJour && avant?.auteur?.nom === m.auteur?.nom && avant?.auteur?.role === m.auteur?.role && new Date(m.date).getTime() - new Date(avant.date).getTime() < 5 * 60_000;
    const fond = m.mienne ? p.primary : m.auteur?.role === 'equipe' ? p.mint : p.surface;
    const encre = m.mienne ? p.onPrimary : m.auteur?.role === 'equipe' ? p.onMint : p.ink;
    const etat = m.etat === 'en_attente' ? x.enAttente : m.etat === 'retiree' ? x.retiree : null;
    const reactions = m.mienne ? (m.reactionsRecues ?? []) : m.mesReactions;
    return (
      <View style={{ paddingTop: suiteDe ? 3 : 12 }}>
        {nouveauJour ? (
          <Text style={{ alignSelf: 'center', fontFamily: font.bold, fontSize: 12, color: p.muted, marginBottom: 10 }}>{jourDe(m.date, t)}</Text>
        ) : null}
        <View style={{ flexDirection: m.mienne ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 8 }}>
          {m.mienne ? null : <View style={{ width: 34 }}>{suiteDe ? null : <Avatar emoji={m.auteur?.avatar ?? '🌙'} color={m.auteur?.couleur ?? p.muted} size={34} />}</View>}
          <Pressable
            onPress={() => menu.ouvrir(m)}
            disabled={!salon.membre && !m.mienne && salon.ecriture === 'pas_membre'}
            accessibilityRole="button"
            accessibilityLabel={`${m.mienne ? t.echanges.toi : nomDe(m.auteur, t)}, ${heure(m.date, lang)} : ${m.texte ?? ''}${etat ? `. ${etat}` : ''}`}
            accessibilityHint={x.actions}
            style={{ maxWidth: '80%', backgroundColor: fond, borderRadius: 20, borderBottomRightRadius: m.mienne ? 6 : 20, borderBottomLeftRadius: m.mienne ? 20 : 6, paddingHorizontal: 14, paddingVertical: 9, borderWidth: m.mienne ? 0 : 1, borderColor: p.line, opacity: m.etat === 'visible' ? 1 : 0.75 }}
          >
            {!m.mienne && !suiteDe ? <Text style={{ fontFamily: font.extrabold, fontSize: 13, color: m.auteur?.role === 'equipe' ? p.onMint : p.primary, marginBottom: 2 }}>{nomDe(m.auteur, t)}</Text> : null}
            {m.cite ? (
              <View style={{ borderLeftWidth: 3, borderLeftColor: m.mienne ? p.onPrimary : p.primary, paddingLeft: 8, marginBottom: 6, opacity: 0.85 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 12, color: encre }}>{nomDe(m.cite.auteur, t)}</Text>
                <Text numberOfLines={2} style={{ fontFamily: font.medium, fontSize: 13, color: encre }}>
                  {m.cite.extrait}
                </Text>
              </View>
            ) : null}
            <Text style={{ fontFamily: font.medium, fontSize: Math.round(16 * L.scale), lineHeight: Math.round(23 * L.scale), color: encre }}>{m.texte}</Text>
            <Text style={{ alignSelf: 'flex-end', fontFamily: font.medium, fontSize: 11, color: encre, opacity: 0.8, marginTop: 2 }}>
              {m.modifiee ? `${t.echanges.modifie} · ` : ''}
              {heure(m.date, lang)}
            </Text>
          </Pressable>
        </View>
        {reactions.length ? <Text style={{ alignSelf: m.mienne ? 'flex-end' : 'flex-start', marginLeft: 44, marginTop: 3, fontSize: 15 }}>{reactions.map((r) => REACTION_EMOJI[r]).join(' ')}</Text> : null}
        {etat ? <Text style={{ alignSelf: m.mienne ? 'flex-end' : 'flex-start', fontFamily: font.semibold, fontSize: 12, color: p.muted, marginTop: 3 }}>{etat}</Text> : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.paper }} edges={['top', 'left', 'right']}>
      <Fond />
      {entete}
      <View style={[cadre, { paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <Avatar emoji={salon.emoji} color={salon.couleur} size={46} />
        <View style={{ flex: 1 }}>
          <Txt variant="h2">{salon.titre[lang]}</Txt>
          <Text numberOfLines={salon.membre ? 1 : undefined} style={{ fontFamily: font.medium, fontSize: 13, lineHeight: 18, color: p.muted }}>
            {salon.description[lang]}
          </Text>
        </View>
        {salon.membre ? (
          <PressableScale onPress={() => setQuitter(true)} accessibilityRole="button" accessibilityLabel={x.sortir} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="user-minus" size={20} color={p.muted} />
          </PressableScale>
        ) : null}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <FlatList
          inverted={messages.length > 0}
          data={[...messages].reverse()}
          keyExtractor={(m) => m.id}
          renderItem={({ item, index }) => bulle(item, messages.length - 1 - index)}
          style={{ flex: 1 }}
          contentContainerStyle={[cadre, { paddingVertical: 14 }]}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Txt variant="muted">{salon.membre || salon.visibilite === 'apercu' ? x.videMessages : x.cacheApercu}</Txt>}
          // La liste est retournée : le pied s'affiche en haut.
          ListFooterComponent={
            <View style={{ gap: 12, paddingBottom: 4 }}>
              {DEMONSTRATION ? <DemoBanner /> : null}
              {DEMONSTRATION ? null : <BandeauPresence m={moderation} />}
              {salon.ouvert ? null : <Note icon="lock">{x.ferme}</Note>}
              {!salon.membre && messages.length ? <Txt variant="small">{x.apercu}</Txt> : null}
              {suite ? <Button label={x.anciens} kind="ghost" icon="chevron-up" onPress={plusAnciens} busy={occupe} /> : null}
            </View>
          }
        />
        <View style={{ borderTopWidth: 1, borderTopColor: p.line, backgroundColor: p.surface, paddingBottom: Math.max(10, insets.bottom), paddingTop: 10 }}>
          <View style={[cadre, { gap: 8 }]}>
            {erreur ? <Note tone="warning" icon="wifi-off">{x.coupure}</Note> : null}
            <Alerte>{message || menu.message}</Alerte>
            {detresse && peutEcrire ? (
              // Hauteur limitée : le champ reste visible au-dessus du clavier, même sur un petit téléphone.
              <ScrollView style={{ maxHeight: 230 }} keyboardShouldPersistTaps="handled">
                <DistressCard />
              </ScrollView>
            ) : null}
            {salon.ecriture === 'pas_membre' && !edite ? (
              <Card>
                {salon.entree === 'libre' && salon.ouvert ? (
                  <>
                    <Txt variant="small">{x.entrerAide}</Txt>
                    <Button label={x.entrer} icon="log-in" onPress={entrer} busy={occupe} />
                  </>
                ) : (
                  <Txt variant="muted">{x.entreeFermee}</Txt>
                )}
              </Card>
            ) : peutEcrire ? (
              <>
                {cite || edite ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: p.lavender, borderRadius: 12, paddingLeft: 12 }}>
                    <Feather name={edite ? 'edit-3' : 'corner-up-left'} size={15} color={p.primary} />
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.semibold, fontSize: 13, color: p.primary }}>
                      {edite ? x.modification : fill(x.reponseA, { nom: cite?.mienne ? t.echanges.toi : nomDe(cite?.auteur ?? null, t) })}
                    </Text>
                    <PressableScale
                      onPress={() => {
                        if (edite) setTexte('');
                        setCite(null);
                        setEdite(null);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={x.annuler}
                      style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Feather name="x" size={18} color={p.primary} />
                    </PressableScale>
                  </View>
                ) : null}
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
                  <Input
                    value={texte}
                    onChangeText={(v) => setTexte(v.slice(0, LIMITES.reponse))}
                    placeholder={x.champ}
                    placeholderTextColor={p.muted}
                    accessibilityLabel={x.champ}
                    multiline
                    style={{ flex: 1, minHeight: 48, maxHeight: 132, borderRadius: 24, borderWidth: 1, borderColor: p.line, backgroundColor: p.paper, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: font.medium, fontSize: 16, color: p.ink }}
                  />
                  <PressableScale onPress={envoyer} disabled={!texte.trim() || occupe} accessibilityRole="button" accessibilityLabel={x.envoyer} accessibilityState={{ disabled: !texte.trim() || occupe }} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: p.primary, opacity: !texte.trim() || occupe ? 0.45 : 1 }}>
                    <Feather name={edite ? 'check' : 'send'} size={20} color={p.onPrimary} />
                  </PressableScale>
                </View>
              </>
            ) : (
              <Txt variant="muted">{t.echanges.erreurs[salon.ecriture === 'salon_ferme' ? 'salon_ferme' : 'salon_lecture_seule']}</Txt>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
      {menu.menu}
      <ActionSheet
        visible={quitter}
        title={x.sortirQuestion}
        onClose={() => setQuitter(false)}
        actions={[
          {
            label: x.sortir,
            icon: 'log-out',
            tone: 'danger',
            onPress: () =>
              void lancer(async () => {
                await discussions.sortir(id);
                await lire();
              }),
          },
        ]}
      />
    </SafeAreaView>
  );
}
