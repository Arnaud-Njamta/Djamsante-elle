// Bandeau de démonstration (C4), sur chaque écran de la communauté tant que le vrai service n'existe pas.
import { community } from '../community/api.ts';
import { useSession } from '../state/session';
import { Note } from './components';

export function DemoBanner() {
  const { t } = useSession();
  return community.demo ? <Note tone="warning" icon="eye">{t.social.demo}</Note> : null;
}
