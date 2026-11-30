/**
 * Auto-Typograf utility:
 * - Inserts non-breaking spaces (\u00A0) after short prepositions/conjunctions (RU + EN)
 *   so single/short words never hang at the end of a line.
 * - Replaces straight double quotes "..." with Russian guillemets «...» when Cyrillic text
 *   is detected (or typographic quotes cleanly).
 * - Replaces `--` or ` - ` with em-dash ` — `.
 */

const SHORT_WORDS_RU =
  'в|во|к|ко|с|со|у|о|об|обо|и|а|но|да|на|по|за|из|от|до|для|без|при|про|под|над|или|ли|бы|же|не|ни|как|что|где|кто|то';
const SHORT_WORDS_EN =
  'a|an|the|in|on|at|by|to|of|for|and|or|but|as|is|if|so|no';

const RU_PREP_REGEX = new RegExp(
  `(^|[\\s\\(\\[«„"'])(${SHORT_WORDS_RU})[ \\t]+(?=\\S)`,
  'giu',
);

const EN_PREP_REGEX = new RegExp(
  `(^|[\\s\\(\\[«„"'])(${SHORT_WORDS_EN})[ \\t]+(?=\\S)`,
  'gi',
);

export function applyTypograf(input: string): string {
  if (!input || typeof input !== 'string') return input;

  let text = input;

  // Normalize multiple spaces (without collapsing newlines)
  text = text.replace(/[^\S\r\n]{2,}/g, ' ');

  // Replace `--` or spaced `-` with em-dash
  text = text.replace(/\s--\s/g, '\u00A0— ');
  text = text.replace(/--/g, '—');
  text = text.replace(/(\S)\s+-\s+(\S)/g, '$1\u00A0— $2');

  // Convert straight quotes to «ёлочки» if Cyrillic present, or typographic curly quotes otherwise
  const hasCyrillic = /[а-яёА-ЯЁ]/.test(text);
  if (hasCyrillic) {
    text = text.replace(/"([^"\r\n]+)"/g, '«$1»');
  } else {
    text = text.replace(/"([^"\r\n]+)"/g, '“$1”');
  }

  // Non-breaking spaces after short prepositions/conjunctions (run twice to catch adjacent short words like "и в")
  for (let pass = 0; pass < 2; pass++) {
    text = text.replace(RU_PREP_REGEX, (_match, prefix: string, word: string) => {
      return `${prefix}${word}\u00A0`;
    });
    text = text.replace(EN_PREP_REGEX, (_match, prefix: string, word: string) => {
      return `${prefix}${word}\u00A0`;
    });
  }

  // Non-breaking space before dash after word, and after № / §
  text = text.replace(/([№§])\s+/g, '$1\u00A0');

  return text;
}
