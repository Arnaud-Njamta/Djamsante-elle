// Changer (ou terminer) le code de récupération. L'ancien marche jusqu'à la confirmation du nouveau.
import { useState } from 'react';
import type { CodeAPresenter } from '../../community/compteTelephone.ts';
import { compte } from '../../state/compte';
import { useSession } from '../../state/session';
import { DemanderCode, PresenterCode } from '../../ui/compte';

export default function CodeRecuperation() {
  const { t } = useSession();
  const [code, setCode] = useState<CodeAPresenter | null>(null);
  return code ? <PresenterCode presente={code} remplace /> : <DemanderCode pourquoi={t.compte.code.pourquoi} onOk={async () => setCode(await compte.renouveler())} />;
}
