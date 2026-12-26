// Scénarios exécutés sur le téléphone. Ils reprennent le plan de tests de sécurité
// du cahier des charges (SEC-T01, T02, T06, T07, T15) et mesurent Argon2id.
// Le rapport ne contient ni clé, ni PIN, ni donnée saisie : il peut être partagé.
import { Directory, File, Paths } from 'expo-file-system';
import * as ScreenCapture from 'expo-screen-capture';
import { Platform } from 'react-native';
import { argon2idAsync } from '@noble/hashes/argon2.js';
import { getOrCreateDataKey } from '../security/keyManager.ts';
import { ARGON2_PRESETS } from '../security/pin.ts';
import { createRecovery, recoverDataKey } from '../security/recovery.ts';
import { PROOF_SCHEMA } from '../security/sqlcipher.ts';
import { PrefixedSecretStore, SECRET_KEYS, ALL_SECRET_KEYS } from '../security/secretStore.ts';
import { wipeEverything } from '../security/wipe.ts';
import { utf8ToBytes } from '../security/bytes.ts';
import { deviceClock } from '../platform/clock.ts';
import { deviceRandom } from '../platform/random.ts';
import { deviceSecretStore } from '../platform/secureStore.ts';
import { cipherVersion, deleteDatabase, openEncryptedDatabase } from '../platform/database.ts';
import { isExpoGo, mustEncrypt } from '../platform/runtime.ts';

export type ProofStatus = 'ok' | 'echec' | 'info';
export type ProofResult = { id: string; title: string; status: ProofStatus; detail: string; ms: number };

const PROOF_DB = 'preuve.db';
const WIPE_DB = 'preuve-effacement.db';
const MARKER = 'MARQUEUR_EN_CLAIR_DJAMSANTE_7Q3';
const FIRST_RUN_KEY = 'dsf.proof.firstRun';

