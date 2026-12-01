/**
 * Complaint and RTI drafts built only from facts the citizen supplied and a moderator approved.
 *
 * Rules (docs/PRODUCT.md, AGENTS.md):
 * - A missing fact appears as a visible blank, never as a guess.
 * - The citizen's description is used word for word. Nothing is added or rewritten.
 * - No authority, law, fee or statistic is invented. The only law named is the RTI Act itself.
 * - Kranti prepares text. The citizen reviews, edits and files it themselves.
 */
export type DraftLanguage = "en" | "hi";

export interface DraftFacts {
  title: string;
  description: string;
  state: string;
  district: string;
  landmark?: string | null;
  /** The date the problem started or was noticed, exactly as the citizen wrote it. */
  dateNoticed?: string | null;
  evidenceNames?: readonly string[];
  citizenName?: string | null;
  citizenContact?: string | null;
  /** What the citizen asks the authority to do, in their words. */
  reliefAsked?: string | null;
  authority?: {
    name: string;
    officeAddress?: string | null;
    officerTitle?: string | null;
  } | null;
}

export interface Draft {
  language: DraftLanguage;
  subject: string;
  body: string;
  /** Labels of every blank the citizen must fill before sending. */
  blanks: string[];
  /** Guidance for the citizen. Not part of the letter. */
  notes: string[];
}

interface Strings {
  blankPrefix: string;
  to: string;
  sirMadam: string;
  subjectLabel: string;
  placeLabel: string;
  dateLabel: string;
  factsHeading: string;
  reliefHeading: string;
  standardRequest: string;
  enclosures: string;
  declaration: string;
  yours: string;
  contactLabel: string;
  rtiSubject: string;
  rtiIntro: (name: string) => string;
  rtiAbout: string;
  rtiQuestionsHeading: string;
  rtiFeeLabel: string;
  rtiSendTo: string;
  blanks: Record<BlankKey, string>;
  complaintNotes: string[];
  rtiNotes: string[];
}

type BlankKey =
  | "authority"
  | "authorityAddress"
  | "location"
  | "dateNoticed"
  | "relief"
  | "evidence"
  | "name"
  | "contact"
  | "questions"
  | "fee";

