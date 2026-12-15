import de from './data/de.json';
import en from './data/en.json';

const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();

describe('message catalogs', () => {
  it('de and en have the same keys', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it('every key has the same placeholders in de and en', () => {
    const mismatches = Object.keys(en).filter(
      (key) =>
        JSON.stringify(placeholders((en as Record<string, string>)[key])) !==
        JSON.stringify(placeholders((de as Record<string, string>)[key] ?? ''))
    );
    expect(mismatches).toEqual([]);
  });
});