function contains(haystack: Uint8Array, needle: Uint8Array): boolean {
  outer: for (let i = 0; i + needle.length <= haystack.length; i++) {
    for (let j = 0; j < needle.length; j++) if (haystack[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

function sidecars(dbPath: string): File[] {
  return ['', '-wal', '-shm', '-journal'].map((s) => new File('file://' + dbPath + s)).filter((f) => f.exists);
}

async function safeDelete(name: string) {
  try {
    await deleteDatabase(name);
  } catch {
    // absente : rien à supprimer
  }
}

const ENCRYPTION_IDS = new Set(['SQLCIPHER', 'SEC-T01', 'SEC-T02']);

type Step = (report: (r: Omit<ProofResult, 'ms'>) => void) => Promise<void>;

export async function runProof(onResult: (r: ProofResult) => void): Promise<ProofResult[]> {
  const results: ProofResult[] = [];
  const run = async (id: string, title: string, step: Step) => {
    const start = Date.now();
    let reported = false;
    try {
      await step((r) => {
        reported = true;
        const expected = isExpoGo && r.status === 'echec' && ENCRYPTION_IDS.has(r.id);
        const full = expected
          ? { ...r, status: 'info' as const, detail: `Attendu dans Expo Go, qui ne contient pas SQLCipher. À refaire dans une version compilée. (${r.detail})`, ms: Date.now() - start }
          : { ...r, ms: Date.now() - start };
        results.push(full);
        onResult(full);
      });
      if (!reported) throw new Error('aucun résultat');
    } catch (e) {
      const full: ProofResult = { id, title, status: 'echec', detail: e instanceof Error ? e.message : String(e), ms: Date.now() - start };
      results.push(full);
      onResult(full);
    }
  };

  // Les scénarios d'écriture repartent d'une base neuve à chaque lancement.
  await safeDelete(PROOF_DB);

  let dataKey: Uint8Array | null = null;

  await run('SEC-01', 'Clé de données dans le coffre du téléphone', async (report) => {
    const { key, created } = await getOrCreateDataKey(deviceSecretStore, deviceRandom);
    dataKey = key;
    const firstRun = await deviceSecretStore.get(FIRST_RUN_KEY);
    if (!firstRun) await deviceSecretStore.set(FIRST_RUN_KEY, new Date().toISOString());
    report({
      id: 'SEC-01',
      title: 'Clé de données dans le coffre du téléphone',
      status: key.length === 32 ? 'ok' : 'echec',
      detail: created
        ? 'Clé de 256 bits créée maintenant. Relancez l’application : ce test doit dire « retrouvée ».'
        : `Clé de 256 bits retrouvée après relance (créée le ${firstRun ?? 'date inconnue'}).`,
    });
  });
  if (!dataKey) return results;
  const key: Uint8Array = dataKey;

  await run('SQLCIPHER', 'Moteur SQLCipher présent', async (report) => {
    const db = await openEncryptedDatabase(PROOF_DB, key);
    const version = await cipherVersion(db);
    await db.closeAsync();
    report({
      id: 'SQLCIPHER',
      title: 'Moteur SQLCipher présent',
      status: version ? 'ok' : 'echec',
      detail: version ? `SQLCipher ${version}` : 'PRAGMA cipher_version vide : la base n’est PAS chiffrée.',
    });
  });

  await run('SEC-T01', 'Aucun texte en clair sur le disque', async (report) => {
    const db = await openEncryptedDatabase(PROOF_DB, key);
    await db.execAsync(PROOF_SCHEMA);
    for (let i = 0; i < 100; i++) await db.runAsync('INSERT INTO journal_preuve (jour, note) VALUES (?, ?)', '2026-12-14', `${MARKER} ${i}`);
    const pragmas = await db.getFirstAsync<{ j: string; s: number; t: number }>(
      'SELECT (SELECT journal_mode FROM pragma_journal_mode) AS j, (SELECT secure_delete FROM pragma_secure_delete) AS s, (SELECT temp_store FROM pragma_temp_store) AS t;',
    );
    const marker = utf8ToBytes(MARKER);
    const header = utf8ToBytes('SQLite format 3');
    const scan = () => {
      const files = sidecars(db.databasePath);
      const leaks = files.filter((f) => {
        const bytes = f.bytesSync();
        return contains(bytes, marker) || contains(bytes, header);
      });
      return { files, leaks };
    };
    const open = scan(); // base ouverte : les dernières écritures sont dans le WAL
    await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
    await db.closeAsync();
    const closed = scan();
    const leaks = [...open.leaks, ...closed.leaks].map((f) => f.name);
    report({
      id: 'SEC-T01',
      title: 'Aucun texte en clair sur le disque',
      status: leaks.length === 0 && open.files.length > 0 ? 'ok' : 'echec',
      detail:
        (leaks.length === 0
          ? `100 lignes écrites ; ${open.files.map((f) => f.name).join(', ')} examinés octet par octet : aucun texte en clair.`
          : `Texte en clair trouvé dans : ${[...new Set(leaks)].join(', ')}.`) +
        ` journal=${pragmas?.j}, secure_delete=${pragmas?.s}, temp_store=${pragmas?.t} (2 = mémoire).`,
    });
  });

  await run('SEC-T02', 'Une autre clé ne lit rien', async (report) => {
    let opened = false;
    try {
      const db = await openEncryptedDatabase(PROOF_DB, deviceRandom(32));
      opened = true;
      await db.closeAsync();
    } catch {
      // attendu
    }
    const db = await openEncryptedDatabase(PROOF_DB, key);
    const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM journal_preuve;');
    await db.closeAsync();
    report({
      id: 'SEC-T02',
      title: 'Une autre clé ne lit rien',
      status: !opened && row?.n === 100 ? 'ok' : 'echec',
      detail: opened ? 'La base s’est ouverte avec une clé au hasard.' : `Clé au hasard refusée ; la bonne clé relit ${row?.n} lignes.`,
    });
  });

  await run('HORLOGE', 'Horloge de l’attente après erreurs', async (report) => {
    const avant = deviceClock();
    await new Promise((r) => setTimeout(r, 1000));
    const apres = deviceClock();
    const d = avant.mono && apres.mono ? Math.round(apres.mono.elapsed - avant.mono.elapsed) : null;
    report({
      id: 'HORLOGE',
      title: 'Horloge de l’attente après erreurs',
      status: d === null ? (mustEncrypt && Platform.OS === 'android' ? 'echec' : 'info') : d >= 950 && d < 5000 ? 'ok' : 'echec',
      detail:
        d === null
          ? 'Horloge sûre absente (Expo Go, iOS ou web) : l’attente suit l’heure affichée. Ce résultat ne prouve rien sur la sécurité.'
          : `Horloge sûre active : ${d} ms mesurées pour 1 000 ms, démarrage n° ${apres.mono?.boot}. Change l’heure du téléphone puis relance : le numéro ne doit pas bouger.`,
    });
  });

  for (const preset of ARGON2_PRESETS) {
    await run('ARGON2', `Argon2id ${preset.label}`, async (report) => {
      const t0 = Date.now();
      await argon2idAsync('2580', deviceRandom(16), { ...preset.params, dkLen: 32 });
      const ms = Date.now() - t0;
      report({
        id: 'ARGON2',
        title: `Argon2id ${preset.label}`,
        status: 'info',
        detail: `${ms} ms par vérification de PIN (cible : moins de 1 000 ms sur téléphone d’entrée de gamme)${__DEV__ ? ' ; mode développement, plus lent qu’en production' : ''}.`,
      });
    });
  }

  await run('SEC-04', 'Phrase de récupération', async (report) => {
    const { mnemonic, wrapped } = createRecovery(key, deviceRandom);
    const recovered = recoverDataKey(mnemonic, wrapped);
    const db = await openEncryptedDatabase(PROOF_DB, recovered);
    const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM journal_preuve;');
    await db.closeAsync();
    report({
      id: 'SEC-04',
      title: 'Phrase de récupération',
      status: row?.n === 100 ? 'ok' : 'echec',
      detail: `Phrase de ${mnemonic.split(' ').length} mots créée, clé retrouvée, base rouverte (${row?.n} lignes). La phrase n’est ni affichée ni gardée.`,
    });
  });

  await run('SEC-T07', 'Effacement complet', async (report) => {
    // Coffre et base séparés : l'effacement de démonstration ne touche pas la clé réelle.
    const store = new PrefixedSecretStore(deviceSecretStore, 'wipetest.');
    const { key: wipeKey } = await getOrCreateDataKey(store, deviceRandom);
    await store.set(SECRET_KEYS.pin, '{}');
    await store.set(SECRET_KEYS.recovery, '{}');
    await safeDelete(WIPE_DB);
    const db = await openEncryptedDatabase(WIPE_DB, wipeKey);
    await db.execAsync(PROOF_SCHEMA);
    await db.runAsync('INSERT INTO journal_preuve (jour, note) VALUES (?, ?)', '2026-12-14', MARKER);
    const dbPath = db.databasePath;
    const exportsDir = new Directory(Paths.document, 'preuve-exports');
    if (!exportsDir.exists) exportsDir.create();
    const pdf = new File(exportsDir, 'synthese.pdf');
    pdf.write('faux PDF de démonstration');

    const before = sidecars(dbPath).map((f) => f.name);
    const result = await wipeEverything({
      store,
      closeDatabase: () => db.closeAsync(),
      deleteDatabase: () => deleteDatabase(WIPE_DB),
      deleteAppFiles: async () => exportsDir.delete(),
    });
    const leftFiles = sidecars(dbPath).map((f) => f.name);
    const leftKeys: string[] = [];
    for (const k of ALL_SECRET_KEYS) if ((await store.get(k)) !== null) leftKeys.push(k);
    const ok = result.complete && leftFiles.length === 0 && leftKeys.length === 0 && !exportsDir.exists;
    report({
      id: 'SEC-T07',
      title: 'Effacement complet',
      status: ok ? 'ok' : 'echec',
      detail: ok
        ? `Avant : ${before.join(', ')} + 1 PDF + ${ALL_SECRET_KEYS.length} secrets. Après : plus rien.`
        : `Restes : fichiers [${leftFiles.join(', ')}], secrets [${leftKeys.join(', ')}], étapes en échec [${result.steps
            .filter((s) => !s.ok)
            .map((s) => `${s.step} : ${s.error}`)
            .join(' ; ')}].`,
    });
  });

  await run('SEC-T15', 'Capture d’écran bloquée', async (report) => {
    const available = await ScreenCapture.isAvailableAsync();
    report({
      id: 'SEC-T15',
      title: 'Capture d’écran bloquée',
      status: 'info',
      detail: !available
        ? 'Module de protection indisponible sur cet appareil.'
        : Platform.OS === 'ios'
          ? 'Protection active. iOS ne permet pas d’interdire une capture d’écran ; à vérifier à la main : un enregistrement d’écran doit montrer un écran vide, et l’aperçu dans le sélecteur d’applications doit être flou.'
          : 'Protection active (FLAG_SECURE). À vérifier à la main : une capture d’écran doit être refusée ou noire, et l’aperçu dans les applications récentes doit être masqué.',
    });
  });

  await safeDelete(PROOF_DB);
  return results;
}
