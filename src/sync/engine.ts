/** 記録の同期。仕組みは createEngine.ts */
import { createSyncEngine } from './createEngine';
import { Records, isPristineRecords, mergeRecords, normalizeRecords, sameRecords } from '../model/records';
import { getState, onRecordsChange, replaceFromSync } from '../store/store';

export const syncEngine = createSyncEngine<Records>({
  normalize: normalizeRecords,
  getDoc: () => getState().doc,
  merge: mergeRecords,
  same: sameRecords,
  isPristine: isPristineRecords,
  replace: replaceFromSync,
  subscribe: onRecordsChange,
});
