/** The rooms of the Databases course, by the name each lesson uses for its lab. */
import { copiesLab } from './lab-copies.mjs?v=4';
import { crashLab } from './lab-crash.mjs?v=4';
import { locksLab } from './lab-locks.mjs?v=4';
import { mergeLab } from './lab-merge.mjs?v=4';
import { pagesLab } from './lab-pages.mjs?v=4';
import { plannerLab } from './lab-planner.mjs?v=4';
import { queryLab } from './lab-query.mjs?v=4';
import { snapshotsLab } from './lab-snapshots.mjs?v=4';
import { splitLab } from './lab-split.mjs?v=4';
import { treeLab } from './lab-tree.mjs?v=4';
import { wholeDatabaseLab } from './lab-whole-database.mjs?v=4';

export const DATABASE_LABS = {
  'db-normalize': splitLab,
  'db-query-builder': queryLab,
  'db-page-reader': pagesLab,
  'db-btree-walk': treeLab,
  'db-lsm-lab': mergeLab,
  'db-query-planner': plannerLab,
  'db-wal-crash': crashLab,
  'db-last-item': locksLab,
  'db-isolation-levels': snapshotsLab,
  'db-replicas-shards': copiesLab,
  'db-whole-picture': wholeDatabaseLab,
};
