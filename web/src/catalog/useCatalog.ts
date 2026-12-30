// The catalog's single source is the server file that also charges for it (server/src/catalog.ts, plain data):
// the app shows exactly the prices the server will charge, with no network call (and the demo works as is).
import { CATALOG, CATALOG_GROUPS, ROUNDS_INCLUDED, catalogItem, type CatalogItem } from '../../../server/src/catalog';

export { catalogItem };

export type { CatalogItem };
export type Catalog = { groups: typeof CATALOG_GROUPS; items: CatalogItem[]; rounds: number };

const DATA: Catalog = { groups: CATALOG_GROUPS, items: CATALOG, rounds: ROUNDS_INCLUDED };

/** Everything Braindy makes with its price in credits. */
export const useCatalog = (): Catalog => DATA;
