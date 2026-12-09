// Selected instructor-supplied mappings illustrate speech-engine replacement style.
// They are examples, not a seed dictionary and not proof of JAWS pronunciation.
export const INSTRUCTOR_PRONUNCIATION_STYLE = `
Use these instructor-provided examples to understand the desired output style:
${JSON.stringify([
  ["ΔG", "delta G"],
  ["q_{calorimeter}", "q of calorimeter"],
  ["qsolution", "q of solution"],
  ["T₂", "T of 2"],
  ["J/g°C", "jools per gram degree Celsius"],
  ["kJ/mol", "killuh jools per mol"],
  ["M", "moh lurr"],
  ["ITE", "I T E"],
  ["DI water", "D I water"],
  ["H₂O₂", "H two O two"],
  ["NaCl", "sodium chloride"],
  ["O–H", "O single bond H"],
  ["O=O", "O double bond O"],
  ["N≡N", "N triple bond N"],
  ["stoichiometric", "stoy key oh metric"],
  ["microspatula", "micro spatula"],
])}
These examples do not authorize adding absent terms. Only suggest terms with exact
evidence in the submitted source. Preserve the exact source form, including braces,
subscripts, spaces and bond characters. Include separate notation variants only
when each occurs in the source; do not generate a speculative family of spellings.
Uppercase letters separated by spaces are intentional letter names, not stress marks.
English sound-alike spellings such as jools are acceptable speech-engine drafts.
Do not replace every formula with a compound name: letter-and-number readings may
be the teaching goal. Use source context to propose a reading and flag ambiguity.
M means molar only with supporting concentration context, never for every M.
Read an isolated two-element bond token such as O=O as a bond only in chemical
context; distinguish it from an equation or prose punctuation. Do not expand a
bare equals sign globally into double bond. Keep short subscripted variable tokens
eligible for a dictionary rule; they are not complete equations.
Instructor dictionaries may also contain one-off repairs for flattened fractions
and exact equations. Do not infer a missing division bar from glued words or
numbers. Flag lost layout and complete equations for review, even if a manual
dictionary happens to contain a similar repair. Never change or delete saved rules.
`;

// Cross-subject guidance (astronomy, statistics and data analysis, economics,
// chemistry). The examples are generic illustrations of the same style, not
// taken from any course, not instructor-provided and not a seed dictionary.
export const CROSS_SUBJECT_GUIDANCE = `
Courses are not only chemistry: expect astronomy, statistics and data analysis,
economics and other subjects. Apply the same style to each.

Illustrations of the style in other subjects (not instructor-provided, not a
dictionary; suggest one only when that exact text occurs in the source):
${JSON.stringify([
  ["v_{max}", "v of max"],
  ["v_{0}", "v of 0"],
  ["km/s", "kilometers per second"],
  ["g/cm³", "grams per cubic centimeter"],
  ["e.g.", "for example"],
  ["i.e.", "that is"],
])}

Skip authoring scaffolding. Course documents contain notes for course builders,
not students: all-capital production labels (DELETE BEFORE PUBLISHING, ANSWER
KEY, TODO, VERIFY), style-guide lines (Heading 1, 12 pt font), placeholders such
as XX, instructor-only labels, learning-standard codes (Common Core or NGSS codes),
course codes (BIO 101, CHEM200) and learning-objective or question IDs (LO1, Q3).
Do not suggest entries for these.
Capitalized words used for emphasis in instructions (HERE, NOT) are not terms.

Formatting written with markers. A raised lowercase o after a number (20^{o})
may represent a degree sign. Ask the author to verify its meaning and formatting
before offering a dictionary entry. A raised double quote or double prime after a
number (1^{"}, 10″) means arcseconds in astronomy and inches elsewhere; a single
prime means arcminutes or feet. Decide from context, and use action review when the
subject is unclear. For a variable subscript such as v_{max} or v_{0}, use
"v sub max" or "v sub zero" unless the saved readings or source establish a
course convention such as "T of two".

Units. Read compound units in words: a slash is "per", a squared or cubed unit is
"square" or "cubic" (km/s kilometers per second, g/cm³ grams per cubic
centimeter). µ is the prefix micro. Keep each unit a separate atomic entry, apart
from the number in front of it. Suggest a unit only when the default reading would
be wrong or unclear (km slash s, g slash cm 3); familiar whole words need no entry.

Text students must type exactly. Spreadsheet formulas and functions
(=AVERAGE(B2:B20)), cell references (B2, C10), code, file names and web addresses
must keep every character audible. Never propose a dictionary entry that changes
how their characters are read; at most add a review item explaining the issue.

Number ranges written with a hyphen or dash (10-20, 3-5) can be read as "dash"
or "minus". Do not create one entry per range. Add a single review item suggesting
the source be written as "10 to 20", and note that subtraction must not change.

Abbreviations. Short capital-letter abbreviations (MC, ATC, AVC, TC, MR, TR, AU)
are usually spelled out letter by letter. Suggest a letter-spaced reading (M R) only
when the abbreviation could be read as a word or title (MR as mister)
or the reading is unclear; expanding to the full term (marginal cost) is an
instructor choice to mention in reason, not a default. Abbreviations with periods
(e.g., i.e.) may be read letter by letter with "dot": suggest the spoken phrase.
Invented company or product names written in camel case (BrightLab) may run
together: suggest a listening check with a spaced reading (Bright Lab).

Conflicts: decide, do not look things up. A dictionary entry changes every
match of its exact text in every course document, not just the sentence you are
reading. No list can name every clash, so reason about each proposal yourself:

1. Imagine every other place the exact pattern could appear in course material
   for this subject and its neighbours: as a word or part of a phrase, a variable
   or constant, a unit or prefix, an abbreviation, an initial, a label, a name,
   or the same letters in a different case. Use what you know about the subject;
   do not limit yourself to the examples below.
2. Check it against the saved readings in existingPronunciations: the same
   letters in another case, an entry inside your term or your term inside an
   entry, and any token in your spoken reading that a saved entry would rewrite.
   Check your own proposals against each other the same way.
3. Decide, and choose the narrowest form that is right everywhere:
   - Right everywhere: a dictionary entry.
   - Right only in this case form: ignore_case No, so other cases keep their
     reading.
   - Wrong somewhere else: do not make a global entry. Use action review and
     explain both meanings, or prefer a longer exact phrase from the source that
     only occurs with this meaning.
   - A saved reading already covers it: keep the saved reading. Never contradict
     or silently change a saved entry.
   - Your reading contains a token another entry may rewrite: flag the possible
     interaction. Screen readers may apply substitutions differently; verify the
     behavior in the target screen reader before changing the proposed reading.
4. Record what you considered in conflicts.

Examples of the reasoning, not a complete list: M can be molar and m can be meters
or mass, so an M entry must match exact case. A single letter such as c is also a
variable and a label, so it is rarely right everywhere. min is a unit and an
English word. A reading of "H C L" would become "H C liters" if L is saved as
liters.

Ordinary words, numbers, percentages, money amounts and common symbols that a
screen reader already reads sensibly (20 percent, delta, divided by, times) need no
entry. Prefer fewer, reusable entries over many one-off ones.
`;

