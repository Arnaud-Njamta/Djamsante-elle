// Espace modération (PROTOTYPE) : vision fonctionnelle de l'outil web de l'équipe.
// En production : application web séparée, comptes nominatifs, double authentification, journal d'audit
// conservé côté serveur. L'équipe ne voit que des pseudonymes : ni âge exact, ni calendrier, ni journal.
// Outil interne : textes en français uniquement.
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cercleById, moderation, type ActionModeration, type Auteur, type ElementFile } from '../community/api.ts';
import type { MotifSignalement } from '../community/moderation.ts';
import { useSession } from '../state/session';
import { Button, Card, Grid, IconButton, Note, Pill, Txt, type IconName } from '../ui/components';
import { Avatar, CheckRow, Chip } from '../ui/kit';
import { useLayout } from '../ui/layout';
import { FadeIn, PressableScale } from '../ui/motion';
import { timeAgo } from '../ui/PostCard';
import { EmptyState, ErrorState, SkeletonCard, useRemote } from '../ui/states';
import { font, radius } from '../ui/theme';
import { Input } from '../ui/Input';

type Section = 'tableau' | 'file' | 'signalements' | 'articles' | 'question' | 'comptes' | 'historique';
const SECTIONS: { id: Section; label: string; icon: IconName }[] = [
  { id: 'tableau', label: 'Tableau de bord', icon: 'grid' },
  { id: 'file', label: 'À valider', icon: 'inbox' },
  { id: 'signalements', label: 'Signalements', icon: 'flag' },
  { id: 'articles', label: 'Articles soumis', icon: 'file-text' },
  { id: 'question', label: 'Question du jour', icon: 'help-circle' },
  { id: 'comptes', label: 'Comptes', icon: 'users' },
  { id: 'historique', label: 'Historique', icon: 'clock' },
];
const ACTION_LABEL: Record<ActionModeration, string> = {
  valider: 'Validé',
  refuser: 'Refusé',
  demander_modif: 'Modification demandée',
  masquer: 'Masqué',
  retablir: 'Rétabli',
  selectionner: 'Sélectionnée',
  ne_pas_retenir: 'Non retenue',
  classer: 'Classé sans suite',
  avertir: 'Avertissement',
  suspendre: 'Suspendu',
  reactiver: 'Réactivé',
};
const MOTIF_LABEL: Record<MotifSignalement, string> = {
  danger: 'Personne en danger',
  harcelement: 'Harcèlement',
  donnees_perso: 'Informations personnelles',
  faux_conseil: 'Conseil de santé dangereux',
  vente: 'Vente ou publicité',
  inapproprie: 'Contenu inapproprié',
  autre: 'Autre',
};
const MOTIFS_RAPIDES = ['Hors charte', 'Information personnelle', 'Conseil médical à vérifier', 'Vente interdite', 'Propos blessants', 'Hors sujet'];
const INDICE: Record<string, { label: string; tone: 'period' | 'lavender' | 'mint' }> = {
  ado: { label: 'Espace 13-17 ans', tone: 'period' },
  detresse: { label: 'Possible détresse', tone: 'period' },
  sensible: { label: 'Sujet sensible', tone: 'lavender' },
};

function Who({ a, date, extra }: { a: Auteur; date: string; extra?: string }) {
  const { palette: p, lang } = useSession();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Avatar emoji={a.avatar} color={a.couleur} size={34} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.extrabold, fontSize: 14, color: p.ink }}>{a.anonyme ? 'Anonyme (pseudonyme masqué au public)' : a.nom}</Text>
        <Text style={{ fontFamily: font.medium, fontSize: 12, color: p.muted }}>
          {timeAgo(date, lang)}
          {extra ? ` · ${extra}` : ''}
        </Text>
      </View>
    </View>
  );
}

