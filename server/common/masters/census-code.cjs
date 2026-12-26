// Census 2011 location codes have a fixed length (zeros in front count):
//   State 2 digits, District 3, Sub-District 5, Village 6 (000001-799999).
// A shorter code is padded with zeros ("1" -> "000001"); a longer code,
// a code of only zeros, or a Village code above 799999 is refused.

const RULES = {
  state: { label: 'State', length: 2, max: null },
  district: { label: 'District', length: 3, max: null },
  subdistrict: { label: 'Sub-District', length: 5, max: null },
  village: { label: 'Village', length: 6, max: 799999 },
}

function normalizeCensusCode(kind, value) {
  const rule = RULES[kind]
  const text = typeof value === 'string' ? value.trim() : ''

  if (!/^\d+$/.test(text)) {
    return { error: 'Census Code must contain digits only.' }
  }

  if (text.length > rule.length) {
    return {
      error: `${rule.label} Census Code can have only ${rule.length} digits.`,
    }
  }

  const code = text.padStart(rule.length, '0')

  if (/^0+$/.test(code)) {
    return { error: `${rule.label} Census Code cannot be zero.` }
  }

  if (rule.max !== null && Number(code) > rule.max) {
    return {
      error: `${rule.label} Census Code must be between 000001 and ${rule.max}.`,
    }
  }

  return { code }
}

module.exports = { normalizeCensusCode, RULES }
