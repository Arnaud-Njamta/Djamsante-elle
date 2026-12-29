import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Stepper } from '../../ui/choices';
import { fill } from '../../i18n/index.ts';
import { Alert, Share, View } from 'react-native';
import { SITUATIONS, type Situation } from '../../domain/prevision.ts';
import { classifyProfile, type PremieresRegles } from '../../domain/profile.ts';
import type { Lang } from '../../i18n/index.ts';
import { PUBLIQUE } from '../../version.ts';
import { DEMONSTRATION } from '../../state/compte';
import { useSession } from '../../state/session';
import { Button, Card, Choice, Divider, Note, Pill, Screen, ToggleRow, TopBar, Txt } from '../../ui/components';
import { font, radius, type ThemePref } from '../../ui/theme';
import { community, type Scenario } from '../../community/api.ts';
import { Chip } from '../../ui/kit';
import { Input } from '../../ui/Input';

const SCENARIOS: { id: Scenario; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'lent', label: 'Réseau lent' },
  { id: 'vide', label: 'Vide' },
  { id: 'hors_ligne', label: 'Hors ligne' },
  { id: 'erreur', label: 'Erreur serveur' },
];

/** Panneau de démonstration (prototype seulement) : scénarios réseau, design system, espace modération. */
function PrototypePanel() {
  const [sc, setSc] = useState<Scenario>(community.scenario);
  if (!community.demo || PUBLIQUE) return null;
  // Avec un serveur d'essai, les écrans remplis de messages inventés sont fermés : seul le design system reste.
  if (!DEMONSTRATION) return <Button label="Design system" kind="secondary" icon="layers" onPress={() => router.push('/design-system')} />;
  return (
    <Card>
      <Pill label="Prototype · démonstration" />
      <Txt variant="h2">Scénarios de démonstration</Txt>
      <Txt variant="muted">Simule l’état du service communautaire pour présenter les écrans de chargement, vides, hors ligne et d’erreur.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {SCENARIOS.map((x) => (
          <Chip
            key={x.id}
            label={x.label}
            on={sc === x.id}
            onPress={() => {
              community.scenario = x.id;
              setSc(x.id);
            }}
          />
        ))}
      </View>
      <Button label="Design system" kind="secondary" icon="layers" onPress={() => router.push('/design-system')} />
      <Button label="Espace modération (équipe)" kind="secondary" icon="shield" onPress={() => router.push('/admin')} />
    </Card>
  );
}

