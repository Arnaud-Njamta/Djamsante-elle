// Le moment du jour sur l'accueil : deux gestes, une réponse, les sept derniers jours, un fait.
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { faitDuJour } from '../content/faits.ts';
import type { RessentiComplet } from '../data/repository.ts';
import { fusionner, periodeDifficile, reponse, semaine, type Geste } from '../domain/moment.ts';
import { phaseDuJour } from '../domain/phases.ts';
import { fill, formatDayMonth } from '../i18n/index.ts';
import { useSession } from '../state/session';
import type { CycleData } from '../state/useCycle';
import { Button, Card, Txt, type IconName } from './components';
import { FadeIn, PressableScale } from './motion';
import { font } from './theme';

export const COULEUR_HUMEUR: Record<string, string> = { bien: '#3FBFA8', variable: '#F0B25E', difficile: '#8F7BE8' };
const ICONES: Record<string, IconName> = { bien: 'sun', variable: 'cloud', difficile: 'cloud-rain', bonne: 'battery-charging', moyenne: 'battery', faible: 'moon' };

function Rangee({ label, options, valeur, onChoix }: { label: string; options: Record<string, string>; valeur: string | null; onChoix: (v: string | null) => void }) {
  const { palette: p } = useSession();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 10 }}>
      {Object.entries(options).map(([k, nom]) => {
        const on = valeur === k;
        const couleur = COULEUR_HUMEUR[k] ?? p.primary;
        return (
          <PressableScale
            key={k}
            onPress={() => onChoix(on ? null : k)}
            accessibilityRole="radio"
            accessibilityLabel={nom}
            accessibilityState={{ selected: on, checked: on }}
            pressedScale={0.92}
            containerStyle={{ flex: 1 }}
            style={{ alignItems: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 4, minHeight: 92, borderRadius: 22, borderWidth: 2, borderColor: on ? couleur : 'transparent', backgroundColor: on ? p.surface : p.lavender }}
          >
            <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? couleur : p.surface }}>
              <Feather name={ICONES[k]} size={20} color={on ? (COULEUR_HUMEUR[k] ? '#16112B' : p.onPrimary) : p.primary} />
            </View>
            <Text style={{ fontFamily: font.bold, fontSize: 13.5, textAlign: 'center', color: p.ink }}>{nom}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function MomentDuJour({ c }: { c: CycleData }) {
  const { t, lang, repo, profil, bump, palette: p, discret } = useSession();
  const x = t.moment;
  // Geste en cours d'écriture : affiché tout de suite, oublié dès que la base a été relue.
  const [local, setLocal] = useState<{ lu: RessentiComplet[]; geste: Geste } | null>(null);
  const [etat, setEtat] = useState<'rien' | 'ok' | 'erreur'>('rien');
  const file = useRef<Promise<void>>(Promise.resolve());
  if (!repo || !profil || c.loading) return null;

  const base = c.ressentis.find((r) => r.date === c.today);
  const geste = local?.lu === c.ressentis ? local.geste : {};
  const { humeur = null, energie = null } = { ...base, ...geste };
  const phase = phaseDuJour(c.today, c.periodes, c.forecast, c.today)?.phase ?? null;
  const rep = reponse({ humeur, energie, phase, motifs: c.motifs });
  const jours = semaine(c.ressentis, c.today);
  const fait = faitDuJour(c.today, phase, profil.type_profil);

  const noter = (g: Geste) => {
    setLocal({ lu: c.ressentis, geste: { ...geste, ...g } });
    // L'un après l'autre : deux gestes rapides ne s'écrasent pas.
    file.current = file.current.then(async () => {
      try {
        const actuel = (await repo.listRessentis()).find((r) => r.date === c.today);
        await repo.saveRessenti(fusionner(actuel, c.today, g));
        setEtat('ok');
        bump();
      } catch {
        setLocal(null);
        setEtat('erreur');
      }
    });
  };

  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 14 }}>
        <View>
          <Txt variant="h2">{x.titre}</Txt>
          <Txt variant="small">{x.sousTitre}</Txt>
        </View>
        <Rangee label={x.titre} options={x.humeurs} valeur={humeur} onChoix={(v) => noter({ humeur: v })} />
        {humeur || energie ? (
          <FadeIn style={{ gap: 14 }}>
            <Txt variant="h3">{x.energie}</Txt>
            <Rangee label={x.energie} options={x.energies} valeur={energie} onChoix={(v) => noter({ energie: v })} />
          </FadeIn>
        ) : null}
        {etat === 'erreur' ? <Txt color={p.danger}>{x.erreur}</Txt> : null}
        {rep ? (
          <View accessibilityLiveRegion="polite" style={{ backgroundColor: p.lavender, borderRadius: 18, padding: 16, gap: 4 }}>
            <Txt>{rep.cle === 'habituel' ? fill(x.reponses.habituel, { a: rep.a, b: rep.b }) : x.reponses[rep.cle]}</Txt>
            {etat === 'ok' ? <Txt variant="small">{x.enregistre}</Txt> : null}
          </View>
        ) : null}
        {rep ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button label={x.detail} kind="ghost" icon="edit-3" onPress={() => router.push('/ressenti')} />
            {humeur === 'difficile' ? <Button label={x.ecrire} kind="ghost" icon="book" onPress={() => router.push('/journal')} /> : null}
          </View>
        ) : null}
        {jours.some((j) => j.note) ? (
          <View style={{ gap: 8 }}>
            <Txt variant="small">{x.semaine}</Txt>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {jours.map((j) => (
                <View key={j.date} accessible accessibilityLabel={`${formatDayMonth(lang, j.date)} : ${j.humeur ? (x.humeurs[j.humeur as keyof typeof x.humeurs] ?? x.noteSeule) : j.note ? x.noteSeule : x.rien}`} style={{ alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: j.humeur ? COULEUR_HUMEUR[j.humeur] : j.note ? p.primary2 : p.line, backgroundColor: j.humeur ? COULEUR_HUMEUR[j.humeur] : 'transparent' }} />
                  <Text style={{ fontFamily: j.date === c.today ? font.extrabold : font.medium, fontSize: 12, color: p.muted }}>{Number(j.date.slice(8))}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      {periodeDifficile(c.ressentis, c.today) ? (
        <Card style={{ backgroundColor: p.lavender, borderColor: p.lavender }}>
          <Txt variant="h2">{x.difficile.titre}</Txt>
          <Txt>{x.difficile.texte}</Txt>
          <Button label={x.ecrire} icon="book" onPress={() => router.push('/journal')} />
          <Button label={x.difficile.bouton} kind="ghost" icon="phone" onPress={() => router.push('/aide')} />
        </Card>
      ) : null}

      {discret ? null : (
        <Card style={{ backgroundColor: p.mint, borderColor: p.mint }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Feather name="feather" size={16} color={p.onMint} />
            <Txt variant="eyebrow" color={p.onMint}>
              {x.savais}
            </Txt>
          </View>
          <Txt variant="h3" color={p.onMint}>
            {fait[lang]}
          </Txt>
          {fait.article ? <Button label={x.enSavoirPlus} kind="ghost" icon="arrow-right" onPress={() => router.push(`/article/${fait.article}`)} /> : null}
        </Card>
      )}
    </View>
  );
}
