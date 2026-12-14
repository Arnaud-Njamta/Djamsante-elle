import type { SQLiteDatabase } from 'expo-sqlite';
import type { SqlDb } from '../data/sql.ts';

export function expoSqlDb(db: SQLiteDatabase): SqlDb {
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => {
      await db.runAsync(sql, params);
    },
    all: (sql, params = []) => db.getAllAsync(sql, params),
    transaction: (fn) => db.withExclusiveTransactionAsync(async () => fn()),
  };
}
