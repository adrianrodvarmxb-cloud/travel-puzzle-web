/**
 * REQ-12264: los argumentos de las acciones públicas del catálogo llegan del navegador sin tipo. Aquí solo pasan los
 * campos conocidos, con su tipo y tope, antes de armar la llave de caché o filtrar el catálogo. Puro.
 */
import type { TourFilters } from '@/lib/db/repositories/tour-repository';
import type { PaginationParams } from '@/lib/db/pagination';
import { DURATION_RANGES } from './duration';
import { CATEGORY_GROUPS } from './extra-filters';
import { parseAtributos, parseFormatos, parseTemas } from '@/taxonomy/lib/filters';
import { parseGuideLanguage } from '@/departures/lib/params';

const LANGS = ['es', 'en', 'pt', 'de', 'fr', 'it'];
const GROUPS = CATEGORY_GROUPS.map((g) => g.id);
const SORTS = ['price', 'rating', 'duration', 'reviewsNumber', 'createdAt', 'updatedAt', 'relevance'];
export const MAX_SEARCH = 80;

// REQ-12264
export const cleanLang = (v: unknown, fallback = 'en'): string => (typeof v === 'string' && LANGS.includes(v) ? v : fallback);
// REQ-12264
export const cleanTourId = (v: unknown): string | null => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : null);

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e9 ? v : undefined);
const int = (v: unknown) => (Number.isInteger(num(v)) ? (v as number) : undefined);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.slice(0, 50).filter((s): s is string => typeof s === 'string') : []);
const flag = (v: unknown) => (v === true ? true : undefined);

// REQ-12264
export function cleanTourFilters(raw: unknown): TourFilters {
  const f = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const q = (name: string, v: unknown) => new URLSearchParams({ [name]: list(v).join(',') });
  const out: TourFilters = {
    language: cleanLang(f.language),
    countryId: int(f.countryId), cityId: int(f.cityId), categoryId: int(f.categoryId),
    minPrice: num(f.minPrice), maxPrice: num(f.maxPrice),
    durMin: int(f.durMin), durMax: int(f.durMax),
    durationRange: (DURATION_RANGES as readonly unknown[]).includes(f.durationRange) ? (f.durationRange as TourFilters['durationRange']) : undefined,
    guideLanguage: parseGuideLanguage(typeof f.guideLanguage === 'string' ? f.guideLanguage : null) ?? undefined,
    date: typeof f.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(f.date) ? f.date : undefined,
    groups: GROUPS.filter((g) => list(f.groups).includes(g)),
    formatos: parseFormatos(q('formato', f.formatos)), temas: parseTemas(q('tema', f.temas)), atributos: parseAtributos(q('atrib', f.atributos)),
    freeCancel: flag(f.freeCancel), privateOnly: flag(f.privateOnly), hotelPickup: flag(f.hotelPickup), novelty: flag(f.novelty),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as TourFilters;
}

// REQ-12264
export function cleanPagination(raw: unknown): PaginationParams {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: PaginationParams = {
    page: Math.min(int(p.page) || 1, 2000),
    limit: Math.min(int(p.limit) || 20, 100),
    sortBy: SORTS.includes(p.sortBy as string) ? (p.sortBy as string) : undefined,
    sortOrder: p.sortOrder === 'asc' || p.sortOrder === 'desc' ? p.sortOrder : undefined,
    searchValue: typeof p.searchValue === 'string' ? p.searchValue.trim().slice(0, MAX_SEARCH) || undefined : undefined,
    searchBy: list(p.searchBy).filter((s) => ['title', 'brief', 'description', 'providerName'].includes(s)),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))) as PaginationParams;
}
