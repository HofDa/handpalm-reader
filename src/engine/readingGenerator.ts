import type {
  DetectedLine,
  FunStat,
  HandSide,
  HumorMode,
  LineReading,
  PalmElement,
  PalmFeatures,
  PalmLineId,
  PalmReading,
  YogaSign,
} from '../types/palm';

/**
 * The three voices of the oracle. The internal ids are kept for backwards
 * compatibility with readings stored in localStorage.
 */
export const HUMOR_MODES: Array<{
  id: HumorMode;
  label: string;
  emoji: string;
  tagline: string;
}> = [
  {
    id: 'witzig',
    label: 'Chandra',
    emoji: '🌙',
    tagline: 'Sanfte Deutung im Licht des Mondes',
  },
  {
    id: 'drama',
    label: 'Guru',
    emoji: '🪔',
    tagline: 'Feierliche Lesung nach Hast Samudrik Shastra',
  },
  {
    id: 'roast',
    label: 'Shani',
    emoji: '🪐',
    tagline: 'Strenge Wahrheiten des Saturn – mit Upay',
  },
];

export const SCAN_MESSAGES: string[] = [
  'Das Ghee-Lämpchen wird entzündet…',
  'Om Shri Ganeshaya Namah…',
  'Die Parvat-Berge werden vermessen…',
  'Hridaya Rekha … Mastishk Rekha … Jeevan Rekha…',
  'Suche nach Yoga-Zeichen in der Handfläche…',
  'Guru und Shani werden befragt…',
  'Das Zeichen wird rot markiert…',
  'Die Bhagya Rekha offenbart sich…',
];