/** Panneau de décision : motif obligatoire pour refuser ou demander une modification. */
function Decision({ onDecide, validateLabel = 'Valider', canValidate = true, extra }: { onDecide: (a: ActionModeration, motif?: string) => Promise<void>; validateLabel?: string; canValidate?: boolean; extra?: ReactNode }) {
  const { palette: p } = useSession();
  const [mode, setMode] = useState<'refuser' | 'demander_modif' | 'masquer' | null>(null);
  const [motif, setMotif] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (a: ActionModeration, m?: string) => {
    setBusy(true);
    try {
      await onDecide(a, m);
    } finally {
      setBusy(false);
    }
  };
  if (mode)
    return (
      <View style={{ gap: 10, backgroundColor: p.paper, borderRadius: 16, padding: 14 }}>
        <Txt variant="h3">{mode === 'refuser' ? 'Motif du refus' : mode === 'masquer' ? 'Motif du masquage' : 'Modification demandée'}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {MOTIFS_RAPIDES.map((m) => (
            <Chip key={m} label={m} on={motif === m} onPress={() => setMotif(m)} />
          ))}
        </View>
        <Input
          value={motif}
          onChangeText={setMotif}
          placeholder="Motif envoyé à l’autrice, avec bienveillance"
          placeholderTextColor={p.muted}
          accessibilityLabel="Motif"
          style={{ borderWidth: 1, borderColor: p.line, borderRadius: radius.chip, padding: 12, fontFamily: font.regular, fontSize: 15, color: p.ink, backgroundColor: p.surface }}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button label="Confirmer" kind={mode === 'demander_modif' ? 'secondary' : 'danger'} icon="check" busy={busy} disabled={!motif.trim()} onPress={() => go(mode, motif.trim())} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Annuler" kind="ghost" onPress={() => setMode(null)} />
          </View>
        </View>
      </View>
    );
  return (
    <View style={{ gap: 10 }}>
      {extra}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <View style={{ minWidth: 150, flexGrow: 1 }}>
          <Button label={validateLabel} icon="check" busy={busy} disabled={!canValidate} onPress={() => go('valider')} />
        </View>
        <View style={{ minWidth: 150, flexGrow: 1 }}>
          <Button label="Demander une modification" kind="secondary" icon="edit-3" onPress={() => setMode('demander_modif')} />
        </View>
        <View style={{ minWidth: 110, flexGrow: 1 }}>
          <Button label="Refuser" kind="danger" icon="x" onPress={() => setMode('refuser')} />
        </View>
      </View>
    </View>
  );
}

function ItemCard({ it, onDone }: { it: ElementFile; onDone: () => void }) {
  const { palette: p } = useSession();
  const c = it.cercle ? cercleById(it.cercle) : undefined;
  const detresse = it.indices.includes('detresse');
  return (
    <Card style={it.priorite === 'haute' ? { borderLeftWidth: 5, borderLeftColor: p.period } : undefined}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Pill label={it.kind === 'reponse' ? 'Réponse' : it.kind === 'article' ? 'Article' : 'Publication'} />
        {c ? <Pill label={`${c.emoji} ${c.id.replace('_', ' ')}`} tone="mint" /> : null}
        {it.indices.map((x) => (
          <Pill key={x} label={INDICE[x]?.label ?? x} tone={INDICE[x]?.tone ?? 'lavender'} />
        ))}
        {it.priorite === 'haute' ? <Pill label="Priorité : objectif < 12 h" tone="period" /> : null}
      </View>
      <Who a={it.auteur} date={it.date} extra={it.espace === 'ado' ? 'espace 13-17 ans' : 'espace adultes'} />
      {it.titre ? <Txt variant="h2">{it.titre}</Txt> : null}
      <Txt>{it.texte}</Txt>
      {detresse ? <Note tone="danger" icon="alert-octagon">Protocole détresse : répondre avec les numéros d’aide, prévenir la responsable de garde, ne pas publier sans avis.</Note> : null}
      <Decision
        onDecide={async (a, m) => {
          await moderation.decider(it.kind, it.id, a, m);
          onDone();
        }}
      />
    </Card>
  );
}

function ArticleCard({ it, onDone }: { it: ElementFile; onDone: () => void }) {
  const [check, setCheck] = useState({ exact: false, perso: false, ton: false });
  const all = check.exact && check.perso && check.ton;
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Pill label="Article soumis" />
        <Pill label="Témoignage de membre" tone="period" />
      </View>
      <Who a={it.auteur} date={it.date} />
      <Txt variant="h2">{it.titre}</Txt>
      {it.texte.split('\n').filter(Boolean).map((x, i) => (
        <Txt key={i}>{x}</Txt>
      ))}
      <Card style={{ gap: 4 }}>
        <Txt variant="h3">Relecture éditoriale</Txt>
        <CheckRow checked={check.exact} onChange={(v) => setCheck({ ...check, exact: v })} label="Exactitude médicale vérifiée (ou relue par le comité)" />
        <CheckRow checked={check.perso} onChange={(v) => setCheck({ ...check, perso: v })} label="Aucune information qui permet d’identifier quelqu’un" />
        <CheckRow checked={check.ton} onChange={(v) => setCheck({ ...check, ton: v })} label="Ton bienveillant, sans promesse ni conseil dangereux" />
      </Card>
      <Decision
        validateLabel="Publier dans le magazine"
        canValidate={all}
        onDecide={async (a, m) => {
          await moderation.decider('article', it.id, a, m);
          onDone();
        }}
      />
    </Card>
  );
}