const strings: Record<DraftLanguage, Strings> = {
  en: {
    blankPrefix: "ADD",
    to: "To,",
    sirMadam: "Sir/Madam,",
    subjectLabel: "Subject:",
    placeLabel: "Place:",
    dateLabel: "Date the problem started or was noticed:",
    factsHeading: "Facts",
    reliefHeading: "What I ask",
    standardRequest: "Please act on this complaint and tell me what action is taken.",
    enclosures: "Enclosures:",
    declaration: "I declare that the facts above are true to the best of my knowledge.",
    yours: "Yours faithfully,",
    contactLabel: "Contact:",
    rtiSubject: "Application for information under the Right to Information Act, 2005",
    rtiIntro: (name) => `I, ${name}, request the following information under Section 6(1) of the Right to Information Act, 2005.`,
    rtiAbout: "About:",
    rtiQuestionsHeading: "Information requested",
    rtiFeeLabel: "Application fee:",
    rtiSendTo: "Please send the information to the contact details below.",
    blanks: {
      authority: "name of the office this goes to",
      authorityAddress: "office address",
      location: "exact place, such as village and road name",
      dateNoticed: "date the problem started or was noticed",
      relief: "what you want the office to do",
      evidence: "list the photos or documents you attach",
      name: "your full name",
      contact: "your phone number or address",
      questions: "your questions about records, one per line",
      fee: "application fee and how to pay it, from this office's RTI page",
    },
    complaintNotes: [
      "Read every line. Replace each [ADD: ...] with your own information, or remove the line if it does not apply.",
      "Kranti does not file this for you. File it on the office's official portal, by post, or in person, then save the reference number on Kranti.",
    ],
    rtiNotes: [
      "Ask for records, not opinions. Each question should name a document or a fact that an office can look up.",
      "The office should reply within 30 days. For a matter of life or liberty it should reply within 48 hours.",
      "If there is no reply or the reply is not satisfactory, you can file a first appeal within 30 days. A second appeal to the Information Commission can follow within 90 days.",
      "Check this office's RTI page for the fee and how to pay it. Kranti does not guess it.",
    ],
  },
  hi: {
    blankPrefix: "जोड़ें",
    to: "सेवा में,",
    sirMadam: "महोदय/महोदया,",
    subjectLabel: "विषय:",
    placeLabel: "स्थान:",
    dateLabel: "समस्या शुरू होने या देखे जाने की तिथि:",
    factsHeading: "तथ्य",
    reliefHeading: "मेरा अनुरोध",
    standardRequest: "कृपया इस शिकायत पर कार्रवाई करें और की गई कार्रवाई की जानकारी मुझे दें।",
    enclosures: "संलग्न:",
    declaration: "मैं घोषणा करता/करती हूँ कि ऊपर दिए गए तथ्य मेरी जानकारी में सही हैं।",
    yours: "भवदीय,",
    contactLabel: "संपर्क:",
    rtiSubject: "सूचना का अधिकार अधिनियम, 2005 के अंतर्गत सूचना के लिए आवेदन",
    rtiIntro: (name) => `मैं, ${name}, सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के अंतर्गत निम्नलिखित सूचना माँगता/माँगती हूँ।`,
    rtiAbout: "संदर्भ:",
    rtiQuestionsHeading: "माँगी गई सूचना",
    rtiFeeLabel: "आवेदन शुल्क:",
    rtiSendTo: "कृपया सूचना नीचे दिए गए संपर्क विवरण पर भेजें।",
    blanks: {
      authority: "उस कार्यालय का नाम जिसे यह भेजा जाएगा",
      authorityAddress: "कार्यालय का पता",
      location: "सटीक स्थान, जैसे गाँव और सड़क का नाम",
      dateNoticed: "समस्या शुरू होने या देखे जाने की तिथि",
      relief: "आप कार्यालय से क्या कराना चाहते हैं",
      evidence: "संलग्न फ़ोटो या दस्तावेज़ों की सूची",
      name: "आपका पूरा नाम",
      contact: "आपका फ़ोन नंबर या पता",
      questions: "अभिलेखों के बारे में आपके प्रश्न, एक पंक्ति में एक",
      fee: "आवेदन शुल्क और उसे जमा करने का तरीका, इस कार्यालय के आरटीआई पृष्ठ से",
    },
    complaintNotes: [
      "हर पंक्ति पढ़ें। हर [जोड़ें: ...] को अपनी जानकारी से बदलें, या जो पंक्ति लागू न हो उसे हटा दें।",
      "Kranti आपकी ओर से इसे दाखिल नहीं करता। इसे कार्यालय के आधिकारिक पोर्टल पर, डाक से या स्वयं जाकर दाखिल करें, फिर संदर्भ संख्या Kranti पर सहेजें।",
    ],
    rtiNotes: [
      "अभिलेख माँगें, राय नहीं। हर प्रश्न में ऐसा दस्तावेज़ या तथ्य हो जिसे कार्यालय खोजकर दे सके।",
      "कार्यालय को 30 दिनों में उत्तर देना चाहिए। जीवन या स्वतंत्रता से जुड़े मामले में 48 घंटों में।",
      "उत्तर न मिले या संतोषजनक न हो तो आप 30 दिनों में प्रथम अपील कर सकते हैं। उसके बाद 90 दिनों में सूचना आयोग में द्वितीय अपील हो सकती है।",
      "शुल्क और जमा करने का तरीका इस कार्यालय के आरटीआई पृष्ठ पर देखें। Kranti अनुमान नहीं लगाता।",
    ],
  },
};

class Blanks {
  readonly labels: string[] = [];
  constructor(private readonly t: Strings) {}

  mark(key: BlankKey): string {
    const label = this.t.blanks[key];
    if (!this.labels.includes(label)) this.labels.push(label);
    return `[${this.t.blankPrefix}: ${label}]`;
  }

  /** The value if the citizen supplied one, otherwise a visible blank. */
  orBlank(value: string | null | undefined, key: BlankKey): string {
    const clean = typeof value === "string" ? value.trim() : "";
    return clean || this.mark(key);
  }
}

function locationLine(facts: DraftFacts, blanks: Blanks): string {
  const landmark = facts.landmark?.trim();
  const area = [facts.district.trim(), facts.state.trim()].filter(Boolean).join(", ");
  return landmark ? `${landmark}, ${area}` : `${blanks.mark("location")}, ${area}`;
}

function recipientLines(facts: DraftFacts, blanks: Blanks, t: Strings): string[] {
  const authority = facts.authority;
  const lines = [t.to];
  if (authority?.officerTitle?.trim()) lines.push(authority.officerTitle.trim());
  lines.push(blanks.orBlank(authority?.name, "authority"));
  lines.push(blanks.orBlank(authority?.officeAddress, "authorityAddress"));
  return lines;
}