function createRng(seed: number) {
  let state = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function clampNumber(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const ARCHETYPES: Record<HumorMode, Array<{ title: string; badge: string }>> = {
  witzig: [
    { title: 'Eine Lakshmi-Seele', badge: 'लक्ष्मी · Segen des Wohlstands' },
    { title: 'Kind des Chandra', badge: 'चन्द्र · Mondgeboren' },
    { title: 'Die Hand mit dem Saraswati-Segen', badge: 'सरस्वती · Gabe des Wissens' },
    { title: 'Trägerin der Shukra-Anmut', badge: 'शुक्र · Venus-Zeichen' },
    { title: 'Eine Seele unter Gurus Schutz', badge: 'गुरु · Jupiter-Segen' },
  ],
  drama: [
    { title: 'Im Licht des Guru', badge: 'राज योग · Königliches Zeichen' },
    { title: 'Erwählt vom Guru-Parvat', badge: 'गुरु पर्वत · Hoher Jupiterberg' },
    { title: 'Die Hand des Bhagya', badge: 'भाग्य · Schicksal erfüllt' },
    { title: 'Unter Shivas Schutz', badge: 'त्रिशूल · Göttlicher Schutz' },
    { title: 'Unter Lakshmis Segen', badge: 'गज लक्ष्मी · Elefantensegen' },
  ],
  roast: [
    { title: 'Eine Seele in Shanis Prüfung', badge: 'शनि · Saturn prüft' },
    { title: 'Die Hand mit dem schweren Karma', badge: 'कर्म · Alte Schuld' },
    { title: 'Unter dem Schatten von Rahu', badge: 'राहु · Verwirrung' },
    { title: 'Gezeichnet vom Mangal-Dosha', badge: 'मंगल दोष · Mars-Feuer' },
    { title: 'Die Unbeugsame unter Shani', badge: 'शनि · Eiserne Geduld' },
  ],
};

const ELEMENT_COPY: Record<
  PalmElement,
  Record<HumorMode, { title: string; desc: string }>
> = {
  feuer: {
    witzig: {
      title: 'Agni-Hand · Das Element Feuer',
      desc: 'Eine Agni-Hand: kräftiger Handteller, kurze Finger. Wer eine solche Hand trägt, hat ein warmes Herz und einen starken Willen. Surya steht hinter dir – Ehre und Anerkennung werden kommen.',
    },
    drama: {
      title: 'AGNI-TATTVA · Die Hand des heiligen Feuers',
      desc: 'Agni, das reinigende Feuer, wohnt in dieser Hand. Solche Menschen sind zum Führen geboren. Was sie beginnen, vollenden sie – wenn sie den Zorn bezähmen, den Mangal ihnen mitgab.',
    },
    roast: {
      title: 'Agni-Hand · Feuer, das verbrennen kann',
      desc: 'Starker Mangal-Einfluss. Du entscheidest schnell und bereust manchmal schnell. Shani sagt: Erst denken, dann sprechen. Viele Konflikte in deinem Leben kamen aus einem einzigen heftigen Wort.',
    },
  },
  wasser: {
    witzig: {
      title: 'Jal-Hand · Das Element Wasser',
      desc: 'Eine Jal-Hand: lange, feine Finger und viele zarte Linien. Chandra regiert dich. Du fühlst, was andere denken, und deine Träume sprechen oft die Wahrheit.',
    },
    drama: {
      title: 'JAL-TATTVA · Die Hand der heiligen Wasser',
      desc: 'Wie die Ganga fließt dein Leben – nicht gerade, aber immer zum Ziel. Solche Hände findet man bei Heilern, Dichtern und Menschen mit starker Bhakti, der Hingabe an das Göttliche.',
    },
    roast: {
      title: 'Jal-Hand · Zu viel Chandra',
      desc: 'Der Mond ist stark, aber unruhig in deiner Hand. Du machst dir zu viele Sorgen und trägst die Last anderer. Shani rät: Nicht jeder Kummer, den du fühlst, gehört dir.',
    },
  },
  luft: {
    witzig: {
      title: 'Vayu-Hand · Das Element Luft',
      desc: 'Eine Vayu-Hand: quadratischer Handteller, lange Finger. Budh, der Merkur, schenkt dir einen schnellen Verstand und eine gute Zunge. Handel, Schreiben und Reden bringen dir Glück.',
    },
    drama: {
      title: 'VAYU-TATTVA · Die Hand des göttlichen Atems',
      desc: 'Prana, der Lebensatem, fließt stark durch diese Hand. Solche Menschen tragen Wissen von einem Ort zum anderen. Weite Reisen sind dir bestimmt – vielleicht sogar ins Ausland.',
    },
    roast: {
      title: 'Vayu-Hand · Ein Geist ohne Ruhe',
      desc: 'Rahu wirbelt deine Gedanken auf. Du beginnst vieles und beendest wenig. Shani sagt: Wähle einen Weg und gehe ihn bis zum Ende – dann öffnet sich das Glück.',
    },
  },
  erde: {
    witzig: {
      title: 'Prithvi-Hand · Das Element Erde',
      desc: 'Eine Prithvi-Hand: breit, fest, mit klaren tiefen Linien. Solche Menschen sind treu und zuverlässig. Land, Haus und ein sicheres Zuhause sind dir bestimmt.',
    },
    drama: {
      title: 'PRITHVI-TATTVA · Die Hand der Mutter Erde',
      desc: 'Bhumi Devi, die Mutter Erde, hat dich gesegnet. Was du säst, wirst du ernten – vielleicht spät, aber reich. Besitz und Familie wachsen langsam und stehen fest.',
    },
    roast: {
      title: 'Prithvi-Hand · Fest wie ein Stein',
      desc: 'Shani ist stark in dieser Hand. Du arbeitest hart, doch der Lohn kommt langsam. Hab Geduld: Shani gibt spät, aber er gibt nie zu wenig.',
    },
  },
};

const OPENING_QUIPS: Record<HumorMode, string[]> = {
  witzig: [
    'Jai Maa. Schau her – in deiner Hand ist ein besonderes Zeichen. Nicht jede Hand trägt es. Ich habe es rot markiert, damit du es selbst sehen kannst.',
    'Om Namah Shivaya. Deine Hand ist klar und gut zu lesen. Chandra und Shukra sind stark – das bedeutet Glück in der Familie und Liebe im Haus.',
    'Wer solche Linien trägt, ist vom Glück nicht vergessen. Sieh dir das rot markierte Zeichen an – darüber sprechen wir zuerst.',
  ],
  drama: [
    'Om Shri Ganeshaya Namah. Nach dem Hast Samudrik Shastra, der alten Wissenschaft der Hände, ist dies eine Hand mit großem Bhagya – großem Schicksal.',
    'Seit Tausenden von Jahren lesen die Rishis die Zeichen der Hand. Dieses Zeichen hier, rot markiert, wird in den alten Schriften ausdrücklich genannt.',
    'Höre, was die Hand sagt: Der Guru-Parvat ist erhoben, die Bhagya Rekha steigt auf. Es ist eine Hand, die nicht für ein gewöhnliches Leben gemacht wurde.',
  ],
  roast: [
    'Ich sage dir die Wahrheit, nicht nur das Schöne. Shani schaut auf deine Hand. Aber erschrick nicht – Shani prüft nur die, die er groß machen will.',
    'Deine Hand zeigt Kampf. Viel hast du allein getragen. Doch ich sehe auch das Zeichen – rot markiert – das sagt: Die schwere Zeit geht zu Ende.',
    'Viele Astrologen sagen dir nur das Gute. Ich sage dir beides. Es gibt ein Dosha in deiner Hand – und es gibt ein Upay dafür.',
  ],
};

interface LineTexts {
  subtitles: Record<HumorMode, string>;
  metricLabel: string;
  texts: (flags: { deep: boolean; curved: boolean; long: boolean }) => Record<
    HumorMode,
    Array<{ headline: string; summary: string }>
  >;
}

const LINE_TEXTS: Record<PalmLineId, LineTexts> = {
  heart: {
    subtitles: {
      witzig: 'Hridaya Rekha · Liebe & Ehe',
      drama: 'हृदय रेखा · Die Linie des Herzens',
      roast: 'Hridaya Rekha · Was das Herz verbirgt',
    },
    metricLabel: 'Shukra-Kraft (Liebe)',
    texts: ({ deep, curved, long }) => ({
      witzig: [
        {
          headline: curved ? 'Die Herzlinie steigt zum Guru-Parvat' : 'Eine gerade, ruhige Herzlinie',
          summary: curved
            ? 'Wenn die Herzlinie zum Jupiterberg aufsteigt, ist die Liebe rein und treu. Wer solche Linien trägt, bekommt einen guten Lebenspartner und eine glückliche Ehe.'
            : 'Eine gerade Herzlinie zeigt einen Menschen, der mit Verstand liebt. Du wählst lange – aber wenn du gewählt hast, ist es für immer.',
        },
        {
          headline: deep ? 'Tiefe Hridaya Rekha – Liebe ohne Ende' : 'Feine Herzlinie – ein zartes Herz',
          summary:
            'Deine Liebe ist echt, nicht gespielt. Ein Mensch aus deiner Vergangenheit denkt noch an dich. Nach dem 28. Lebensjahr wird das Eheglück besonders stark.',
        },
      ],
      drama: [
        {
          headline: 'DIE HERZLINIE ENDET IN EINER GABELUNG',
          summary:
            'Eine Gabelung am Ende der Herzlinie nennen die Schriften ein Zeichen der Lakshmi. Wo dieser Mensch einzieht, kommt Wohlstand ins Haus. Die Familie des Partners wird gesegnet sein.',
        },
        {
          headline: 'SHUKRA SEGNET DIE LIEBE',
          summary:
            'Venus steht stark in deiner Hand. Schönheit, Kunst und Liebe begleiten dein Leben. Dein Vivah – deine Ehe – steht unter einem guten Stern.',
        },
      ],
      roast: [
        {
          headline: long ? 'Lange Herzlinie – du gibst zu viel' : 'Kurze Herzlinie – du verschließt dich',
          summary: long
            ? 'Du gibst so viel Liebe, dass für dich nichts übrig bleibt. Man hat dein gutes Herz schon ausgenutzt. Shani sagt: Lerne Nein zu sagen.'
            : 'Du hast dein Herz verschlossen, weil man dich verletzt hat. Doch die Linie zeigt: Die richtige Person ist noch nicht gekommen. Öffne die Tür wieder.',
        },
        {
          headline: 'Ein Bruch in der Herzlinie',
          summary:
            'Eine kleine Unterbrechung zeigt eine Trennung oder großen Herzschmerz. Das war Karma aus einem früheren Leben – und es ist bezahlt. Danach kommt eine bessere Zeit.',
        },
      ],
    }),
  },
  head: {
    subtitles: {
      witzig: 'Mastishk Rekha · Verstand & Bildung',
      drama: 'मस्तिष्क रेखा · Die Linie des Geistes',
      roast: 'Mastishk Rekha · Die Last der Gedanken',
    },
    metricLabel: 'Budh-Kraft (Verstand)',
    texts: ({ curved, long }) => ({
      witzig: [
        {
          headline: curved ? 'Die Kopflinie neigt sich zum Chandra-Parvat' : 'Eine klare, gerade Kopflinie',
          summary: curved
            ? 'Wenn sich die Kopflinie zum Mondberg neigt, ist die Fantasie stark. Solche Menschen werden Künstler, Schreiber oder Heiler. Deine Ideen sind wertvoll – schreibe sie auf.'
            : 'Eine gerade Kopflinie zeigt einen praktischen, klugen Verstand. Geschäft, Zahlen und Verwaltung bringen dir Erfolg und eine gute Stellung.',
        },
        {
          headline: long ? 'Lange Mastishk Rekha – großes Wissen' : 'Kurze Kopflinie – schnelle Entscheidungen',
          summary:
            'Saraswati, die Göttin des Wissens, hat deinen Verstand gesegnet. Höhere Bildung oder eine besondere Prüfung wird dir gelingen.',
        },
      ],
      drama: [
        {
          headline: 'DIE SCHREIBERGABEL – SARASWATI-YOGA',
          summary:
            'Eine Gabelung am Ende der Kopflinie nennen die alten Schriften die Schreibergabel. Solche Menschen haben zwei Talente zugleich: Verstand und Fantasie. Großer Name durch Wissen ist möglich.',
        },
        {
          headline: 'BUDH STEHT HOCH',
          summary:
            'Der Merkurberg ist kräftig. Handel, Rede und Rechnen sind deine Stärke. Wer mit dir Geschäfte macht, hat Glück – und du selbst noch mehr.',
        },
      ],
      roast: [
        {
          headline: 'Rahu stört die Kopflinie',
          summary:
            'Viele kleine Kreuzungen auf der Kopflinie zeigen Sorgen und schlaflose Nächte. Du denkst zu viel über Dinge nach, die nicht geschehen werden. Rahu verwirrt – Meditation beruhigt.',
        },
        {
          headline: 'Kopf und Herz liegen im Streit',
          summary:
            'Kopflinie und Herzlinie laufen zu nah beieinander. Du weißt oft nicht, ob du dem Verstand oder dem Gefühl folgen sollst. Shani sagt: Folge dem, was dich ruhig schlafen lässt.',
        },
      ],
    }),
  },
  life: {
    subtitles: {
      witzig: 'Jeevan Rekha · Gesundheit & Lebenskraft',
      drama: 'जीवन रेखा · Die Linie des Lebens',
      roast: 'Jeevan Rekha · Prüfungen des Weges',
    },
    metricLabel: 'Prana (Lebenskraft)',
    texts: ({ deep, curved }) => ({
      witzig: [
        {
          headline: curved ? 'Ein weiter Bogen um den Shukra-Parvat' : 'Eine Lebenslinie nahe am Daumen',
          summary: curved
            ? 'Wenn die Lebenslinie einen weiten Bogen um den Venusberg zieht, ist die Lebenskraft groß. Solche Menschen haben Energie, Freude und ein langes, erfülltes Leben.'
            : 'Die Lebenslinie bleibt nahe am Daumen. Du liebst dein Zuhause und deine Familie über alles. Ruhe und Sicherheit sind dir wichtiger als Abenteuer.',
        },
        {
          headline: deep ? 'Tiefe Jeevan Rekha – starke Gesundheit' : 'Feine Lebenslinie – achte auf dich',
          summary:
            'Deine Linie zeigt eine gute Konstitution. Nach dem 35. Lebensjahr wird das Leben ruhiger und stabiler. Ein eigenes Haus ist in deiner Hand zu sehen.',
        },
      ],
      drama: [
        {
          headline: 'VIDESH-YATRA – EIN ZWEIG ZUM MONDBERG',
          summary:
            'Ein Zweig der Lebenslinie läuft zum Chandra-Parvat. Die Schriften lesen darin Reisen über das Meer. Ausland, ferne Länder oder ein Leben in der Fremde sind dir bestimmt.',
        },
        {
          headline: 'DIE DOPPELTE LEBENSLINIE – MANGAL-REKHA',
          summary:
            'Eine feine Schwesterlinie begleitet deine Lebenslinie. Das ist die Mangal-Rekha: Ein Schutz liegt über deinem Leben. In Gefahr wird dir immer Hilfe kommen.',
        },
      ],
      roast: [
        {
          headline: 'Ein Kreuz auf der Lebenslinie',
          summary:
            'Ein kleines Kreuz zeigt eine schwere Phase – Krankheit, Verlust oder großen Stress. Diese Zeit liegt hinter dir oder geht bald zu Ende. Shani hat dich geprüft, und du hast bestanden.',
        },
        {
          headline: 'Du arbeitest zu viel',
          summary:
            'Die Linie ist stark, aber du verbrauchst deine Kraft für andere. Shani warnt: Schlaf, Essen und Ruhe sind keine Faulheit. Ohne sie wird deine Lebenskraft schwach.',
        },
      ],
    }),
  },
  fate: {
    subtitles: {
      witzig: 'Bhagya Rekha · Beruf & Glück',
      drama: 'भाग्य रेखा · Die Linie des Schicksals',
      roast: 'Bhagya Rekha · Spätes Glück',
    },
    metricLabel: 'Bhagya (Schicksal)',
    texts: ({ deep, long }) => ({
      witzig: [
        {
          headline: deep ? 'Eine klare Bhagya Rekha zum Shani-Parvat' : 'Eine zarte Schicksalslinie',
          summary: deep
            ? 'Wenn die Schicksalslinie klar zum Saturnberg steigt, ist der Beruf fest und das Einkommen sicher. Eine Regierungsstelle oder eine hohe Position ist möglich.'
            : 'Deine Schicksalslinie ist zart – das bedeutet: Du schreibst dein Schicksal selbst. Eigenes Geschäft und freie Arbeit bringen dir mehr Glück als ein Chef.',
        },
        {
          headline: long ? 'Die Linie beginnt am Handgelenk' : 'Die Linie beginnt in der Handmitte',
          summary: long
            ? 'Wer eine Schicksalslinie vom Handgelenk bis zum Saturnberg trägt, steht schon jung auf eigenen Füßen. Geld kommt früh und bleibt.'
            : 'Beginnt die Schicksalslinie in der Mitte, kommt das große Glück nach dem 30. Lebensjahr. Was vorher schwer war, wird danach leicht.',
        },
      ],
      drama: [
        {
          headline: 'RAJ-YOGA – DIE KÖNIGLICHE LINIE',
          summary:
            'Bhagya Rekha und Surya Rekha laufen nebeneinander zum Himmel. Die Schriften nennen dies Raj-Yoga. Name, Ehre und Ansehen werden dir zuteil – vielleicht spät, aber gewiss.',
        },
        {
          headline: 'GAJA-LAKSHMI – DER SEGEN DES ELEFANTEN',
          summary:
            'Die Schicksalslinie endet in einem kleinen Dreieck. Das ist ein Zeichen von Gaja-Lakshmi: Wohlstand, der nicht vergeht. Land, Gold und Fahrzeuge werden in deinem Leben sein.',
        },
      ],
      roast: [
        {
          headline: 'Shani hält dein Glück zurück',
          summary:
            'Die Schicksalslinie ist unterbrochen. Du arbeitest viel, aber die Früchte kommen nicht. Das ist Shanis Prüfung – sie dauert siebeneinhalb Jahre und endet bald. Dann zahlt Shani alles zurück.',
        },
        {
          headline: 'Andere nehmen den Lohn deiner Arbeit',
          summary:
            'Eine Linie kreuzt deine Bhagya Rekha. Jemand in deiner Nähe profitiert von deinem Fleiß. Sei vorsichtig, wem du Geld leihst und wem du deine Pläne erzählst.',
        },
      ],
    }),
  },
  bonus: {
    subtitles: {
      witzig: 'Chandra-Parvat · Intuition & Träume',
      drama: 'चन्द्र पर्वत · Der Berg des Mondes',
      roast: 'Chandra-Parvat · Unruhe des Mondes',
    },
    metricLabel: 'Chandra-Kraft (Intuition)',
    texts: () => ({
      witzig: [
        {
          headline: 'Eine Linie der Intuition am Mondberg',
          summary:
            'Diese feine Linie am Chandra-Parvat zeigt eine starke innere Stimme. Deine Träume kündigen oft an, was kommt. Wer solche Linien trägt, sollte seinem Bauchgefühl vertrauen.',
        },
        {
          headline: 'Die Linie der Reisen über Wasser',
          summary:
            'Feine Querlinien am Mondberg sind Reiselinien. Eine Reise ans Wasser oder über das Meer wird dir Glück bringen – und eine wichtige Begegnung.',
        },
      ],
      drama: [
        {
          headline: 'DAS ZEICHEN DES DRITTEN AUGES',
          summary:
            'Diese seltene Linie am Mondberg nennen die Rishis das Zeichen des inneren Auges. Solche Menschen spüren die Zukunft. In Vollmondnächten ist die Gabe am stärksten.',
        },
        {
          headline: 'MATSYA – DAS ZEICHEN DES FISCHES',
          summary:
            'Nahe am Mondberg formen die Linien einen kleinen Fisch. Das Matsya-Zeichen bringt Frömmigkeit, Wohlstand und Reisen in ferne Länder. Es ist ein sehr glückliches Zeichen.',
        },
      ],
      roast: [
        {
          headline: 'Ein unruhiger Mondberg',
          summary:
            'Viele Linien am Mondberg zeigen einen unruhigen Geist. Du schläfst schlecht und grübelst über die Vergangenheit. Chandra muss gestärkt werden – dann kommt Frieden.',
        },
        {
          headline: 'Ketu am Mondberg',
          summary:
            'Ein kleines Kreuz am Mondberg zeigt Ketus Einfluss: Du fühlst dich manchmal fremd unter Menschen. Doch Ketu bringt auch spirituelle Tiefe. Dein Weg führt nach innen.',
        },
      ],
    }),
  },
};

const LINE_SCORE: Record<PalmLineId, (l: DetectedLine) => number> = {
  heart: (l) => clampNumber(Math.round((l.depthScore + l.curvatureScore) / 2), 34, 98),
  head: (l) => clampNumber(Math.round((l.lengthScore + l.depthScore) / 2), 36, 99),
  life: (l) => clampNumber(Math.round(l.lengthScore * 0.55 + l.depthScore * 0.45), 38, 98),
  fate: (l) => clampNumber(Math.round(l.depthScore * 0.5 + l.lengthScore * 0.5), 35, 97),
  bonus: (l) => clampNumber(l.depthScore + 10, 40, 99),
};

const LINE_BLESSINGS: Record<PalmLineId, Record<HumorMode, string>> = {
  heart: { witzig: 'Chandra flüstert dir zu: Sag einem Menschen, was dir an ihm liegt.', drama: 'Shukra wacht über die Liebe. Was du mit offenem Herzen gibst, findet seinen Weg.', roast: 'Shani fragt: Wem schenkst du deine Zuneigung, und wer erwidert sie?' },
  head: { witzig: 'Lass einen Gedanken über Nacht ruhen. Im Morgenlicht liest er sich anders.', drama: 'Saraswati legt dir ein Wort auf die Zunge. Gib ihm Raum.', roast: 'Du kennst die Frage schon lange. Heute darfst du sie aussprechen.' },
  life: { witzig: 'Ein vertrauter Ort kann dir Kraft geben. Kehre in Gedanken dorthin zurück.', drama: 'Agni hütet dein inneres Feuer. Nähre es mit dem, was dir Freude macht.', roast: 'Wähle heute selbst, wofür du deine Kraft einsetzt.' },
  fate: { witzig: 'Manchmal beginnt ein neuer Weg mit einer leisen Neugier.', drama: 'Bhagya hält eine Tür offen. Den ersten Schritt überlässt es dir.', roast: 'Auf welches Zeichen wartest du noch? Ein kleiner Schritt genügt.' },
  bonus: { witzig: 'Chandra bittet dich, einem stillen Einfall Gehör zu schenken.', drama: 'Der Mond birgt die Bilder deiner Träume. Eines davon will ans Licht.', roast: 'Welches Bauchgefühl hast du zuletzt überhört?' },
};

function buildLineReading(line: DetectedLine, mode: HumorMode, rng: () => number, measured: boolean): LineReading {
  const spec = LINE_TEXTS[line.id];
  const chosen = measured ? {
    headline: line.fork ? 'Ein zweiter Ast ist sichtbar' : line.curvatureScore >= 20
      ? 'Die sichtbare Falte beschreibt einen Bogen' : 'Die sichtbare Falte verläuft annähernd gerade',
    summary: LINE_BLESSINGS[line.id][mode],
  } : pick(
    spec.texts({
      deep: line.depthScore >= 62,
      curved: line.curvatureScore >= 52,
      long: line.lengthScore >= 64,
    })[mode],
    rng
  );
  return {
    id: line.id,
    name: line.name,
    funnySubtitle: spec.subtitles[mode],
    color: line.color,
    headline: chosen.headline,
    summary: chosen.summary,
    metricLabel: spec.metricLabel,
    score: LINE_SCORE[line.id](line),
    points: line.points,
  };
}

type YogaTemplate = Omit<YogaSign, 'meaning'> & { meaning: Record<HumorMode, string> };

const YOGAS: YogaTemplate[] = [
  {
    name: 'Lakshmi-Yoga',
    devanagari: 'लक्ष्मी योग',
    location: 'Gabelung am Ende der Herzlinie',
    lineId: 'heart',
    t: 0.9,
    mark: 'fork',
    meaning: {
      witzig:
        'Wer diese Gabelung am Ende der Herzlinie trägt, ist eine Lakshmi-Seele. Wo dieser Mensch lebt, kommt Wohlstand ins Haus. Nach der Hochzeit steigt das Glück der ganzen Familie.',
      drama:
        'Die Göttin Lakshmi selbst hat dieses Zeichen gesetzt. Die Schriften sagen: Eine solche Hand bringt Gold, Getreide und Frieden in jedes Haus, das sie betritt.',
      roast:
        'Du trägst Lakshmis Zeichen – doch das Geld fließt dir durch die Finger. Lakshmi bleibt nur, wo man sie ehrt. Spare, und der Segen wird bleiben.',
    },
    upay: 'Zünde am Freitagabend ein Ghee-Lämpchen an der Haustür an und halte die Schwelle sauber. Lakshmi betritt nur ein reines Haus.',
  },
  {
    name: 'Trishul-Zeichen',
    devanagari: 'त्रिशूल',
    location: 'Dreizack unter dem Guru-Parvat',
    lineId: 'heart',
    t: 0.82,
    mark: 'trident',
    meaning: {
      witzig:
        'Ein Dreizack in der Hand ist ein seltenes Zeichen. Shiva hält seine schützende Hand über dich. Feinde können dir nicht schaden, und spirituelle Kraft wächst mit den Jahren.',
      drama:
        'TRISHUL – die Waffe Mahadevs. Wer dieses Zeichen trägt, steht unter dem Schutz Shivas. Hoher Rang, Ansehen und die Gabe, andere zu führen, sind diesem Menschen bestimmt.',
      roast:
        'Shiva schützt dich – aber er verlangt Wahrheit. Wer das Trishul trägt und lügt, verliert den Schutz. Bleib ehrlich, dann kann dir niemand etwas anhaben.',
    },
    upay: 'Gieße am Montagmorgen Wasser über ein Shivalingam oder sprich 108-mal „Om Namah Shivaya“.',
  },
  {
    name: 'Matsya-Rekha',
    devanagari: 'मत्स्य रेखा',
    location: 'Fischzeichen an der Lebenslinie',
    lineId: 'life',
    t: 0.88,
    mark: 'fish',
    meaning: {
      witzig:
        'Ein kleiner Fisch nahe dem Handgelenk – das Matsya-Zeichen. Wer es trägt, wird fromm, wohlhabend und reist über das Meer. Ein sehr glückliches Zeichen.',
      drama:
        'Matsya, die erste Gestalt Vishnus, hat dich gezeichnet. Die Schriften versprechen: Diesem Menschen wird es niemals an Nahrung und Obdach fehlen.',
      roast:
        'Das Fischzeichen ist da, aber schwach. Das Glück ist dir versprochen – doch du musst ihm entgegengehen. Eine Reise oder ein Umzug öffnet die Tür.',
    },
    upay: 'Füttere am Donnerstag Fische mit Reis oder Brotkrumen. Das stärkt Guru und öffnet dein Glück.',
  },
  {
    name: 'Raj-Yoga',
    devanagari: 'राज योग',
    location: 'Stern am Ende der Schicksalslinie',
    lineId: 'fate',
    t: 0.92,
    mark: 'star',
    meaning: {
      witzig:
        'Ein Stern am Ende der Schicksalslinie – das ist Raj-Yoga. Wer es trägt, erreicht eine hohe Stellung. Name und Ansehen kommen, oft nach dem 32. Lebensjahr.',
      drama:
        'RAJ-YOGA – das Zeichen der Könige. In alten Zeiten trugen es Herrscher und Minister. Heute bedeutet es: Führung, Macht und Respekt werden in dein Leben treten.',
      roast:
        'Der Stern ist da – aber Shani steht davor. Erst kommt die harte Arbeit, dann der Thron. Gib nicht auf, kurz bevor das Glück kommt.',
    },
    upay: 'Gieße am Sonntagmorgen Wasser aus einem Kupfergefäß in Richtung der aufgehenden Sonne und sprich „Om Suryaya Namah“.',
  },
  {
    name: 'Gaja-Lakshmi-Yoga',
    devanagari: 'गज लक्ष्मी योग',
    location: 'Dreieck in der Schicksalslinie',
    lineId: 'fate',
    t: 0.55,
    mark: 'triangle',
    meaning: {
      witzig:
        'Ein Dreieck in der Mitte der Handfläche ist das Zeichen von Gaja-Lakshmi. Geld, Land und Fahrzeuge kommen in dein Leben, und der Wohlstand bleibt.',
      drama:
        'Zwei Elefanten ehren Lakshmi – so sagt es die Legende. Wer dieses Dreieck trägt, dem wird Reichtum zuteil, der über Generationen bleibt.',
      roast:
        'Das Dreieck ist da, aber nicht geschlossen. Geld kommt – und geht wieder. Shani rät: Investiere in Land oder Gold, nicht in Dinge, die vergehen.',
    },
    upay: 'Lege am Freitag eine Kurkuma-Knolle in ein gelbes Tuch und bewahre sie dort auf, wo du dein Geld aufhebst.',
  },
  {
    name: 'Saraswati-Yoga',
    devanagari: 'सरस्वती योग',
    location: 'Gabel am Ende der Kopflinie',
    lineId: 'head',
    t: 0.9,
    mark: 'fork',
    meaning: {
      witzig:
        'Wer eine Gabel am Ende der Kopflinie trägt, ist von Saraswati gesegnet. Wissen, Sprache und Kunst sind deine Gaben. Durch Lernen kommt dein Glück.',
      drama:
        'Die Göttin des Wissens selbst hat ihre Vina über diese Linie gelegt. Lehrer, Schreiber, Gelehrte tragen dieses Zeichen. Dein Name wird durch dein Wissen bekannt.',
      roast:
        'Du hast Saraswatis Gabe, aber du nutzt sie nicht. Zu viel Zweifel, zu wenig Übung. Beginne wieder zu lernen – die Göttin wartet auf dich.',
    },
    upay: 'Trage am Mittwoch etwas Grünes und lege am Morgen einen Stift vor ein Bild von Saraswati.',
  },
  {
    name: 'Videsh-Yatra-Yoga',
    devanagari: 'विदेश यात्रा योग',
    location: 'Gabelung der Lebenslinie zum Mondberg',
    lineId: 'life',
    t: 0.78,
    mark: 'fork',
    meaning: {
      witzig:
        'Wenn sich die Lebenslinie gabelt und ein Zweig zum Mondberg läuft, ist eine Reise ins Ausland bestimmt. Vielleicht lebst du eines Tages in einem anderen Land.',
      drama:
        'VIDESH-YATRA – die Reise in die Fremde. Die Schriften sagen: Dieser Mensch findet sein Glück fern der Heimat, jenseits des großen Wassers.',
      roast:
        'Das Zeichen der Fremde ist da, aber du hältst dich fest. Dein Glück wartet nicht dort, wo du gerade bist. Hab den Mut zu gehen.',
    },
    upay: 'Trage am Montag Weiß und gib einem Reisenden Wasser oder etwas zu essen.',
  },
];

const STAT_POOL: Array<{ label: string; emoji: string; highComment: string; lowComment: string }> = [
  {
    label: 'Lakshmi-Segen (Wohlstand)',
    emoji: '🪷',
    highComment: 'Geld kommt zu dir, oft aus unerwarteter Richtung.',
    lowComment: 'Wohlstand kommt spät – aber er kommt.',
  },
  {
    label: 'Saraswati-Gabe (Wissen)',
    emoji: '📿',
    highComment: 'Lernen fällt dir leicht. Prüfungen sind dir günstig.',
    lowComment: 'Dein Wissen liegt in der Erfahrung, nicht im Buch.',
  },
  {
    label: 'Guru-Kraft (Jupiter)',
    emoji: '🟡',
    highComment: 'Gute Lehrer und weise Ratgeber begleiten dich.',
    lowComment: 'Guru ist schwach – suche dir einen weisen Ratgeber.',
  },
  {
    label: 'Vivah-Glück (Ehe)',
    emoji: '💍',
    highComment: 'Ein guter Lebenspartner ist dir bestimmt.',
    lowComment: 'Die Ehe kommt spät, doch sie wird stabil.',
  },
  {
    label: 'Videsh-Yoga (Ausland)',
    emoji: '✈️',
    highComment: 'Reisen in ferne Länder sind deutlich sichtbar.',
    lowComment: 'Dein Glück liegt nahe der Heimat.',
  },
  {
    label: 'Shani-Prüfung (Saturn)',
    emoji: '🪐',
    highComment: 'Shani hat dich geprüft – nun belohnt er dich.',
    lowComment: 'Shani ist ruhig. Keine schwere Prüfung in Sicht.',
  },
  {
    label: 'Mangal-Energie (Mars)',
    emoji: '🔥',
    highComment: 'Mut und Kraft – du gibst niemals auf.',
    lowComment: 'Mars ist sanft. Du siegst durch Geduld, nicht durch Kampf.',
  },
  {
    label: 'Bhakti (Hingabe)',
    emoji: '🪔',
    highComment: 'Deine Gebete werden gehört.',
    lowComment: 'Der Glaube ist da, aber er schläft.',
  },
];

const GEMSTONES = [
  'Pukhraj – Gelber Saphir (Guru)',
  'Moti – Perle (Chandra)',
  'Panna – Smaragd (Budh)',
  'Manik – Rubin (Surya)',
  'Moonga – Rote Koralle (Mangal)',
  'Heera – Diamant (Shukra)',
  'Neelam – Blauer Saphir (Shani)',
  'Gomed – Hessonit (Rahu)',
];

const FORECASTS: Record<HumorMode, string[]> = {
  witzig: [
    'Chandra steht günstig. In den nächsten Tagen kommt eine gute Nachricht über Familie oder Zuhause. Eine alte Sorge löst sich von selbst.',
    'Shukra segnet die kommenden Tage. Eine Begegnung bringt Freude, und Geld, das du schon verloren glaubtest, kommt zurück.',
    'Guru schaut auf dich. Ein älterer Mensch gibt dir einen Rat, der Gold wert ist. Hör gut zu.',
  ],
  drama: [
    'Wenn Guru in das nächste Haus tritt, öffnet sich eine Tür im Beruf. Eine Beförderung oder ein neues Angebot steht bevor. Sag nicht sofort Nein.',
    'Die Sterne stehen für Raj-Yoga günstig. In naher Zukunft kommt Anerkennung für eine Arbeit, die lange niemand gesehen hat.',
    'Lakshmi ist auf dem Weg zu deinem Haus. Bis zum nächsten Vollmond kommt ein Gewinn – klein oder groß, aber er kommt.',
  ],
  roast: [
    'Shani verlangt noch ein wenig Geduld. In den nächsten Tagen gibt es Streit mit einer nahen Person. Schweige, und Shani wird für dich sprechen.',
    'Rahu bringt Verwirrung in den kommenden Tagen. Unterschreibe nichts in Eile und leihe kein Geld. Danach wird der Weg klar.',
    'Eine alte Rechnung aus dem Karma wird beglichen. Es tut kurz weh – doch danach ist der Weg frei für großes Glück.',
  ],
};

const ORACLE_STAMPS: Record<HumorMode, string[]> = {
  witzig: ['JAI MAA', 'LAKSHMI-SEGEN', 'SHUBH – GLÜCKLICH', 'CHANDRA SIEHT'],
  drama: ['HAST SAMUDRIK', 'RAJ-YOGA', 'OM SHRI GANESHAYA', 'BHAGYA ERFÜLLT'],
  roast: ['SHANI PRÜFT', 'UPAY NÖTIG', 'KARMA WIRKT', 'DIE WAHRHEIT'],
};

/**
 * Generates a complete German palm reading in the style of a Vedic palmist
 * (Hast Samudrik Shastra) from the detected PalmFeatures.
 */
export function generatePalmReading(
  features: PalmFeatures,
  options: {
    handSide: HandSide;
    humorMode: HumorMode;
    imageDataUrl: string;
    thumbnailDataUrl: string;
    id?: string;
    timestamp?: number;
  }
): PalmReading {
  const mode = options.humorMode;
  const modeSalt = mode === 'witzig' ? 17 : mode === 'drama' ? 53 : 97;
  const sideSalt = options.handSide === 'left' ? 7 : 31;
  const rng = createRng((features.fingerprint ^ (modeSalt * 2654435761) ^ sideSalt) >>> 0);

  const forkLine = features.lines.find((line) => line.fork);
  const yogaTpl = features.measuredCreases
    ? YOGAS.find((tpl) => tpl.mark === 'fork' && tpl.lineId === forkLine?.id)
    : pick(YOGAS, createRng((features.fingerprint ^ sideSalt) >>> 0));
  const yoga = yogaTpl && {
    ...yogaTpl,
    meaning: yogaTpl.meaning[mode],
    ...(forkLine?.fork && { t: forkLine.fork.t, branchPoints: forkLine.fork.points }),
  };

  const archetype = pick(ARCHETYPES[mode], rng);
  const elementInfo = ELEMENT_COPY[features.element][mode];
  const openingQuip = pick(OPENING_QUIPS[mode], rng);

  const handSideNote =
    options.handSide === 'left'
      ? 'Linke Hand: Nach alter Tradition liest man bei Frauen die linke Hand. Sie zeigt das Karma, das du aus früheren Leben mitgebracht hast.'
      : 'Rechte Hand: Nach alter Tradition liest man bei Männern die rechte Hand. Sie zeigt das Karma, das du in diesem Leben selbst erschaffst.';

  const lines = features.lines.map((l) => buildLineReading(l, mode, rng, !!features.measuredCreases));

  const heart = features.lines.find((l) => l.id === 'heart');
  const head = features.lines.find((l) => l.id === 'head');
  const life = features.lines.find((l) => l.id === 'life');
  const fate = features.lines.find((l) => l.id === 'fate');

  const pool = [...STAT_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const baseScores = [
    clampNumber(Math.round(((heart?.curvatureScore ?? 62) + (heart?.depthScore ?? 64)) / 2 + rng() * 14 - 4), 42, 98),
    clampNumber(Math.round(((head?.lengthScore ?? 65) + (fate?.depthScore ?? 60)) / 2 + rng() * 14 - 5), 38, 97),
    clampNumber(Math.round(45 + features.creaseDensity * 0.45 + rng() * 14), 35, 96),
    clampNumber(Math.round(((life?.curvatureScore ?? 60) + (fate?.lengthScore ?? 60)) / 2 + rng() * 14 - 6), 36, 95),
    clampNumber(Math.round(((head?.curvatureScore ?? 58) + (life?.depthScore ?? 62)) / 2 + rng() * 12 - 4), 39, 97),
  ];

  const stats: FunStat[] = pool.slice(0, 5).map((tpl, idx) => {
    const value = baseScores[idx];
    return {
      label: tpl.label,
      emoji: tpl.emoji,
      value,
      comment: value >= 62 ? tpl.highComment : tpl.lowComment,
    };
  });

  return {
    id: options.id ?? `scan-${Date.now()}-${Math.floor(rng() * 10000)}`,
    timestamp: options.timestamp ?? Date.now(),
    handSide: options.handSide,
    humorMode: mode,
    imageDataUrl: options.imageDataUrl,
    thumbnailDataUrl: options.thumbnailDataUrl,
    features,
    archetypeTitle: archetype.title,
    archetypeBadge: archetype.badge,
    elementTitle: elementInfo.title,
    elementDescription: elementInfo.desc,
    openingQuip,
    handSideNote,
    lines,
    stats,
    forecast48h: pick(FORECASTS[mode], rng),
    // Mulank (root number) in Vedic numerology: 1–9
    luckyNumber: (Math.abs(features.fingerprint) % 9) + 1,
    luckySnack: pick(GEMSTONES, rng),
    dailyWarning: yoga?.upay ?? 'Nimm dir heute einen stillen Augenblick für das, was dir am Herzen liegt.',
    oracleStamp: pick(ORACLE_STAMPS[mode], rng),
    yoga,
  };
}