function Kpi({ label, value, hint, tone, icon, onPress }: { label: string; value: string | number; hint?: string; tone?: 'period' | 'teal'; icon: IconName; onPress?: () => void }) {
  const { palette: p } = useSession();
  const c = tone === 'period' ? p.period : tone === 'teal' ? p.teal : p.primary;
  return (
    <Card fill onPress={onPress} label={label}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt variant="small">{label}</Txt>
        <Feather name={icon} size={18} color={c} />
      </View>
      <Text style={{ fontFamily: font.extrabold, fontSize: 38, color: c, letterSpacing: -1 }}>{value}</Text>
      {hint ? <Txt variant="small">{hint}</Txt> : null}
    </Card>
  );
}

function Loading({ r }: { r: { loading: boolean; error: 'hors_ligne' | 'serveur' | null; reload: () => void } }) {
  if (r.error) return <ErrorState kind={r.error} onRetry={r.reload} />;
  return <SkeletonCard />;
}

function Content({ section, go, v, bump }: { section: Section; go: (s: Section) => void; v: number; bump: () => void }) {
  const { palette: p, lang } = useSession();
  const L = useLayout();
  const tab = useRemote(() => moderation.tableau(), [v]);
  const file = useRemote(() => moderation.file(), [v]);
  const sig = useRemote(() => moderation.signalements(), [v]);
  const qs = useRemote(() => moderation.reponsesQuestion(), [v]);
  const comptes = useRemote(() => moderation.comptes(), [v]);
  const hist = useRemote(() => moderation.historique(), [v]);

  if (section === 'tableau') {
    if (!tab.data) return <Loading r={tab} />;
    const d = tab.data;
    return (
      <>
        <Grid cols={L.split ? 3 : L.wide ? 3 : 2}>
          <Kpi label="À valider" value={d.aValider} hint={`dont ${d.aValiderAdo} de l’espace 13-17 ans`} icon="inbox" tone="period" onPress={() => go('file')} />
          <Kpi label="Signalements ouverts" value={d.signalements} hint={`dont ${d.signalementsUrgents} urgents`} icon="flag" tone="period" onPress={() => go('signalements')} />
          <Kpi label="Articles soumis" value={d.articles} hint="relecture éditoriale" icon="file-text" onPress={() => go('articles')} />
          <Kpi label="Réponses à lire" value={d.reponses} hint="question de la semaine" icon="help-circle" onPress={() => go('question')} />
          <Kpi label="Délai moyen" value={`${d.delaiMoyenH} h`} hint="objectif : < 12 h (13-17 ans), < 24 h" icon="clock" tone="teal" />
          <Kpi label="Comptes suspendus" value={(comptes.data ?? []).filter((c) => c.statut === 'suspendu').length} hint="pseudonymes uniquement" icon="user-x" tone="teal" onPress={() => go('comptes')} />
        </Grid>
        <Grid cols={L.wide ? 2 : 1}>
          <Card fill>
            <Txt variant="h3">Règles de modération</Txt>
            {[
              'Espace 13-17 ans : chaque publication et réponse est relue avant affichage.',
              'Adultes : filtre automatique, puis contrôle a posteriori et signalements.',
              'Aucun message privé. Aucune photo de mineure. Aucune localisation.',
              'Un motif bienveillant accompagne chaque refus.',
              'Détresse ou danger : protocole d’urgence, responsable de garde prévenue.',
            ].map((x) => (
              <View key={x} style={{ flexDirection: 'row', gap: 8 }}>
                <Feather name="check" size={16} color={p.teal} style={{ marginTop: 3 }} />
                <Txt style={{ flex: 1 }}>{x}</Txt>
              </View>
            ))}
          </Card>
          <Card fill>
            <Txt variant="h3">Dernières actions</Txt>
            {(hist.data ?? []).slice(0, 5).map((h) => (
              <View key={h.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Pill label={ACTION_LABEL[h.action]} tone={h.action === 'valider' || h.action === 'selectionner' ? 'mint' : h.action === 'masquer' || h.action === 'suspendre' || h.action === 'refuser' ? 'period' : 'lavender'} />
                <Txt variant="small" style={{ flex: 1 }}>
                  {h.resume}
                </Txt>
              </View>
            ))}
          </Card>
        </Grid>
      </>
    );
  }

  if (section === 'file') {
    if (!file.data) return <Loading r={file} />;
    const list = file.data.filter((x) => x.kind !== 'article');
    if (!list.length) return <EmptyState emoji="🎉" title="Tout est à jour" text="Aucune publication en attente." />;
    return (
      <>
        <Note icon="shield">Les contenus de l’espace 13-17 ans passent en premier. Les indices sont des aides, jamais des verdicts automatiques.</Note>
        {list.map((it, i) => (
          <FadeIn key={it.id} index={Math.min(i, 5)}>
            <ItemCard it={it} onDone={bump} />
          </FadeIn>
        ))}
      </>
    );
  }

  if (section === 'articles') {
    if (!file.data) return <Loading r={file} />;
    const list = file.data.filter((x) => x.kind === 'article');
    if (!list.length) return <EmptyState emoji="📰" title="Aucun article en attente" />;
    return (
      <>
        {list.map((it) => (
          <ArticleCard key={it.id} it={it} onDone={bump} />
        ))}
      </>
    );
  }

  if (section === 'signalements') {
    if (!sig.data) return <Loading r={sig} />;
    const open = sig.data.filter((s) => s.statut === 'ouvert').sort((a, b) => Number(b.motif === 'danger') - Number(a.motif === 'danger'));
    const done = sig.data.filter((s) => s.statut === 'traite');
    return (
      <>
        {!open.length ? <EmptyState emoji="🛡️" title="Aucun signalement ouvert" /> : null}
        {open.map((s) => (
          <Card key={s.id} style={s.motif === 'danger' || s.motif === 'harcelement' ? { borderLeftWidth: 5, borderLeftColor: p.danger } : undefined}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Pill label={MOTIF_LABEL[s.motif]} tone="period" />
              <Pill label={s.espace === 'ado' ? 'Espace 13-17 ans' : 'Espace adultes'} tone={s.espace === 'ado' ? 'period' : 'mint'} />
              <Pill label={`signalé ${timeAgo(s.date, lang)}`} />
            </View>
            <Txt variant="small">Contenu signalé</Txt>
            <View style={{ backgroundColor: p.paper, borderRadius: 14, padding: 12, gap: 8 }}>
              <Who a={s.auteur} date={s.date} />
              <Txt>{s.contenu}</Txt>
            </View>
            {s.details ? <Txt variant="muted">Précision : « {s.details} »</Txt> : null}
            <Txt variant="small">La personne qui signale reste anonyme, y compris pour l’équipe dans l’outil de production.</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ minWidth: 160, flexGrow: 1 }}>
                <Button
                  label="Masquer le contenu"
                  kind="danger"
                  icon="eye-off"
                  onPress={async () => {
                    await moderation.decider('signalement', s.id, 'masquer', MOTIF_LABEL[s.motif]);
                    bump();
                  }}
                />
              </View>
              <View style={{ minWidth: 160, flexGrow: 1 }}>
                <Button
                  label="Classer sans suite"
                  kind="secondary"
                  icon="check"
                  onPress={async () => {
                    await moderation.decider('signalement', s.id, 'classer');
                    bump();
                  }}
                />
              </View>
            </View>
          </Card>
        ))}
        {done.length ? <Txt variant="h3">Traités</Txt> : null}
        {done.map((s) => (
          <Card key={s.id} style={{ opacity: 0.7 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pill label={MOTIF_LABEL[s.motif]} />
              <Pill label={ACTION_LABEL[(s.decision as ActionModeration) ?? 'classer']} tone="mint" />
            </View>
            <Txt variant="muted">{s.contenu.slice(0, 120)}</Txt>
          </Card>
        ))}
      </>
    );
  }

  if (section === 'question') {
    if (!qs.data) return <Loading r={qs} />;
    return (
      <>
        <Note icon="info">Seules les réponses dont l’autrice a accepté d’être citée peuvent rejoindre la sélection. Les deux espaces restent séparés.</Note>
        {qs.data.map(({ question, reponses }) => (
          <Card key={question.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 30 }}>{question.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Txt variant="h2">{question.texte}</Txt>
                <Txt variant="small">
                  {question.espace === 'tous' ? 'Les deux espaces (sélections séparées)' : question.espace === 'ado' ? 'Espace 13-17 ans' : 'Espace adultes'} · {question.courante ? 'en cours' : 'archivée'}
                </Txt>
              </View>
            </View>
            {reponses.map((r) => (
              <View key={r.id} style={{ borderTopWidth: 1, borderTopColor: p.line, paddingTop: 10, gap: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Pill label={r.statut === 'selectionnee' ? 'Sélectionnée' : r.statut === 'non_retenue' ? 'Non retenue' : 'À lire'} tone={r.statut === 'selectionnee' ? 'mint' : r.statut === 'non_retenue' ? 'period' : 'lavender'} />
                  <Pill label={r.espace === 'ado' ? '13-17 ans' : 'Adultes'} tone={r.espace === 'ado' ? 'period' : 'mint'} />
                  {!r.citable ? <Pill label="Non citable" tone="period" /> : null}
                </View>
                <Txt>« {r.texte} »</Txt>
                {r.statut === 'en_attente' ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Button
                        label="Sélectionner"
                        icon="star"
                        disabled={!r.citable}
                        onPress={async () => {
                          await moderation.decider('question', r.id, 'selectionner');
                          bump();
                        }}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button
                        label="Ne pas retenir"
                        kind="secondary"
                        onPress={async () => {
                          await moderation.decider('question', r.id, 'ne_pas_retenir');
                          bump();
                        }}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ))}
          </Card>
        ))}
      </>
    );
  }

  if (section === 'comptes') {
    if (!comptes.data) return <Loading r={comptes} />;
    return (
      <>
        <Note icon="lock">Pseudonymes uniquement : l’équipe ne voit ni le nom, ni l’âge exact, ni le calendrier, ni le journal. L’espace est déduit de la tranche d’âge.</Note>
        {comptes.data.map((c) => (
          <Card key={c.id}>
            <View style={{ flexDirection: L.wide ? 'row' : 'column', alignItems: L.wide ? 'center' : 'flex-start', gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <Avatar emoji={c.avatar} color={c.couleur} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font.extrabold, fontSize: 16, color: p.ink }}>{c.pseudo}</Text>
                  <Txt variant="small">
                    {c.espace === 'ado' ? 'Espace 13-17 ans' : 'Espace adultes'} · {c.publications} publication(s) · {c.signalements} signalement(s)
                  </Txt>
                </View>
                <Pill label={c.statut === 'actif' ? 'Actif' : c.statut === 'averti' ? 'Averti' : 'Suspendu'} tone={c.statut === 'actif' ? 'mint' : 'period'} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {c.statut === 'actif' ? (
                  <>
                    <Button
                      label="Avertir"
                      kind="secondary"
                      icon="alert-triangle"
                      onPress={async () => {
                        await moderation.decider('compte', c.id, 'avertir', 'Rappel de la charte');
                        bump();
                      }}
                    />
                    <Button
                      label="Suspendre"
                      kind="danger"
                      icon="user-x"
                      onPress={async () => {
                        await moderation.decider('compte', c.id, 'suspendre', 'Manquements répétés à la charte');
                        bump();
                      }}
                    />
                  </>
                ) : (
                  <Button
                    label="Réactiver"
                    kind="secondary"
                    icon="user-check"
                    onPress={async () => {
                      await moderation.decider('compte', c.id, 'reactiver');
                      bump();
                    }}
                  />
                )}
              </View>
            </View>
          </Card>
        ))}
      </>
    );
  }

  if (!hist.data) return <Loading r={hist} />;
  return (
    <Card>
      <Txt variant="small">Journal d’audit : chaque décision est horodatée et attribuée. Conservé côté serveur en production.</Txt>
      {hist.data.map((h, i) => (
        <View key={h.id} style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ alignItems: 'center' }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: p.primary, marginTop: 5 }} />
            {i < hist.data!.length - 1 ? <View style={{ width: 2, flex: 1, backgroundColor: p.line }} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: 16, gap: 4 }}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <Pill label={ACTION_LABEL[h.action]} />
              <Txt variant="small">
                {h.moderatrice} · {timeAgo(h.date, lang)}
              </Txt>
            </View>
            <Txt>{h.resume}</Txt>
            {h.motif ? <Txt variant="small">Motif : {h.motif}</Txt> : null}
          </View>
        </View>
      ))}
    </Card>
  );
}

