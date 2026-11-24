/**
 * B2B Networking DTOs (b2b-networking-service API/Application records, camelCase JSON), verified
 * against Backend `feature/integration_BackendCoreExperiences-final` @ b2b44e6. Enumerations are
 * the domain's literal sets. IDs are UUID strings and timestamps ISO-8601 UTC.
 */

/** `PagedResult<T>` of every B2B list endpoint. */
export interface B2BPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

// ── Company directory ────────────────────────────────────────────────────────────────────

// ── AI partner recommendations ───────────────────────────────────────────────────────────

// ── Business needs ───────────────────────────────────────────────────────────────────────

export interface ProductCategory {
  productCategoryId: string;
  parentId: string | null;
  code: string;
  name: string;
  sortOrder: number | null;
  isActive: boolean;
  version: number;
  parentName: string | null;
  parentActive: boolean;
}
export interface ProductCategoryInput {
  code: string;
  name: string;
  parentId: string | null;
  sortOrder: number | null;
  isActive: boolean;
  expectedVersion?: number;
}
export interface ProductCategoryNode {
  productCategoryId: string;
  code: string;
  name: string;
  sortOrder: number | null;
  children: ProductCategoryNode[];
}

export interface MeasurementUnit {
  measurementUnitId: string;
  code: string;
  name: string;
  isActive: boolean;
  version: number;
  /** Standard conversion: one unit = factorToBase of the base unit (one level). */
  baseUnitId?: string | null;
  baseUnitName?: string | null;
  factorToBase?: number | null;
  /** Has a standard conversion or is the base of one; packaging cannot be declared for it. */
  isStandard?: boolean;
}

// ── Introductions and connections ────────────────────────────────────────────────────────

// ── Meetings ─────────────────────────────────────────────────────────────────────────────

// ── Business cards ───────────────────────────────────────────────────────────────────────

/** Returned once at issuance; the QR token is never readable again afterwards. */
