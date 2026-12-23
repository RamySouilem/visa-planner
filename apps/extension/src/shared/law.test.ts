import { plainCitation, plainReason } from './law';

describe('plainCitation', () => {
  it.each([
    ['§ 19c Abs. 2 AufenthG, § 6 BeschV', 'Section 19c(2) AufenthG, Section 6 BeschV'],
    ['§ 18g Abs. 1 Satz 2 und Abs. 2 AufenthG', 'Section 18g(1) sentence 2 and (2) AufenthG'],
    ['§ 32a Abs. 1 EStG, § 39b Abs. 2 EStG, §§ 3 and 4 SolZG', 'Section 32a(1) EStG, Section 39b(2) EStG, Sections 3 and 4 SolZG'],
    ['§ 18a / § 18b AufenthG', 'Section 18a / Section 18b AufenthG'],
  ])('%s', (input, expected) => {
    expect(plainCitation(input)).toBe(expected);
    expect(plainCitation(input)).not.toContain('§');
  });
});

describe('plainReason', () => {
  it('drops a bracketed citation and rewrites one inside the sentence', () => {
    expect(plainReason('The job is in a shortage occupation group (§ 18g Abs. 1 Satz 2 Nr. 1)')).toBe('The job is in a shortage occupation group');
    expect(plainReason('From age 45 a first permit needs at least €55,770 (55% of the pension contribution ceiling, § 18 Abs. 2 Nr. 5), or proof')).toBe(
      'From age 45 a first permit needs at least €55,770 (55% of the pension contribution ceiling, Section 18(2) no. 5), or proof',
    );
  });
});