export default function Admin() {
  const { palette: p } = useSession();
  const L = useLayout();
  const [section, setSection] = useState<Section>('tableau');
  const [v, setV] = useState(0);
  const bump = () => setV((x) => x + 1);
  const tab = useRemote(() => moderation.tableau(), [v]);
  const count: Partial<Record<Section, number>> = tab.data ? { file: tab.data.aValider, signalements: tab.data.signalements, articles: tab.data.articles, question: tab.data.reponses } : {};
  const sidebar = L.split;
  const current = SECTIONS.find((s) => s.id === section)!;

  const nav = SECTIONS.map((s) => {
    const on = s.id === section;
    const n = count[s.id];
    return (
      <PressableScale
        key={s.id}
        onPress={() => setSection(s.id)}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={s.label}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, borderRadius: 14, paddingHorizontal: 14, backgroundColor: on ? (sidebar ? '#FFFFFF1F' : p.primary) : sidebar ? 'transparent' : p.surface, borderWidth: sidebar ? 0 : 1, borderColor: p.line }}
      >
        <Feather name={s.icon} size={18} color={sidebar ? '#FFFFFF' : on ? '#FFFFFF' : p.ink} />
        <Text style={{ flex: sidebar ? 1 : undefined, fontFamily: on ? font.extrabold : font.semibold, fontSize: 15, color: sidebar || on ? '#FFFFFF' : p.ink }}>{s.label}</Text>
        {n ? (
          <View style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, backgroundColor: s.id === 'signalements' || s.id === 'file' ? '#B83A62' : '#08796F', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.extrabold, fontSize: 12, color: '#FFFFFF' }}>{n}</Text>
          </View>
        ) : null}
      </PressableScale>
    );
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.paper, flexDirection: sidebar ? 'row' : 'column' }}>
      {sidebar ? (
        <View style={{ width: 280, backgroundColor: '#241847', padding: 20, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <IconButton icon="arrow-left" label="Quitter l’espace modération" onPress={() => router.back()} />
            <View>
              <Text style={{ fontFamily: font.extrabold, fontSize: 18, color: '#FFFFFF' }}>
                DJAM<Text style={{ color: '#5FD3C4' }}>SANTÉ</Text>
              </Text>
              <Text style={{ fontFamily: font.semibold, fontSize: 12, color: '#B4ADC8' }}>Espace modération</Text>
            </View>
          </View>
          {nav}
          <View style={{ flex: 1 }} />
          <View style={{ backgroundColor: '#FFFFFF14', borderRadius: 16, padding: 14, gap: 4 }}>
            <Text style={{ fontFamily: font.extrabold, fontSize: 13, color: '#FFFFFF' }}>Prototype</Text>
            <Text style={{ fontFamily: font.medium, fontSize: 12, lineHeight: 17, color: '#D8D2EA' }}>En production : outil web séparé, comptes nominatifs, double authentification.</Text>
          </View>
        </View>
      ) : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: L.gutter, gap: 14, paddingBottom: 60 }}>
        <View style={{ width: '100%', maxWidth: 1000, alignSelf: 'center', gap: 14 }}>
          {!sidebar ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <IconButton icon="arrow-left" label="Quitter l’espace modération" onPress={() => router.back()} />
                <Txt variant="eyebrow">Espace modération · prototype</Txt>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {nav}
              </ScrollView>
            </>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <Txt variant="big">{current.label}</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: p.surface, borderWidth: 1, borderColor: p.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Avatar emoji="🛡️" color={p.teal} size={26} ring={false} />
              <Text style={{ fontFamily: font.bold, fontSize: 13, color: p.ink }}>Modératrice : vous (démo)</Text>
            </View>
          </View>
          {!sidebar ? <Note icon="info">Prototype : en production, outil web séparé, comptes nominatifs et double authentification.</Note> : null}
          <Content section={section} go={setSection} v={v} bump={bump} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
