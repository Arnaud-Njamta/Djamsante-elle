// « On a retrouvé ce que tu étais en train d'écrire » : la reprise est automatique, l'effacement reste possible (C2).
import { useSession } from '../state/session';
import { Button, Note } from './components';

export function DraftNotice({ visible, onErase }: { visible: boolean; onErase: () => void }) {
  const { t } = useSession();
  if (!visible) return null;
  return (
    <>
      <Note icon="rotate-ccw">{t.common.saisieRetrouvee}</Note>
      <Button label={t.common.saisieEffacer} kind="ghost" icon="trash-2" onPress={onErase} />
    </>
  );
}
