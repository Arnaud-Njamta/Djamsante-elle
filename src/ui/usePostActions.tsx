// Menu « … » d'une publication : signaler, ne plus voir, retirer la sienne. Enregistrer et masquer restent chiffrés sur le téléphone.
import { router } from 'expo-router';
import { useState } from 'react';
import { community, type Publication } from '../community/api.ts';
import { useSaved } from '../state/saved';
import { useSession } from '../state/session';
import { ActionSheet, type SheetAction } from './kit';

export function usePostActions(onChanged: () => void) {
  const { t } = useSession();
  const a = t.social.actions;
  const saved = useSaved('publication');
  const hidden = useSaved('masque');
  const [target, setTarget] = useState<Publication | null>(null);
  const [confirm, setConfirm] = useState<Publication | null>(null);

  const actions: SheetAction[] = !target
    ? []
    : target.mienne
      ? [{ label: a.retirer, icon: 'trash-2', tone: 'danger', onPress: () => setConfirm(target) }]
      : [
          { label: a.signaler, icon: 'flag', tone: 'danger', onPress: () => router.push(`/signaler/${target.id}`) },
          ...(hidden.available ? [{ label: a.masquer, icon: 'eye-off' as const, onPress: () => hidden.toggle(target.id).then(onChanged) }] : []),
        ];

  const sheet = (
    <>
      <ActionSheet visible={!!target} actions={actions} onClose={() => setTarget(null)} />
      <ActionSheet
        visible={!!confirm}
        title={a.retirerConfirm}
        actions={confirm ? [{ label: a.retirer, icon: 'trash-2', tone: 'danger', onPress: () => community.retirer(confirm.id).then(onChanged).catch(() => {}) }] : []}
        onClose={() => setConfirm(null)}
      />
    </>
  );
  return {
    sheet,
    open: setTarget,
    saved,
    hidden,
    onSave: (id: string) => () => {
      saved.toggle(id).catch(() => {});
    },
  };
}