function signatureLines(facts: DraftFacts, blanks: Blanks, t: Strings): string[] {
  return [
    t.yours,
    blanks.orBlank(facts.citizenName, "name"),
    `${t.contactLabel} ${blanks.orBlank(facts.citizenContact, "contact")}`,
  ];
}

export function buildComplaintDraft(facts: DraftFacts, language: DraftLanguage = "en"): Draft {
  const t = strings[language];
  const blanks = new Blanks(t);
  const subject = facts.title.trim();

  const evidence = (facts.evidenceNames ?? []).map((name) => name.trim()).filter(Boolean);
  // Built where it appears in the letter, so the blanks list follows the letter's order.
  const enclosureLines = () => (evidence.length > 0 ? evidence.map((name, index) => `${index + 1}. ${name}`) : [blanks.mark("evidence")]);

  const lines = [
    ...recipientLines(facts, blanks, t),
    "",
    t.sirMadam,
    `${t.subjectLabel} ${subject}`,
    "",
    `${t.placeLabel} ${locationLine(facts, blanks)}`,
    `${t.dateLabel} ${blanks.orBlank(facts.dateNoticed, "dateNoticed")}`,
    "",
    t.factsHeading,
    facts.description.trim(),
    "",
    t.reliefHeading,
    blanks.orBlank(facts.reliefAsked, "relief"),
    t.standardRequest,
    "",
    t.enclosures,
    ...enclosureLines(),
    "",
    t.declaration,
    "",
    ...signatureLines(facts, blanks, t),
  ];

  return { language, subject, body: lines.join("\n"), blanks: blanks.labels, notes: t.complaintNotes };
}

/**
 * Suggested record-based questions for a rural road. They ask for documents, not opinions,
 * and the citizen can edit, remove or add to them.
 */
export function ruralRoadRtiQuestions(location: string, language: DraftLanguage = "en"): string[] {
  const place = location.trim();
  if (language === "hi") {
    return [
      `कृपया बताएँ कि ${place} की सड़क किस योजना या कार्यक्रम के अंतर्गत स्वीकृत हुई थी, तथा स्वीकृति आदेश की संख्या और तिथि दें।`,
      "कृपया इस सड़क की अनुमानित लागत, ठेकेदार का नाम और कार्यादेश की तिथि दें।",
      "कृपया बताएँ कि कार्य किस तिथि तक पूरा होना था और किस तिथि को पूर्ण दर्ज किया गया।",
      "कृपया इस सड़क के लिए किए गए निरीक्षण या गुणवत्ता-जाँच प्रतिवेदनों की प्रतियाँ दें।",
      "कृपया इस सड़क के रखरखाव के लिए उत्तरदायी अधिकारी का नाम और पदनाम तथा लागू रखरखाव अवधि बताएँ।",
    ];
  }
  return [
    `Please give the name of the scheme or programme under which the road at ${place} was sanctioned, with the sanction order number and date.`,
    "Please give the estimated cost, the name of the contractor and the date of the work order for this road.",
    "Please give the date by which the work had to be completed and the date it was recorded as completed.",
    "Please give copies of the inspection or quality-check reports made for this road.",
    "Please give the name and designation of the officer responsible for maintaining this road, and the maintenance period that applies.",
  ];
}

export function buildRtiDraft(facts: DraftFacts, questions: readonly string[], language: DraftLanguage = "en"): Draft {
  const t = strings[language];
  const blanks = new Blanks(t);
  const cleanQuestions = questions.map((question) => question.trim()).filter(Boolean);
  const questionLines = cleanQuestions.length > 0
    ? cleanQuestions.map((question, index) => `${index + 1}. ${question}`)
    : [blanks.mark("questions")];

  const lines = [
    ...recipientLines(facts, blanks, t),
    "",
    t.sirMadam,
    `${t.subjectLabel} ${t.rtiSubject}`,
    "",
    t.rtiIntro(blanks.orBlank(facts.citizenName, "name")),
    `${t.rtiAbout} ${facts.title.trim()}, ${locationLine(facts, blanks)}`,
    "",
    t.rtiQuestionsHeading,
    ...questionLines,
    "",
    `${t.rtiFeeLabel} ${blanks.mark("fee")}`,
    t.rtiSendTo,
    "",
    ...signatureLines(facts, blanks, t),
  ];

  return { language, subject: t.rtiSubject, body: lines.join("\n"), blanks: blanks.labels, notes: t.rtiNotes };
}
