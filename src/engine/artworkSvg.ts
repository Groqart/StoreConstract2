import type { ArtworkId } from './types.ts';

export const SNEAKER_PALETTES: Record<
  'sneaker-air-grey' | 'sneaker-dunk-blue' | 'sneaker-carbon',
  { upper: string; overlay: string; swoosh: string; sole: string; lace: string; shadow: string }
> = {
  'sneaker-air-grey': {
    upper: '#F4F4F5',
    overlay: '#D4D4D8',
    swoosh: '#71717A',
    sole: '#FFFFFF',
    lace: '#E4E4E7',
    shadow: 'rgba(24,24,27,0.12)',
  },
  'sneaker-dunk-blue': {
    upper: '#F8FAFC',
    overlay: '#334E7B',
    swoosh: '#1E293B',
    sole: '#F1F5F9',
    lace: '#FFFFFF',
    shadow: 'rgba(30,41,59,0.16)',
  },
  'sneaker-carbon': {
    upper: '#27272A',
    overlay: '#18181B',
    swoosh: '#A1A1AA',
    sole: '#3F3F46',
    lace: '#52525B',
    shadow: 'rgba(0,0,0,0.22)',
  },
};

export const HOODIE_PALETTES: Record<
  'hoodie-sage' | 'hoodie-obsidian' | 'hoodie-slate' | 'hoodie-heather' | 'hoodie-sand',
  { main: string; shade: string; highlight: string; rib: string; cord: string }
> = {
  'hoodie-sage': {
    main: '#7C938D',
    shade: '#647973',
    highlight: '#93AAA4',
    rib: '#687E78',
    cord: '#D7E2DF',
  },
  'hoodie-obsidian': {
    main: '#1D1E22',
    shade: '#111215',
    highlight: '#2B2D33',
    rib: '#16171B',
    cord: '#3F3F46',
  },
  'hoodie-slate': {
    main: '#556578',
    shade: '#425061',
    highlight: '#6A7B8F',
    rib: '#495869',
    cord: '#CBD5E1',
  },
  'hoodie-heather': {
    main: '#B4B8BF',
    shade: '#989CA4',
    highlight: '#CBCDD3',
    rib: '#A1A5AD',
    cord: '#E4E4E7',
  },
  'hoodie-sand': {
    main: '#C6B9A6',
    shade: '#AE9F8B',
    highlight: '#D9CEBF',
    rib: '#B5A692',
    cord: '#EFEAE2',
  },
};

export function getArtworkSvgString(artworkId: ArtworkId): string {
  if (
    artworkId === 'sneaker-air-grey' ||
    artworkId === 'sneaker-dunk-blue' ||
    artworkId === 'sneaker-carbon'
  ) {
    const p = SNEAKER_PALETTES[artworkId];
    return `<svg viewBox="0 0 220 160" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;max-height:100%" aria-hidden="true">
  <ellipse cx="110" cy="134" rx="76" ry="8" fill="${p.shadow}" />
  <path d="M32 114C32 108 36 105 42 105H174C185 105 190 112 188 121C186 127 179 129 168 129H46C36 129 32 123 32 114Z" fill="${p.sole}" stroke="#CBD5E1" stroke-width="1.2" />
  <path d="M34 123H186C184 127 178 129 168 129H46C38 129 35 126 34 123Z" fill="${p.overlay}" opacity="0.9" />
  <path d="M42 106L46 66C47 58 53 53 60 55L78 63C89 67 101 61 107 52L115 41C118 37 125 38 128 43L149 74C158 85 174 87 183 94C188 98 187 106 181 106H42Z" fill="${p.upper}" stroke="#CBD5E1" stroke-width="1" />
  <path d="M42 106L46 66C47 58 53 53 60 55L76 62L70 106H42Z" fill="${p.overlay}" />
  <path d="M144 106C146 92 157 83 171 86C181 88 187 96 186 106H144Z" fill="${p.overlay}" />
  <path d="M107 52L122 44L147 80L135 86L107 52Z" fill="${p.overlay}" />
  <path d="M114 55L125 50M119 63L131 58M125 71L137 66M131 79L143 74" stroke="${p.lace}" stroke-width="3" stroke-linecap="round" />
  <path d="M66 86C84 95 109 94 146 74C122 92 98 103 73 99C65 98 62 91 66 86Z" fill="${p.swoosh}" />
  <path d="M46 102H180" stroke="#94A3B8" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.7" />
</svg>`;
  }

  const h = HOODIE_PALETTES[artworkId] ?? HOODIE_PALETTES['hoodie-obsidian'];
  return `<svg viewBox="0 0 200 180" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;max-height:100%" aria-hidden="true">
  <ellipse cx="100" cy="166" rx="52" ry="6" fill="rgba(24,24,27,0.1)" />
  <path d="M58 46L30 74L22 132L39 135L49 86L58 76V46Z" fill="${h.shade}" />
  <path d="M142 46L170 74L178 132L161 135L151 86L142 76V46Z" fill="${h.shade}" />
  <rect x="21" y="130" width="18" height="8" rx="2" transform="rotate(8 21 130)" fill="${h.rib}" />
  <rect x="160" y="132" width="18" height="8" rx="2" transform="rotate(-8 160 132)" fill="${h.rib}" />
  <path d="M58 44C72 38 128 38 142 44L147 148H53L58 44Z" fill="${h.main}" />
  <path d="M66 50C84 46 116 46 134 50L136 140H64L66 50Z" fill="${h.highlight}" opacity="0.35" />
  <rect x="53" y="144" width="94" height="12" rx="2" fill="${h.rib}" />
  <path d="M72 44C69 25 81 13 100 13C119 13 131 25 128 44C120 53 80 53 72 44Z" fill="${h.main}" stroke="${h.shade}" stroke-width="1.2" />
  <path d="M82 42C82 29 90 21 100 21C110 21 118 29 118 42C110 47 90 47 82 42Z" fill="${h.shade}" />
  <path d="M93 46V74M107 46V74" stroke="${h.cord}" stroke-width="2.4" stroke-linecap="round" />
  <path d="M69 108H131L136 138H64L69 108Z" fill="${h.shade}" opacity="0.55" />
  <path d="M69 108H131" stroke="${h.highlight}" stroke-width="1" opacity="0.5" />
</svg>`;
}
