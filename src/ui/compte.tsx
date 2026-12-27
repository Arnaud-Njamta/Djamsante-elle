// Pièces communes aux écrans du compte en ligne.
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { CodeAPresenter } from '../community/compteTelephone.ts';
import { TEXTES_COMPTE } from '../community/compteTextes.ts';
import { fill } from '../i18n/index.ts';
import { compte, texteErreur, useAction } from '../state/compte';
import { useSession } from '../state/session';
import { Button, Card, Note, Screen, TopBar, Txt } from './components';
import { CheckRow } from './kit';
import { PhraseInput } from './PhraseInput';
import { PinPad } from './PinPad';
import { formatWait } from './PrivateGate';
import { font } from './theme';

export const versCommunaute = () => router.dismissTo('/communaute');

export function PageCompte({ titre, children, scroll }: { titre?: string; children: ReactNode; scroll?: boolean }) {
  const s = useSession();
  return (
    <Screen scroll={scroll} header={<TopBar onBack={() => (router.canGoBack() ? router.back() : versCommunaute())} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />}>
      <Note tone="warning" icon="tool">
        {s.t.compte.essai}
      </Note>
      {titre ? <Txt variant="title">{titre}</Txt> : null}
      {children}
    </Screen>
  );
}

export function Alerte({ children }: { children: string }) {
  return children ? (
    <View accessibilityRole="alert">
      <Note tone="warning" icon="alert-triangle">
        {children}
      </Note>
    </View>
  ) : null;
}

/** Rien à montrer sans le serveur : dire pourquoi, et permettre de réessayer. */
export function Echec({ erreur, recharger }: { erreur: unknown; recharger: () => void }) {
  const { t } = useSession();
  return (
    <Card>
      <Alerte>{texteErreur(t, erreur)}</Alerte>
      <Button label={t.social.etats.reessayer} kind="secondary" icon="refresh-cw" onPress={recharger} />
    </Card>
  );
}

export function Fait({ titre, texte }: { titre: string; texte?: string }) {
  const { t } = useSession();
  return (
    <PageCompte titre={titre}>
      {texte ? <Note icon="check-circle">{texte}</Note> : null}
      <Button label={t.compte.retourCommunaute} icon="check" onPress={versCommunaute} />
    </PageCompte>
  );
}

/** Garde l'espacement de l'écran quand plusieurs blocs dépendent d'une même condition. */
export function Pile({ children }: { children: ReactNode }) {
  return <View style={{ gap: 14 }}>{children}</View>;
}

/** Code de récupération, un groupe numéroté par case : les mêmes numéros servent à la vérification. */
function CodeGroupe({ code }: { code: string }) {
  const p = useSession().palette;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
      {code.split('-').map((g, i) => (
        <View key={i} accessible accessibilityLabel={`${i + 1} : ${[...g].join(' ')}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: p.line, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: p.muted }}>{i + 1}</Text>
          <Text selectable={false} style={{ fontFamily: font.extrabold, fontSize: 24, lineHeight: 34, letterSpacing: 2, color: p.ink }}>
            {g}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Code court ou chiffres à comparer. Les captures d'écran sont déjà bloquées. */
export function GrandCode({ children }: { children: string }) {
  const p = useSession().palette;
  return (
    <Text accessibilityLabel={[...children].join(' ')} selectable={false} style={{ textAlign: 'center', fontFamily: font.extrabold, fontSize: 36, lineHeight: 50, letterSpacing: 3, color: p.ink }}>
      {children}
    </Text>
  );
}

export function Champ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="h3">{label}</Txt>
      <PhraseInput value={value} onChangeText={onChange} autoCapitalize="characters" accessibilityLabel={label} />
    </View>
  );
}

/** Redemande le code de l'application : un proche qui tient le téléphone ouvert ne peut pas aller plus loin. */
export function DemanderCode({ pourquoi, onOk }: { pourquoi: string; onOk: () => Promise<void> | void }) {
  const s = useSession();
  const { t } = s;
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const verifier = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await s.verifierCode(pin);
      if (r.status === 'ok') return await onOk();
      const attente = r.status === 'wrong' || r.status === 'locked' ? r.waitMs : 0;
      setMsg([r.status === 'locked' ? '' : t.code.incorrect, attente ? fill(t.code.attente, { temps: formatWait(attente, s.lang) }) : ''].filter(Boolean).join(' '));
    } catch (e) {
      setMsg(texteErreur(t, e));
    } finally {
      setPin('');
      setBusy(false);
    }
  };
  return (
    <Screen header={<TopBar onBack={() => router.back()} onHelp={() => router.push('/aide')} onQuickExit={s.quickExit} />} scroll={false}>
      <View style={{ flex: 1, justifyContent: 'flex-end', gap: 14, paddingBottom: 12 }}>
        <Txt variant="h2" center>
          {pourquoi}
        </Txt>
        {msg ? (
          <Txt center color={s.palette.danger}>
            {msg}
          </Txt>
        ) : null}
        <PinPad value={pin} onChange={setPin} onSubmit={verifier} busy={busy} label={pourquoi} errorKey={msg || undefined} />
      </View>
    </Screen>
  );
}

/** Conséquences, code à noter, puis deux groupes à retaper. Rien n'est confirmé sans accord explicite. */
export function PresenterCode({ presente, remplace }: { presente: CodeAPresenter; remplace?: boolean }) {
  const { t, lang } = useSession();
  const c = t.compte.code;
  const x = TEXTES_COMPTE[lang];
  const [etape, setEtape] = useState<'noter' | 'verifier' | 'fait'>('noter');
  const [accepte, setAccepte] = useState(false);
  const [saisies, setSaisies] = useState(['', '']);
  const { occupe, message, lancer } = useAction(t);

  if (etape === 'fait') return <Fait titre={c.fait} texte={c.faitTexte} />;
  if (etape === 'verifier')
    return (
      <PageCompte titre={c.etape}>
        <Txt variant="muted">{x.verifier}</Txt>
        <Card>
          {presente.groupes.map((g, i) => (
            <Champ key={g} label={fill(c.groupe, { n: g + 1 })} value={saisies[i]} onChange={(v) => setSaisies(saisies.map((s, k) => (k === i ? v : s)))} />
          ))}
        </Card>
        <Alerte>{message}</Alerte>
        <Button
          label={c.confirmer}
          icon="check"
          busy={occupe}
          disabled={saisies.some((s) => !s.trim())}
          onPress={() =>
            lancer(async () => {
              await compte.confirmerCode(saisies, accepte);
              setEtape('fait');
            })
          }
        />
        <Button label={c.revoir} kind="ghost" onPress={() => setEtape('noter')} />
      </PageCompte>
    );
  return (
    <PageCompte titre={x.titre}>
      <Txt variant="muted">{x.role}</Txt>
      <Card>
        <CodeGroupe code={presente.code} />
      </Card>
      <Card>
        {x.consequences.map((q) => (
          <Ligne key={q}>
            {q}
          </Ligne>
        ))}
        {remplace ? <Ligne>{x.renouveler}</Ligne> : null}
      </Card>
      <Note icon="info">{c.attention}</Note>
      <CheckRow checked={accepte} onChange={setAccepte} label={x.accepter} />
      <Button label={c.suite} icon="arrow-right" disabled={!accepte} onPress={() => setEtape('verifier')} />
    </PageCompte>
  );
}

function Ligne({ children }: { children: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Txt>•</Txt>
      <Txt style={{ flex: 1 }}>{children}</Txt>
    </View>
  );
}
