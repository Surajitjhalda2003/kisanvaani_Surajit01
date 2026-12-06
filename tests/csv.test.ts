import { describe, expect, it } from 'vitest';
import { parseCsv, validateCsvRows } from '@backend/database/csv';

describe('CSV schema validation', () => {
  it('rejects duplicate or blank headers and extra row fields', () => {
    expect(() => parseCsv('id,id\n1,2')).toThrow('duplicate column');
    expect(() => parseCsv('id,\n1,2')).toThrow('cannot be empty');
    expect(() => parseCsv('id,name\n1,Ada,extra')).toThrow('more fields than the header');
    expect(() => parseCsv('id,name\n1,"Ada')).toThrow('unterminated quoted field');
  });

  it('allows missing optional cell values but enforces required columns and unique keys', () => {
    expect(parseCsv('id,name\n1,')).toEqual([{ id: '1', name: '' }]);
    const rows = parseCsv('farmer_id,name\nF0001,Ada');
    expect(validateCsvRows('farmers.csv', rows, ['farmer_id', 'name'], ['farmer_id'])).toEqual(rows);
    expect(() => validateCsvRows('farmers.csv', rows, ['farmer_id', 'district'], ['farmer_id']))
      .toThrow('missing columns district');
    expect(() => validateCsvRows('farmers.csv', [...rows, ...rows], ['farmer_id'], ['farmer_id']))
      .toThrow('duplicate farmer_id key');
  });
});
