import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

/**
 * NutDrop's own gift metadata (non-secret) lives in nutdrop.db.
 * Coco's wallet state lives in separate files opened by coco-factory.ts
 * (coco.db for the user's wallet), so SDK migrations never touch our tables.
 */
let appDb: Promise<SQLiteDatabase> | null = null;

export const getAppDatabase = () => (appDb ??= openDatabaseAsync('nutdrop.db'));
