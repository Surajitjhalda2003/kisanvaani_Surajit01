export type Row = Record<string, string>;

export function parseCsv(text: string): Row[] {
  const input = text.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      record.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index++;
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  if (quoted) throw new Error('Invalid CSV: unterminated quoted field.');

  const [header, ...body] = records.filter((cells) => !(cells.length === 1 && cells[0] === ''));
  if (!header) return [];
  const columns = header.map((name) => name.trim());
  if (columns.some((name) => !name)) throw new Error('Invalid CSV: column names cannot be empty.');
  if (new Set(columns).size !== columns.length) throw new Error('Invalid CSV: duplicate column name.');
  for (const [index, cells] of body.entries()) {
    if (cells.length > columns.length) {
      throw new Error(`Invalid CSV: record ${index + 2} has more fields than the header.`);
    }
  }
  return body.map((cells) =>
    Object.fromEntries(columns.map((name, column) => [name, (cells[column] ?? '').trim()])),
  );
}

export function validateCsvRows(
  file: string,
  rows: Row[],
  requiredColumns: string[],
  uniqueBy: string[],
): Row[] {
  const first = rows[0];
  if (!first && requiredColumns.length) throw new Error(`Invalid CSV schema in ${file}: no data rows.`);
  const columns = new Set(first ? Object.keys(first) : []);
  const missing = requiredColumns.filter((column) => !columns.has(column));
  if (missing.length) {
    throw new Error(`Invalid CSV schema in ${file}: missing columns ${missing.join(', ')}.`);
  }
  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    if (uniqueBy.length === 0) continue;
    const keyParts = uniqueBy.map((column) => row[column]?.trim() ?? '');
    if (keyParts.some((part) => !part)) {
      throw new Error(`Invalid CSV data in ${file}: record ${index + 2} has an empty ${uniqueBy.join('/')} key.`);
    }
    const key = JSON.stringify(keyParts);
    if (seen.has(key)) {
      throw new Error(`Invalid CSV data in ${file}: duplicate ${uniqueBy.join('/')} key at record ${index + 2}.`);
    }
    seen.add(key);
  }
  return rows;
}