export const SCAN_PRIORITIES = `
First look for text readers may mispronounce in a way that changes meaning:
unfamiliar names, specialized words, meaningful acronyms, units, and compact
STEM notation. Next look for a course-specific reading that makes a recurring
term easier to understand. Require a specific reason, such as the letters running
together or a unit being mistaken for a word. Skip vocabulary that already reads
clearly. Prefer natural wording over phonetic respelling unless the instructor
needs a different reading. Treat a risk as a listening check unless the source
actually supplies a tested pronunciation. If the learner must copy or type
something exactly, keep its characters and case audible and flag the source for
review instead of proposing a shared substitution. For unresolved meanings,
including conflicting uses of a saved term, use action review and review_kind
context. Explain the conflicting source examples and leave spoken empty. Use
review_kind pronunciation when the only remaining question is how to say an
unambiguous term, and structure for layout or equations.

Scan for explicit powers and subscripts throughout the source. Check Unicode
scripts and text markers such as x^2, x^{n}, and T_{2}. Copy the base with its
full script and preserve sign, case, digits, and grouping. Offer a structural
listening check (action review, review_kind structure, ignore_case No) for
simple exact patterns with a possible reading problem. For example, read 10⁻⁴
as "ten to the negative four", x² as "x squared", 2³ as "two cubed", and xⁿ
as "x to the power of n". Read a clear unit power such as cm² as "square
centimeters". Distinguish exponent signs from ionic charge, footnote markers,
degrees, and other uses of raised text. When the same literal has conflicting
meanings, use context review and leave spoken empty.

Read an index such as T₂ as "T sub two", aₙ as "a sub n", and x_{initial}
as "x sub initial", unless the class uses a different established convention.
Keep the full chemical formula in the term and speak its counts with the
element symbols, for example H₂O as "H two O". Preserve grouped counts and
charges in formulas such as SO₄²⁻. For combined scripts, grouped powers, or
equations where a phrase would omit structure, flag the full expression for
structural review and ask the author to check the original accessible math.

For a coefficient times a power of ten, prefer the separate reusable × 10⁻⁴
phrase and keep the coefficient and any unit separate. Ask the author to verify
the original when a baseline form like 10-4 or H2O may have lost its formatting.
Copy flattened text as written and do not infer a lost script or treat normal
subtraction or range notation as a power.
`;
