import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const schemaModule = require('../backend/Schema.js');

const { SCHEMA } = schemaModule;

describe('SCHEMA', () => {
  it('defines columns for every sheet with unique snake_case names', () => {
    expect(Object.keys(SCHEMA).length).toBeGreaterThan(0);
    for (const [sheet, columns] of Object.entries(SCHEMA)) {
      expect(columns.length, sheet).toBeGreaterThan(0);
      expect(new Set(columns).size, sheet).toBe(columns.length);
      for (const column of columns) expect(column, `${sheet}.${column}`).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });
});
