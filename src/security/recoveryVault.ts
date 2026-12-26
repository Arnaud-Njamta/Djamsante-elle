// Phrase de secours (C3) : seconde copie de la clé, chiffrée par la phrase, rangée hors du coffre et hors de la base.
// Deux emplacements : la nouvelle copie est écrite et relue avant de supprimer l'ancienne. Un arrêt brutal
// laisse donc toujours au moins une phrase utilisable.
import { DATA_KEY_BYTES, restoreDataKey } from './keyManager.ts';
import { hexToBytes, wipeBytes, type RandomSource } from './bytes.ts';
import { createRecovery, isValidMnemonic, recoverDataKey, type WrappedKey } from './recovery.ts';
import { SECRET_KEYS, type SecretStore } from './secretStore.ts';

export interface FileOps {
  read(nom: string): Promise<string | null>;
  write(nom: string, texte: string): Promise<void>;
  remove(nom: string): Promise<void>;
}
export type RecoverResult = { status: 'ok' | 'absente' | 'mots' | 'fausse' | 'base' };

const FICHIERS = ['secours-a.json', 'secours-b.json'] as const;
type Copie = { nom: (typeof FICHIERS)[number]; cle: WrappedKey };

export class RecoveryVault {
  private readonly d: { store: SecretStore; files: FileOps; random: RandomSource; checkKey: (key: Uint8Array) => Promise<void> };

  /** `checkKey` ouvre la base avec la clé puis la referme ; elle lève une erreur si la clé est fausse. */
  constructor(deps: RecoveryVault['d']) {
    this.d = deps;
  }

  private async copies(): Promise<Copie[]> {
    const out: Copie[] = [];
    for (const nom of FICHIERS) {
      const texte = await this.d.files.read(nom).catch(() => null);
      try {
        const cle = JSON.parse(texte ?? 'null') as WrappedKey | null;
        if (cle?.v === 1 && cle.salt && cle.nonce && cle.ct) out.push({ nom, cle });
      } catch {
        // Copie à moitié écrite : ignorée.
      }
    }
    return out;
  }

  async exists(): Promise<boolean> {
    return (await this.copies()).length > 0;
  }

  /** Prépare une phrase. Rien n'est enregistré avant `activate`, une fois la phrase recopiée et vérifiée. */
  async prepare(): Promise<{ mnemonic: string; wrapped: WrappedKey }> {
    const hex = await this.d.store.get(SECRET_KEYS.dataKey);
    if (hex === null) throw new Error('cle_absente');
    const key = hexToBytes(hex);
    if (key.length !== DATA_KEY_BYTES) throw new Error('cle_corrompue');
    try {
      return createRecovery(key, this.d.random);
    } finally {
      wipeBytes(key);
    }
  }

  async activate(wrapped: WrappedKey): Promise<void> {
    const anciennes = await this.copies();
    const nom = FICHIERS.find((f) => !anciennes.some((c) => c.nom === f)) ?? FICHIERS[0];
    const texte = JSON.stringify(wrapped);
    await this.d.files.write(nom, texte);
    if ((await this.d.files.read(nom)) !== texte) throw new Error('secours_non_ecrit');
    for (const f of FICHIERS) if (f !== nom) await this.d.files.remove(f);
  }

  async revoke(): Promise<void> {
    for (const f of FICHIERS) await this.d.files.remove(f);
  }

  /** Remet la clé dans le coffre, seulement après avoir ouvert la base avec elle. Peut être recommencé sans risque. */
  async recover(phrase: string): Promise<RecoverResult> {
    const copies = await this.copies();
    if (!copies.length) return { status: 'absente' };
    if (!isValidMnemonic(phrase)) return { status: 'mots' };
    let status: RecoverResult['status'] = 'fausse';
    for (const c of copies) {
      let key: Uint8Array;
      try {
        key = recoverDataKey(phrase, c.cle);
      } catch {
        continue;
      }
      try {
        await this.d.checkKey(key);
      } catch {
        wipeBytes(key);
        status = 'base';
        continue;
      }
      await restoreDataKey(this.d.store, key);
      wipeBytes(key);
      return { status: 'ok' };
    }
    return { status };
  }
}
