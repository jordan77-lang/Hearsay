// Recognize written scripts without treating baseline digits, ranges, or
// chemical charges as exponents. The original pattern remains unchanged.
const digitWords = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const raisedLetters = "ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ";
const lowered = "₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ";
const superscript = new Map([...`⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻${raisedLetters}`].map((char, index) => [char, "0123456789+-abcdefghijklmnoprstuvwxyz"[index]]));
const subscript = new Map([...lowered].map((char, index) => [char, "0123456789aehijklmnoprstuvx"[index]]));
const greekNames = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega".split(" ");
const greek = Object.fromEntries([..."αβγδεζηθικλμνξοπρστυφχψω"].map((letter, index) => [letter, greekNames[index]]));
const units = { mm: "millimeters", cm: "centimeters", km: "kilometers", nm: "nanometers", "µm": "micrometers", "μm": "micrometers" };
const elements = new Set(("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr " +
  "Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu " +
  "Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og").split(" "));

const number = String.raw`\d+(?:\.\d+)?`;
const letter = String.raw`[A-Za-zα-ωΑ-Ω]`;
const exponentValue = String.raw`(?:[+−-]?\d+|${letter})`;
const space = String.raw`[ \u00a0\u202f]*`;
const exponent = String.raw`(?:[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+|[${raisedLetters}]|${space}\^${space}(?:\(${exponentValue}\)|\{${exponentValue}\}|${exponentValue}))`;
const base = String.raw`(?:\([+−-]?${number}\)|[+−-]?${number}|mm|cm|km|nm|[µμ]m|${letter})`;
const index = String.raw`(?:[${lowered}]+|_\{(?:[+−-]?\d+|[A-Za-z]{1,24})\})`;
const atom = String.raw`[A-Z][a-z]?(?:[₀₁₂₃₄₅₆₇₈₉]+|_\{\d+\})?`;
const science = String.raw`(?:[+−-]?${number}${space})?[×x]${space}10${exponent}`;
const termPattern = new RegExp(
  String.raw`(?<![\p{L}\p{M}\p{N}_.^⁺⁻{])(?:${science}|${base}${exponent}|(?:${atom}){2,12}|${letter}${index})(?![\p{L}\p{M}\p{N}_^⁺⁻}])`, "gu",
);
const powerTerm = new RegExp(String.raw`^(${base})(${exponent})$`, "u");
const scienceTerm = new RegExp(String.raw`^([+−-]?${number}${space})?([×x]${space}10)(${exponent})$`, "u");
const indexTerm = new RegExp(String.raw`^(${letter})(${index})$`, "u");
const formulaTerm = new RegExp(String.raw`^(?:${atom}){2,12}$`, "u");
const formulaAtom = new RegExp(String.raw`([A-Z][a-z]?)([₀₁₂₃₄₅₆₇₈₉]+|_\{\d+\})?`, "gu");
const scriptMarker = new RegExp(String.raw`[⁰¹²³⁴⁵⁶⁷⁸⁹${lowered}]|[\p{L}\p{N})](?:[${raisedLetters}]|${space}\^${space}[({+−\p{L}\p{N}-])|_\{`, "u");

export function containsScriptNotation(term) {
  return scriptMarker.test(term);
}

function decode(text, alphabet) {
  return [...text.replace(/[\s_^{}()]/g, "")].map(char => alphabet.get(char) ?? (char === "−" ? "-" : char)).join("");
}

function say(value) {
  const sign = value.startsWith("-") ? "negative " : value.startsWith("+") ? "positive " : "";
  const body = value.replace(/^[+-]/, "");
  const text = body === "10" ? "ten" : /^\d$/.test(body) ? digitWords[Number(body)] : greek[body.toLowerCase()] ?? body;
  return sign + text;
}

function sayPower(baseText, exponentText) {
  const degree = decode(exponentText, superscript);
  const unit = units[baseText];
  if (unit && (degree === "2" || degree === "3")) return `${degree === "2" ? "square" : "cubic"} ${unit}`;
  const wrapped = baseText.startsWith("(");
  const spokenBase = wrapped ? `the quantity ${say(decode(baseText, superscript))}`
    : say(decode(baseText, superscript)).replace(/^negative /, "minus ").replace(/^positive /, "plus ");
  if (!wrapped && degree === "2") return `${spokenBase} squared`;
  if (!wrapped && degree === "3") return `${spokenBase} cubed`;
  return `${spokenBase} to the ${degree.startsWith("-") ? "" : "power of "}${say(degree)}`;
}

export function explicitScriptReading(term) {
  const scientific = scienceTerm.exec(term);
  if (scientific) {
    const [, coefficient, , exponentText] = scientific;
    return { kind: "power", spoken: `${coefficient ? say(coefficient.trim()) + " " : ""}times ${sayPower("10", exponentText)}` };
  }
  const power = powerTerm.exec(term);
  if (power) {
    // A raised lowercase o after a number can be a typed degree mark.
    if (/\d$/.test(power[1]) && decode(power[2], superscript) === "o") return null;
    return { kind: "power", spoken: sayPower(power[1], power[2]) };
  }
  const indexed = indexTerm.exec(term);
  if (indexed) return { kind: "subscript", spoken: `${say(indexed[1])} sub ${say(decode(indexed[2], subscript))}` };
  if (formulaTerm.test(term) && /[₀₁₂₃₄₅₆₇₈₉]|_\{/.test(term)) {
    const atoms = [...term.matchAll(formulaAtom)];
    if (!atoms.every(([, symbol]) => elements.has(symbol))) return null;
    const spoken = atoms.map(([, symbol, count]) =>
      [...symbol].join(" ") + (count ? ` ${say(decode(count, subscript))}` : "")).join(" ");
    return { kind: "formula", spoken };
  }
  return null;
}

function scriptTerm(evidence) {
  const scientific = scienceTerm.exec(evidence);
  return scientific ? scientific[2] + scientific[3] : evidence;
}

export function completeScriptTerms(source) {
  const terms = new Set();
  for (const [match] of source.matchAll(termPattern)) {
    if (!explicitScriptReading(match)) continue;
    terms.add(match);
    terms.add(scriptTerm(match));
  }
  return terms;
}

export function missingScriptReadings(source, knownTerms, limit) {
  const hits = [], known = new Set(knownTerms);
  for (const match of source.matchAll(termPattern)) {
    if (hits.length >= limit) break;
    const evidence = match[0];
    // The coefficient is context, not part of the reusable pronunciation.
    const term = scriptTerm(evidence);
    const reading = explicitScriptReading(term);
    if (!reading || known.has(term) || known.has(evidence)) continue;
    known.add(term);
    const reason = reading.kind === "power"
      ? "Confirm that the raised text is an exponent in the source. Listen for both the base and the exponent, including its sign."
      : "Check that the lowered text is heard as part of this token, with the meaning it has in this course.";
    hits.push({ term, evidence, spoken: reading.spoken, reason, action: "review", review_kind: "structure", ignore_case: "No", conflicts: "" });
  }
  return hits;
}