export default function Profil() {
  const s = useSession();
  const { t, palette: p, profil, repo } = s;
  const pr = t.profil;
  const [pseudo, setPseudo] = useState(profil?.pseudo ?? '');
  const [year, setYear] = useState(profil?.annee_naissance ? String(profil.annee_naissance) : '');
  const [premieres, setPremieres] = useState<PremieresRegles | null>(profil?.premieres_regles ?? null);
  const [cycle, setCycle] = useState<number | null>(profil?.duree_cycle_habituelle ?? null);
  const [contraception, setContraception] = useState<string | null>(profil?.contraception ?? null);
  const [masquer, setMasquer] = useState(!!profil?.masquer_estimation);
  const [situation, setSituation] = useState<Situation>(profil?.situation ?? 'aucune');
  const [fertile, setFertile] = useState(!!profil?.periode_fertile);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement ou resynchronisation asynchrone des données, voulu
    setPseudo(profil?.pseudo ?? '');
    setYear(profil?.annee_naissance ? String(profil.annee_naissance) : '');
    setPremieres(profil?.premieres_regles ?? null);
    setContraception(profil?.contraception ?? null);
    setMasquer(!!profil?.masquer_estimation);
    setSituation(profil?.situation ?? 'aucune');
    setFertile(!!profil?.periode_fertile);
  }, [profil]);

  const saveProfil = async () => {
    if (!profil) return;
    const currentYear = new Date().getFullYear();
    const y = /^\d{4}$/.test(year) && Number(year) <= currentYear - 7 && Number(year) >= currentYear - 100 ? Number(year) : null;
    await s.saveProfil({
      ...profil,
      pseudo: pseudo.trim() || null,
      annee_naissance: y,
      premieres_regles: premieres,
      duree_cycle_habituelle: cycle,
      contraception,
      masquer_estimation: masquer,
      situation,
      periode_fertile: fertile,
      // Une correction d'âge réapplique immédiatement la règle de classification (section 2).
      type_profil: classifyProfile({ birthYear: y, premieresRegles: premieres, currentYear }),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const exportData = async () => {
    if (!repo) return;
    const data = await repo.exportAll();
    // Partage explicite par le menu du système, après une action de l'utilisatrice (F10.5).
    await Share.share({ message: JSON.stringify(data, null, 2) });
  };

  const wipe = () =>
    Alert.alert(pr.effacer1, DEMONSTRATION ? pr.effacer1Texte : `${pr.effacer1Texte}\n\n${t.compte.effacerTelephone}`, [
      { text: t.common.annuler, style: 'cancel' },
      {
        text: t.common.continuer,
        style: 'destructive',
        onPress: () =>
          Alert.alert(pr.effacer2, pr.effacer2Texte, [
            { text: t.common.annuler, style: 'cancel' },
            {
              text: pr.effacerOui,
              style: 'destructive',
              onPress: async () => {
                const ok = await s.wipe();
                Alert.alert(ok ? pr.efface : pr.effaceIncomplet);
                router.replace('/langue');
              },
            },
          ]),
      },
    ]);

  return (
    <Screen header={<TopBar onHelp={() => router.push('/aide')} onQuickExit={s.unlocked ? s.quickExit : undefined} />}>
      <Txt variant="eyebrow">{pr.eyebrow}</Txt>
      <Txt variant="title">{pr.titre}</Txt>
      <Txt variant="muted">{pr.sousTitre}</Txt>

      {s.unlocked && profil ? (
        <Card>
          <Txt variant="h2">{pr.profil}</Txt>
          <Pill label={pr.types[profil.type_profil]} tone="mint" />
          <Txt variant="h3">{pr.pseudo}</Txt>
          <Input
            value={pseudo}
            onChangeText={(v) => setPseudo(v.slice(0, 30))}
            placeholder={pr.pseudoPlaceholder}
            placeholderTextColor={p.muted}
            accessibilityLabel={pr.pseudo}
            style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, color: p.ink }}
          />
          <Txt variant="h3">{pr.anneeNaissance}</Txt>
          <Input
            value={year}
            onChangeText={(v) => setYear(v.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad"
            accessibilityLabel={pr.anneeNaissance}
            placeholder={t.questionnaire.agePlaceholder}
            placeholderTextColor={p.muted}
            style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 14, fontFamily: font.regular, fontSize: 16, color: p.ink }}
          />
          <Txt variant="h3">{t.questionnaire.premieres}</Txt>
          <Choice<PremieresRegles>
            value={premieres}
            onChange={setPremieres}
            options={[
              { value: 'oui', label: t.questionnaire.premieresOui },
              { value: 'pas_encore', label: t.questionnaire.premieresPasEncore },
              { value: 'ne_sait_pas', label: t.questionnaire.premieresNeSaitPas },
            ]}
          />
          {premieres === 'oui' ? (
            <>
              <Txt variant="h3">{t.questionnaire.dureeCycle}</Txt>
              <Stepper value={cycle} onChange={setCycle} min={15} max={90} initial={28} unit={(n) => fill(t.questionnaire.jours, { n })} unknownLabel={t.questionnaire.nsp} />
              {/* Même question que le questionnaire adulte ; une réponse déjà donnée reste toujours modifiable. */}
              {profil.type_profil === 'adulte' || profil.contraception ? (
                <>
                  <Txt variant="h3">{t.questionnaire.contraception}</Txt>
                  <Txt variant="small">{t.questionnaire.contraceptionAide}</Txt>
                  <Choice
                    label={t.questionnaire.contraception}
                    value={contraception}
                    onChange={(v) => setContraception(contraception === v ? null : v)}
                    options={Object.entries(t.questionnaire.contraceptions).map(([value, label]) => ({ value, label }))}
                  />
                </>
              ) : null}
              {profil.type_profil === 'adulte' ? (
                <>
                  <Txt variant="h3">{t.suivi.situation.titre}</Txt>
                  <Txt variant="small">{t.suivi.situation.aide}</Txt>
                  <Choice<Situation> label={t.suivi.situation.titre} value={situation} onChange={setSituation} options={SITUATIONS.map((value) => ({ value, label: t.suivi.situation[value] }))} />
                </>
              ) : null}
              <ToggleRow title={pr.masquerEstimation} subtitle={pr.masquerEstimationSous} value={masquer} onChange={setMasquer} />
              {profil.type_profil === 'adulte' ? <ToggleRow title={t.suivi.fertile.afficher} subtitle={t.suivi.fertile.afficherSous} value={fertile} onChange={setFertile} /> : null}
            </>
          ) : null}
          <Button label={saved ? pr.sauve : pr.sauver} icon="check" onPress={saveProfil} />
        </Card>
      ) : s.hasPin ? (
        <Card>
          <Txt variant="muted">{t.code.verrouille}</Txt>
          <Button label={t.code.deverrouiller} icon="unlock" onPress={() => router.push('/accueil')} />
        </Card>
      ) : (
        <Card>
          <Txt variant="muted">{t.code.pasDeCode}</Txt>
          <Button label={t.code.creer} icon="lock" onPress={() => router.push('/questionnaire')} />
        </Card>
      )}

      <Card>
        <Txt variant="h3">{pr.langue}</Txt>
        <Choice<Lang> value={s.lang} onChange={(l) => s.setLang(l)} options={[{ value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }]} />
        <Txt variant="h3">{pr.theme}</Txt>
        <Choice<ThemePref>
          value={s.themePref}
          onChange={(v) => s.setThemePref(v)}
          options={[
            { value: 'systeme', label: pr.themeSysteme },
            { value: 'clair', label: pr.themeClair },
            { value: 'sombre', label: pr.themeSombre },
          ]}
        />
        <Divider />
        <ToggleRow title={pr.discret} subtitle={pr.discretSous} value={s.discret} onChange={(v) => s.setDiscret(v)} />
      </Card>

      {/* Deux options pas encore construites : elles ne s'affichent pas dans la version des magasins. */}
      {s.unlocked && !PUBLIQUE ? (
        <Card>
          <Txt variant="h2">{pr.consentements}</Txt>
          <ToggleRow title={pr.ia} subtitle={pr.iaSous} value={false} onChange={() => {}} disabled />
          <ToggleRow title={pr.sauvegarde} subtitle={pr.sauvegardeSous} value={false} onChange={() => {}} disabled />
        </Card>
      ) : null}

      <Card>
        <Txt variant="h2">{pr.donnees}</Txt>
        <Button label={t.confidentialite.bouton} kind="secondary" icon="shield" onPress={() => router.push('/confidentialite')} />
        {s.unlocked ? (
          <>
            <Button label={t.suivi.rappels.bouton} kind="secondary" icon="bell" onPress={() => router.push('/rappels')} />
            <Button label={t.suivi.bilan.bouton} kind="secondary" icon="file-text" onPress={() => router.push('/bilan')} />
            <Button label={pr.exporter} kind="secondary" icon="share" onPress={exportData} />
            <Button label={t.code.changer} kind="secondary" icon="key" onPress={() => router.push('/changer-code')} />
            <Button label={s.phraseActive ? t.secours.titreActive : t.secours.titre} kind="secondary" icon="life-buoy" onPress={() => router.push('/phrase-secours')} />
            <Button label={pr.verrouiller} kind="secondary" icon="lock" onPress={s.lock} />
          </>
        ) : null}
        {!DEMONSTRATION && s.unlocked ? <Button label={t.compte.supprimer.bouton} kind="danger" icon="user-x" onPress={() => router.push('/compte/supprimer')} /> : null}
        {s.hasPin || s.accueil !== 'aucun' ? <Button label={pr.effacer} kind="danger" icon="trash-2" onPress={wipe} /> : null}
        {s.unlocked && s.encrypted === false ? <Note tone="warning">{pr.nonChiffre}</Note> : null}
      </Card>

      <PrototypePanel />

      {__DEV__ ? (
        <View>
          <Button label={pr.preuve} kind="ghost" icon="cpu" onPress={() => router.push('/preuve')} />
        </View>
      ) : null}
    </Screen>
  );
}
