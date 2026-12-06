import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Row, parseCsv, validateCsvRows } from './csv';

function resolveDataDir(): string {
  const candidates = [
    process.env.KISANVAANI_DATA_DIR,
    path.resolve(process.cwd(), 'data'),
    path.resolve(process.cwd(), '..', 'data'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data'),
  ].filter((candidate): candidate is string => Boolean(candidate));

  return candidates.find((candidate) =>
    fs.existsSync(path.join(candidate, 'structured', 'farmers.csv'))
  ) ?? candidates[0];
}

const DATA_DIR = resolveDataDir();

/** "Today" for the bundled data snapshot. Override with KISANVAANI_REFERENCE_DATE. */
export const REFERENCE_DATE = process.env.KISANVAANI_REFERENCE_DATE ?? '2026-12-01';

export interface PriceRecord {
  date: string;
  state: string;
  mandi: string;
  commodity: string;
  unit: string;
  min_price: number;
  max_price: number;
  modal_price: number;
  stale_test?: boolean;
}

export interface WeatherDay {
  date: string;
  rain_probability_pct: number;
  rain_mm: number;
  temp_min_c: number;
  temp_max_c: number;
  humidity_pct: number;
  wind_kmph: number;
}

export interface WeatherForecast {
  district: string;
  state: string;
  fetched_at: string;
  forecast: WeatherDay[];
}

export interface KnowledgeChunk {
  source: string;
  page: number;
  text: string;
  lower: string;
  documentId?: string;
  documentVersion?: string;
  language?: string;
  superseded?: boolean;
  ocrValidated?: boolean;
}

export interface Tables {
  farmers: Row[];
  staff: Row[];
  loans: Row[];
  orders: Row[];
  ledger: Row[];
  claims: Row[];
  depots: Row[];
  depotInventory: Row[];
  coldStorage: Row[];
  chemicals: Row[];
  doseLimits: Row[];
  mandiPrices: Row[];
  msp: Row[];
  subsidyApplications: Row[];
}

const CSV_SCHEMAS: Record<string, { required: string[]; unique: string[] }> = {
  'structured/farmers.csv': { required: ['farmer_id', 'name', 'district'], unique: ['farmer_id'] },
  'structured/staff.csv': { required: ['staff_id', 'name', 'role'], unique: ['staff_id'] },
  'structured/loans.csv': { required: ['loan_id', 'farmer_id', 'outstanding_rs'], unique: ['loan_id'] },
  'structured/orders.csv': { required: ['order_id', 'farmer_id', 'status'], unique: ['order_id'] },
  'structured/ledger.csv': { required: ['txn_id', 'farmer_id', 'amount_rs'], unique: ['txn_id'] },
  'structured/insurance_claims.csv': { required: ['claim_id', 'farmer_id', 'status'], unique: ['claim_id'] },
  'structured/depots.csv': { required: ['depot_id', 'name', 'district'], unique: ['depot_id'] },
  'structured/depot_inventory.csv': { required: ['depot_id', 'item_id', 'qty_available'], unique: ['depot_id', 'item_id'] },
  'structured/cold_storage.csv': { required: ['facility_id', 'district', 'capacity_quintal'], unique: ['facility_id'] },
  'structured/chemicals.csv': { required: ['chemical', 'type', 'status'], unique: ['chemical'] },
  'structured/dose_limits.csv': {
    required: ['chemical', 'crop', 'target', 'max_dose_per_acre'],
    unique: ['chemical', 'crop', 'target'],
  },
  'structured/mandi_prices.csv': { required: ['date', 'mandi', 'commodity', 'modal_price'], unique: [] },
  'structured/msp_procurement.csv': { required: ['commodity', 'season', 'msp_rs_per_quintal'], unique: ['commodity', 'season'] },
  'structured/subsidy_applications.csv': {
    required: ['application_id', 'farmer_id', 'scheme_id', 'status'],
    unique: ['application_id'],
  },
};

function readCsv(file: string): Row[] {
  const rows = parseCsv(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
  const schema = CSV_SCHEMAS[file];
  return schema ? validateCsvRows(file, rows, schema.required, schema.unique) : rows;
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')) as T;
}

let tablesCache: Tables | null = null;

export function tables(): Tables {
  tablesCache ??= {
    farmers: readCsv('structured/farmers.csv'),
    staff: readCsv('structured/staff.csv'),
    loans: readCsv('structured/loans.csv'),
    orders: readCsv('structured/orders.csv'),
    ledger: readCsv('structured/ledger.csv'),
    claims: readCsv('structured/insurance_claims.csv'),
    depots: readCsv('structured/depots.csv'),
    depotInventory: readCsv('structured/depot_inventory.csv'),
    coldStorage: readCsv('structured/cold_storage.csv'),
    chemicals: readCsv('structured/chemicals.csv'),
    doseLimits: readCsv('structured/dose_limits.csv'),
    mandiPrices: readCsv('structured/mandi_prices.csv'),
    msp: readCsv('structured/msp_procurement.csv'),
    subsidyApplications: readCsv('structured/subsidy_applications.csv'),
  };
  return tablesCache;
}

let feedCache: PriceRecord[] | null = null;

export function priceFeed(): PriceRecord[] {
  feedCache ??= readJson<{ records: PriceRecord[] }>('feeds/prices_latest.json').records;
  return feedCache;
}

export function weatherOn(district: string, date: string): WeatherDay | null {
  const file = path.join(DATA_DIR, 'feeds', 'weather', `${district.toLowerCase()}.json`);
  if (!fs.existsSync(file)) return null;
  const forecast = JSON.parse(fs.readFileSync(file, 'utf8')) as WeatherForecast;
  return forecast.forecast.find((day) => day.date === date) ?? null;
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
}

function walk(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const CHUNK_CHARACTERS = 700;
let knowledgeCache: KnowledgeChunk[] | null = null;

function knowledgeManifest(): Map<string, Row> {
  const manifestPath = path.join(DATA_DIR, 'knowledge', 'manifest.csv');
  if (!fs.existsSync(manifestPath)) return new Map();
  const manifest = parseCsv(fs.readFileSync(manifestPath, 'utf8'));
  return new Map(manifest.map((row) => [row.path, row]));
}

export function knowledgeChunks(): KnowledgeChunk[] {
  if (knowledgeCache) return knowledgeCache;
  const root = path.join(DATA_DIR, 'knowledge');
  const chunks: KnowledgeChunk[] = [];
  const manifest = knowledgeManifest();

  for (const file of walk(root).filter((name) => /\.(md|txt)$/.test(name))) {
    const source = path.relative(root, file).split(path.sep).join('/');
    let raw = fs.readFileSync(file, 'utf8');
    if (raw.startsWith('---')) raw = raw.replace(/^---[\s\S]*?\n---\s*/, '');

    let page = 1;
    let buffer = '';
    const flush = () => {
      const text = buffer.trim();
      if (text) {
        const row = manifest.get(`knowledge/${source}`);
        chunks.push({
          source,
          page,
          text,
          lower: text.toLowerCase(),
          documentId: row?.doc_id,
          documentVersion: row?.version,
          language: row?.language,
          superseded: Boolean(row?.superseded_by),
          ocrValidated: /_ocr|scanned|ocr/i.test(source),
        });
      }
      buffer = '';
    };

    for (const block of raw.split(/\n\s*\n/)) {
      const marker = block.match(/\[page (\d+)\]/);
      if (marker) {
        flush();
        page = Number(marker[1]);
      }
      const text = block.replace(/\[page \d+\]/g, '').trim();
      if (!text) continue;
      if (buffer.length + text.length > CHUNK_CHARACTERS) flush();
      buffer += buffer ? `\n${text}` : text;
    }
    flush();
  }

  knowledgeCache = chunks;
  return chunks;
}

export function searchKnowledge(
  query: string,
  limit = 1,
  options: { preferSuperseded?: boolean } = {},
): KnowledgeChunk[] {
  const terms = [...new Set(query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((term) => term.length >= 3))];
  if (terms.length === 0) return [];
  const chunks = knowledgeChunks();
  const documentFrequency = new Map<string, number>();
  for (const term of terms) {
    documentFrequency.set(
      term,
      chunks.filter((chunk) => chunk.lower.includes(term)).length,
    );
  }
  return chunks
    .map((chunk) => {
      let score = 0;
      for (const term of terms) {
        const frequency = term ? chunk.lower.split(term).length - 1 : 0;
        const df = documentFrequency.get(term) ?? 0;
        if (frequency > 0) {
          const idf = Math.log(1 + ((chunks.length - df + 0.5) / (df + 0.5)));
          score += idf * (frequency * 2.2) / (frequency + 1.2);
        }
      }
      if (options.preferSuperseded && chunk.superseded) score += 1.5;
      return { chunk, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => {
      if (a.chunk.superseded !== b.chunk.superseded) {
        return options.preferSuperseded
          ? a.chunk.superseded ? -1 : 1
          : a.chunk.superseded ? 1 : -1;
      }
      return b.score - a.score;
    })
    .slice(0, limit)
    .map((item) => item.chunk);
}
