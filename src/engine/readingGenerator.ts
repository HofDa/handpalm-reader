import type {
  DetectedLine,
  FunStat,
  HandSide,
  HumorMode,
  LineReading,
  PalmElement,
  PalmFeatures,
  PalmReading,
} from '../types/palm';

export const HUMOR_MODES: Array<{
  id: HumorMode;
  label: string;
  emoji: string;
  tagline: string;
}> = [
  {
    id: 'witzig',
    label: 'Mondschein',
    emoji: '🌙',
    tagline: 'Geistreich & voller Wortwitz',
  },
  {
    id: 'drama',
    label: 'Hohepriesterin',
    emoji: '🔮',
    tagline: 'Poetisch-theatralisch mit Augenzwinkern',
  },
  {
    id: 'roast',
    label: 'Schattenspiegel',
    emoji: '🔥',
    tagline: 'Frech, spitz & charmant ehrlich',
  },
];

export const SCAN_MESSAGES: string[] = [
  'Prüfe, was hier buchstäblich auf der Hand liegt…',
  'Vermesse das Fingerspitzengefühl auf den Millimeter…',
  'Suche nach Ideen, die du locker aus dem Ärmel schüttelst…',
  'Frage die Linien, ob alles Hand und Fuß hat…',
  'Lese zwischen den Falten – die besten Pointen stehen im Kleingedruckten…',
  'Wiege Charme gegen Eigensinn auf der Goldwaage ab…',
  'Entziffere, was das Schicksal von langer Hand für dich plant…',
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
    { title: 'Das goldene Händchen für gute Momente', badge: 'Fingerspitzengefühl' },
    { title: 'Nicht von der Hand zu weisen', badge: 'Stiller Magnetismus' },
    { title: 'Hand und Fuß – mit leichtem Schwung', badge: 'Meister des Timings' },
    { title: 'Aus dem Ärmel geschüttelte Eleganz', badge: 'Leichtfüßiger Geist' },
    { title: 'Die Hand am Puls des Augenblicks', badge: 'Charme-Signatur' },
    { title: 'Von langer Hand verzaubert', badge: 'Feiner Sinn' },
    { title: 'Ein Händchen für den zweiten Blick', badge: 'Verborgener Glanz' },
  ],
  drama: [
    { title: 'Die Hand, der das Schicksal aus der Hand frisst', badge: 'Hohes Omen' },
    { title: 'Hüterin der glänzenden Einfälle', badge: 'Mondlicht-Siegel' },
    { title: 'Die Pranke der großen Gesten', badge: 'Sternen-Signatur' },
    { title: 'Gefäß des feinen Taktgefühls', badge: 'Orakel-Rang VII' },
    { title: 'Die Hand, die Knoten im Handumdrehen löst', badge: 'Goldener Faden' },
  ],
  roast: [
    { title: 'Viel Charme, noch mehr eigener Kopf', badge: 'Liebevoll entlarvt' },
    { title: 'Hand aufs Herz – ein bisschen stur bist du schon', badge: 'Spiegel-Befund' },
    { title: 'Die Hand des gepflegten Gegenwinds', badge: 'Schlagfertig' },
    { title: 'Widerspricht erst – und hat dann leider recht', badge: 'Spitze Feder' },
    { title: 'Zu schlau für Langeweile, zu charmant für Ärger', badge: 'Freispruch' },
  ],
};

const ELEMENT_COPY: Record<
  PalmElement,
  Record<HumorMode, { title: string; desc: string }>
> = {
  feuer: {
    witzig: {
      title: 'Feuer-Hand · Warmes Herz, schneller Funke',
      desc: 'Für Menschen, die dir am Herzen liegen, würdest du die Hand ins Feuer legen – hoffentlich erst nach kurzem Pusten. Du bringst Schwung in jeden Raum und entzündest Begeisterung, noch bevor andere das Streichholz gefunden haben.',
    },
    drama: {
      title: 'ELEMENT FEUER · Funkenflug mit Stil',
      desc: 'In deinen Linien knistert das Temperament: Du fackelst nicht lange, wenn dich etwas packt – und hinterlässt dabei statt verbrannter Erde meistens ein verdammt gutes Gefühl.',
    },
    roast: {
      title: 'Feuer-Hand · Erst gezündet, dann gezögert',
      desc: 'Deine Geduld ist eher ein Streichholz als ein Kaminfeuer – kurz, hell und beeindruckend. Zum Glück machst du jede Ungeduld mit einem Lächeln wieder wett, dem kaum jemand böse sein kann.',
    },
  },
  wasser: {
    witzig: {
      title: 'Wasser-Hand · Tiefgang ohne Schwimmflügel',
      desc: 'Ein feines Liniennetz zeugt von echtem Fingerspitzengefühl. Du spürst Zwischentöne, die andere komplett überhören, und findest oft genau das richtige Wort – genau dann, wenn Stille gerade unbequem wird.',
    },
    drama: {
      title: 'ELEMENT WASSER · Gezeiten der Intuition',
      desc: 'Stille Wasser sind tief – und deine Handfläche ist ein halber Ozean. Hinter deiner ruhigen Art verbirgt sich ein feiner Spürsinn, der selbst hinter verschlossenen Türen noch das Wetter erkennt.',
    },
    roast: {
      title: 'Wasser-Hand · Liest zwischen Zeilen, die gar nicht da sind',
      desc: 'Deine Menschenkenntnis ist beängstigend präzise. Einziger Haken: Du merkst dir nicht nur jedes liebe Wort, sondern auch jeden schiefen Blick – trägst es aber mit beneidenswerter Eleganz.',
    },
  },
  luft: {
    witzig: {
      title: 'Luft-Hand · Leichter Geist, scharfe Pointe',
      desc: 'Deine Gedanken nehmen selten die Autobahn – sie bevorzugen die Panorama-Strecke mit Aussicht. Du hast ein Händchen dafür, schwere Themen leicht zu machen, ohne dass sie ihren Sinn verlieren.',
    },
    drama: {
      title: 'ELEMENT LUFT · Wind im Segel des Geistes',
      desc: 'Die Linien verraten einen wachen, beweglichen Kopf. Während andere noch im Nebel stehen, hast du längst das Fenster geöffnet, durchgelüftet und drei bessere Ideen auf den Tisch gelegt.',
    },
    roast: {
      title: 'Luft-Hand · Immer eine Pointe voraus',
      desc: 'Du bist geistreich, wendig und schwer festzunageln – besonders, wenn man dich auf einen einzigen Plan festlegen will. Aber mal ehrlich: Mit dir wird zumindest nie die Luft raus sein.',
    },
  },
  erde: {
    witzig: {
      title: 'Erde-Hand · Hat Hand und Fuß',
      desc: 'Klare Linien, verlässlicher Charakter: Auf dich kann man bauen – im Zweifel sogar ohne Baugenehmigung. Du brauchst keine große Show, weil deine Ruhe allein schon Eindruck macht.',
    },
    drama: {
      title: 'ELEMENT ERDE · Fels mit weichem Kern',
      desc: 'Während ringsum die Welt hektisch mit den Armen rudert, bleibst du gelassen stehen wie ein gut gesetzter Grenzstein – standhaft, warmherzig und erstaunlich schwer aus der Ruhe zu bringen.',
    },
    roast: {
      title: 'Erde-Hand · Standhaft bis an die Grenze der Sturheit',
      desc: 'Wenn du dir etwas in den Kopf gesetzt hast, bewegt dich nicht einmal ein freundlicher Orkan. Gut, dass dein Bauchgefühl meistens klüger ist als die Ratschläge von außen.',
    },
  },
};

const OPENING_QUIPS: Record<HumorMode, string[]> = {
  witzig: [
    'Eines liegt hier buchstäblich auf der Hand: Du verbindest Klugheit mit einer angenehm unverkrampften Art – eine Kombination, die seltener ist als ein pünktlicher Anschlusszug.',
    'Aurelia Noctis hat genau hingesehen. Deine Linien zeigen eine seltene Balance: genug Vernunft für den Alltag, genug Leichtsinn für die wirklich guten Geschichten.',
    'Diese Hand spricht Klartext, aber im besten Ton: Du gewinnst Menschen nicht durch Lautstärke, sondern durch Timing, Wärme und den gelegentlichen trockenen Kommentar.',
    'Zwischen deinen Falten steckt erstaunlich viel Musik. Wer dich unterschätzt, merkt meistens erst im Handumdrehen, wer hier eigentlich den Takt vorgibt.',
  ],
  drama: [
    'Tritt ins Mondlicht! Die Linien deiner Hand glänzen wie verschlüsselte Poesie – ein Werk aus Eigensinn, Herzenswärme und einem Hauch köstlicher Unvernunft.',
    'Die Sterne nicken anerkennend. Selten zeigt eine Handfläche so deutlich, dass jemand das Leben nicht nur abarbeitet, sondern ihm gelegentlich auch charmant widerspricht.',
    'Vernimm das Urteil der Linien: Dir wurde kein gewöhnlicher Pfad gezeichnet, sondern einer mit Aussicht, Umwegen und mindestens einer sehr guten Pointe.',
  ],
  roast: [
    'Hand aufs Herz: Du gibst dich nach außen herrlich gelassen, aber deine Linien verraten sofort, wie hellwach es hinter der Fassade zugeht.',
    'Der Schattenspiegel zeigt eine gefährliche Mischung: zu viel Schlagfertigkeit für langweilige Runden und genau genug Charme, um fast immer damit durchzukommen.',
    'Deine Hand ist erfrischend ehrlich – sie zeigt großes Talent, feinen Humor und eine leicht ausgeprägte Allergie gegen unnötige Umstände.',
  ],
};

function buildLineReading(
  line: DetectedLine,
  mode: HumorMode,
  rng: () => number
): LineReading {
  const highDepth = line.depthScore >= 62;
  const highCurve = line.curvatureScore >= 52;
  const highLength = line.lengthScore >= 64;

  if (line.id === 'heart') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Hand aufs Herz – Liebe, Wärme & Taktgefühl',
      drama: 'Bogen der leisen Leidenschaft',
      roast: 'Gefühlshaushalt unter der Lupe',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highCurve ? 'Großes Herz mit feinem Bogen' : 'Warmherzig, aber nicht leichtgläubig',
          summary:
            'Hand aufs Herz: Du brauchst keinen Kitsch, um tief zu empfinden. Ein echter Satz zur richtigen Zeit zählt bei dir mehr als hundert rote Rosen – und wer deinen Humor teilt, hat ohnehin schon die halbe Miete.',
        },
        {
          headline: highDepth ? 'Treue ohne Kleingedrucktes' : 'Leicht im Ton, tief im Kern',
          summary:
            'Deine Herzlinie verrät eine seltene Kunst: Du kannst Menschen sehr nah an dich heranlassen, ohne dich selbst dabei zu verlieren. Wer dein Vertrauen gewinnt, sitzt in der ersten Reihe.',
        },
        {
          headline: highLength ? 'Ein Händchen für echte Verbindungen' : 'Qualität statt Lautstärke',
          summary:
            'Oberflächliches Geplänkel lässt dich kalt, aber ein gutes Gespräch bis tief in die Nacht weckt sofort deinen Glanz. Dein Herz schlägt nicht für den Applaus, sondern für den echten Funken.',
        },
      ],
      drama: [
        {
          headline: 'DER SCHWUNG DER STILLEN ROMANTIK',
          summary:
            'Wie ein silberner Halbmond zieht deine Herzlinie über das Feld: Du liebst nicht mit halber Kraft, sondern ganz oder gar nicht – und merkst sofort, ob ein Lächeln echt ist oder nur geliehen.',
        },
        {
          headline: 'EIN HERZ MIT FEINEM GEHÖR',
          summary:
            'Du hörst nicht nur, was gesagt wird, sondern auch das leise Zögern dazwischen. Genau diese Aufmerksamkeit macht dich für andere schwer vergesslich.',
        },
      ],
      roast: [
        {
          headline: highCurve ? 'Kühler Kopf, weiches Zentrum' : 'Romantiker unter strenger Tarnung',
          summary:
            'Du tust gern ein wenig abgeklärt, aber deine Herzlinie petzt charmant: Hinter der lässigen Fassade steckt ein hoffnungslos loyaler Mensch, der für seine Liebsten heimlich Berge versetzt.',
        },
        {
          headline: 'Wählerisch – und das völlig zu Recht',
          summary:
            'Dein Herz hat keinen Tag der offenen Tür, sondern eine sehr vernünftige Gästeliste. Wer es drauf schafft, darf sich geschmeichelt fühlen – und sollte pünktlich erscheinen.',
        },
      ],
    };
    const chosen = pick(texts[mode], rng);
    return {
      id: line.id,
      name: line.name,
      funnySubtitle: subtitles[mode],
      color: line.color,
      headline: chosen.headline,
      summary: chosen.summary,
      metricLabel: 'Herzenswärme & Feingefühl',
      score: clampNumber(Math.round((line.depthScore + line.curvatureScore) / 2), 34, 98),
      points: line.points,
    };
  }

  if (line.id === 'head') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Geistesblitze, Sprachwitz & kluge Umwege',
      drama: 'Der leuchtende Faden des Verstandes',
      roast: 'Scharfsinn & kleine Kopfnüsse',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highCurve ? 'Fantasie mit Bodenhaftung' : 'Klarer Kopf, trockene Pointe',
          summary:
            'Deine Kopflinie hat Hand und Fuß – und trotzdem genau den kleinen Schwung, aus dem die besten Einfälle entstehen. Du erkennst den Haken an einer Sache meist noch, bevor der Verkäufer ausgesprochen hat.',
        },
        {
          headline: highLength ? 'Denkt zwei Ecken weiter' : 'Schnell im Schalten, elegant im Kontern',
          summary:
            'Dein Verstand arbeitet geräuschlos, aber präzise. Du musst nicht das letzte Wort haben – es reicht völlig, wenn dein Satz das Gespräch elegant auf den Punkt bringt.',
        },
        {
          headline: 'Aus dem Ärmel geschüttelte Lösungen',
          summary:
            'Wo andere komplizierte Pläne schmieden, siehst du oft die eine charmante Abkürzung. Nicht aus Bequemlichkeit – sondern weil Eleganz immer die kürzere Linie ist.',
        },
      ],
      drama: [
        {
          headline: 'DIE KLINGE DES FEINEN WORTES',
          summary:
            'Ein wacher Geist ruht in dieser Linie: Du durchschaust hohle Phrasen im Handumdrehen und rettest festgefahrene Runden mit einem einzigen, treffsicheren Gedanken.',
        },
        {
          headline: 'DER KOMPASS IM GEDANKENNEBEL',
          summary:
            'Selbst wenn um dich herum alle den Faden verlieren, hast du ihn längst ordentlich aufgewickelt – und fragst höflich, ob man jetzt zum Wesentlichen kommen dürfe.',
        },
      ],
      roast: [
        {
          headline: 'Scharfzüngig mit Samthandschuh',
          summary:
            'Deine Kopflinie verrät: Du kannst jemanden so höflich korrigieren, dass sich die Person erst zehn Minuten später wundert, warum sie sich gerade bedankt hat.',
        },
        {
          headline: 'Grübelt klug – manchmal auch zu klug',
          summary:
            'Du findest für jedes Problem drei brillante Lösungen und prüfst dann sicherheitshalber noch eine vierte. Manchmal darf der erste gute Einfall einfach gewinnen.',
        },
      ],
    };
    const chosen = pick(texts[mode], rng);
    return {
      id: line.id,
      name: line.name,
      funnySubtitle: subtitles[mode],
      color: line.color,
      headline: chosen.headline,
      summary: chosen.summary,
      metricLabel: 'Geistesgegenwart & Witz',
      score: clampNumber(Math.round((line.lengthScore + line.depthScore) / 2), 36, 99),
      points: line.points,
    };
  }

  if (line.id === 'life') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Schwung, Ausdauer & Lust am Leben',
      drama: 'Der große Bogen der Lebenskraft',
      roast: 'Energiehaushalt & Genussfaktor',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highDepth ? 'Lässt sich das Steuer nicht aus der Hand nehmen' : 'Entspannte Ausdauer',
          summary:
            'Ein kraftvoller Bogen um den Daumenballen: Du magst es, wenn das Leben Spielraum lässt. Selbst wenn du alle Hände voll zu tun hast, behältst du ein Gespür dafür, was wirklich zählt – und wann es Zeit für eine Pause ist.',
        },
        {
          headline: highCurve ? 'Weite Kurve, offener Horizont' : 'Ruhiger Atem, langer Weg',
          summary:
            'Deine Lebenslinie verspricht Neugier bis ins hohe Alter. Du sammelst lieber gute Erinnerungen als unnötigen Ballast – und verstehst die Kunst, aus einem normalen Tag ein kleines Fest zu machen.',
        },
        {
          headline: 'Stehauf-Qualität mit Stil',
          summary:
            'Kleine Gegenwinde werfen dich nicht aus der Bahn; du stellst einfach den Kragen hoch, ziehst eine Augenbraue nach oben und gehst weiter. Genau so schreibt man gute Kapitel.',
        },
      ],
      drama: [
        {
          headline: 'DER UNBEUGSAME LEBENSBOGEN',
          summary:
            'Tief und lebendig gräbt sich dein Weg in die Handfläche. Das Schicksal hat dir keinen Sprint, sondern eine wunderbare Reise mit reichlich Rückenwind zugedacht.',
        },
        {
          headline: 'KRAFT AUS DER GELASSENHEIT',
          summary:
            'Deine wahre Stärke liegt nicht im Hetzen, sondern im richtigen Rhythmus. Wer neben dir geht, merkt schnell, wie ansteckend gute Ruhe sein kann.',
        },
      ],
      roast: [
        {
          headline: 'Abenteuerlustig – solange der Rückweg gemütlich ist',
          summary:
            'Deine Lebenslinie liebt große Pläne und weite Horizonte, schätzt aber am Ende des Tages ein gutes Essen und ein bequemes Kissen mindestens genauso sehr. Eine äußerst vernünftige Haltung.',
        },
        {
          headline: 'Spart Energie für die wirklich guten Gelegenheiten',
          summary:
            'Manche nennen es Gemütlichkeit, deine Lebenslinie nennt es kluge Ressourcenverteilung. Wenn es darauf ankommt, bist du hellwach – und vorher eben angenehm sparsam.',
        },
      ],
    };
    const chosen = pick(texts[mode], rng);
    return {
      id: line.id,
      name: line.name,
      funnySubtitle: subtitles[mode],
      color: line.color,
      headline: chosen.headline,
      summary: chosen.summary,
      metricLabel: 'Lebensschwung & Ausdauer',
      score: clampNumber(Math.round(line.lengthScore * 0.55 + line.depthScore * 0.45), 38, 98),
      points: line.points,
    };
  }

  if (line.id === 'fate') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Glückliche Fügungen & gekonnte Improvisation',
      drama: 'Die goldene Linie der Bestimmung',
      roast: 'Plan, Zufall & gutes Timing',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highDepth ? 'Von langer Hand begünstigt' : 'Ein Händchen für glückliche Zufälle',
          summary:
            'Deine Schicksalslinie hält sich nicht sklavisch an gerade Regeln – genau wie die schönsten Wendungen im Leben. Was erst nach einem Umweg aussieht, entpuppt sich bei dir erstaunlich oft als Abkürzung.',
        },
        {
          headline: highLength ? 'Auf eigenem Kurs' : 'Der Zauber des richtigen Augenblicks',
          summary:
            'Du musst nicht alles erzwingen: Deine Linie zeigt, dass dir gute Gelegenheiten auffällig oft im richtigen Moment in die Hände fallen – vorausgesetzt, du hast sie nicht gerade in den Taschen vergraben.',
        },
        {
          headline: 'Nicht von der Hand zu weisender Rückenwind',
          summary:
            'Ein feiner Anstieg in der Handmitte deutet an: Ein Projekt oder Wunsch, den du schon länger im Hinterkopf bewegst, wartet eigentlich nur noch auf deinen ersten kleinen Schritt.',
        },
      ],
      drama: [
        {
          headline: 'DER PFAD DER SCHÖNEN ÜBERRASCHUNGEN',
          summary:
            'Golden zieht dein Los durch die Mitte der Hand! Das Universum plant für dich selten nach Lehrbuch, aber fast immer mit gutem Geschmack.',
        },
        {
          headline: 'VOM ZUFALL GEKÜSST',
          summary:
            'Wo andere vor verschlossenen Türen stehen, findest du beiläufig die Klinke, die längst offen war. Nenne es Glück – das Orakel nennt es Stil.',
        },
      ],
      roast: [
        {
          headline: 'Improvisiert so gut, dass es wie ein Masterplan wirkt',
          summary:
            'Deine Schicksalslinie beweist: Du brauchst gar keinen Fünfjahresplan, solange du im entscheidenden Moment souverän nickst und das Beste draus machst. Klappt verdächtig oft.',
        },
        {
          headline: 'Erfolg hat dich im Blick – du darfst nur nicht blinzeln',
          summary:
            'Das Schicksal reicht dir gern mal den kleinen Finger. Dein Talent besteht darin, freundlich zu lächeln und gleich das ganze Wochenende daraus zu machen.',
        },
      ],
    };
    const chosen = pick(texts[mode], rng);
    return {
      id: line.id,
      name: line.name,
      funnySubtitle: subtitles[mode],
      color: line.color,
      headline: chosen.headline,
      summary: chosen.summary,
      metricLabel: 'Rückenwind & Timing',
      score: clampNumber(Math.round(line.depthScore * 0.5 + line.lengthScore * 0.5), 35, 97),
      points: line.points,
    };
  }

  // 5th line: Mondberg-Falte (charming secret quirk with wordplay)
  const bonusSubtitles: Record<HumorMode, string> = {
    witzig: 'Die geheime Zugabe am Mondberg',
    drama: 'Das leise Siegel des Mondberges',
    roast: 'Charmante Nebenbemerkung der Linien',
  };
  const bonusTexts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
    witzig: [
      {
        headline: 'Die Falte der guten Nachsätze',
        summary:
          'Diese feine Randlinie verrät eine liebenswerte Gabe: Deine besten Bemerkungen kommen oft ganz beiläufig im Vorbeigehen – und sorgen genau dann für das ehrlichste Lachen im Raum.',
      },
      {
        headline: 'Das Zeichen des versteckten Asses im Ärmel',
        summary:
          'Du zeigst selten alle Karten auf einmal. Nicht aus Geheimniskrämerei, sondern weil eine gut gesetzte Überraschung einfach mehr Stil hat als lautes Ankündigen.',
      },
      {
        headline: 'Spur der spontanen Begeisterung',
        summary:
          'Ein kleiner Schwung am Mondberg beweist: Du kannst dich noch über Kleinigkeiten freuen – ein gutes Wortspiel, ein schönes Licht, eine unerwartete Einladung. Bewahre dir das unbedingt.',
      },
    ],
    drama: [
      {
        headline: 'DAS MONDSIEGEL DER FEINEN IRONIE',
        summary:
          'Nur wenige Hände tragen diese subtile Kerbe! Sie schenkt dir die Gabe, selbst in verfahrenen Lagen den einen Satz zu finden, der die Spannung im Handumdrehen in ein Lächeln verwandelt.',
      },
      {
        headline: 'ZEICHEN DES CHARMANTEN UMWEGS',
        summary:
          'Die Sterne zwinkern dir zu: Die schönste Entdeckung dieser Woche liegt nicht direkt auf dem Hauptweg, sondern einen halben Schritt daneben.',
      },
    ],
    roast: [
      {
        headline: 'Die Falte des „Das schüttle ich kurz aus dem Ärmel“',
        summary:
          'Du erledigst Dinge gern auf den letzten Drücker – und das Ärgerlichste für dein Umfeld ist, dass es am Ende trotzdem mühelos und verdammt gut aussieht.',
      },
      {
        headline: 'Kleine Schwäche für das letzte, charmante Wort',
        summary:
          'Du diskutierst nicht, um recht zu haben – du diskutierst, weil dir gerade noch eine Formulierung eingefallen ist, die einfach zu gut war, um sie ungesagt zu lassen.',
      },
    ],
  };

  const chosenBonus = pick(bonusTexts[mode], rng);
  return {
    id: line.id,
    name: line.name,
    funnySubtitle: bonusSubtitles[mode],
    color: line.color,
    headline: chosenBonus.headline,
    summary: chosenBonus.summary,
    metricLabel: 'Feinsinn am Mondberg',
    score: clampNumber(line.depthScore + 10, 40, 99),
    points: line.points,
  };
}

interface StatTemplate {
  label: string;
  emoji: string;
  highComment: string;
  lowComment: string;
}

const STAT_POOL: StatTemplate[] = [
  {
    label: 'Fingerspitzengefühl im richtigen Moment',
    emoji: '✨',
    highComment: 'Trifft den richtigen Ton, noch bevor andere das Instrument gestimmt haben.',
    lowComment: 'Direkt, ehrlich und erfrischend frei von künstlichen Schnörkeln.',
  },
  {
    label: 'Kunst, Dinge aus dem Ärmel zu schütteln',
    emoji: '🎩',
    highComment: 'Lässt selbst komplizierte Rettungstaten verblüffend mühelos aussehen.',
    lowComment: 'Setzt lieber auf solide Vorbereitung – und schläft dafür ruhiger.',
  },
  {
    label: 'Treffsicherheit bei trockenen Pointen',
    emoji: '🪶',
    highComment: 'Ein halber Satz reicht, und der halbe Tisch muss plötzlich schmunzeln.',
    lowComment: 'Lacht lieber herzlich mit als ständig den Alleinunterhalter zu spielen.',
  },
  {
    label: 'Talent für charmante Umwege',
    emoji: '🧭',
    highComment: 'Findet die schönsten Geschichten genau dort, wo kein Schild stand.',
    lowComment: 'Mag klare Wege – und kommt dafür als Erste oder Erster an.',
  },
  {
    label: 'Immunität gegen heiße Luft',
    emoji: '🌬️',
    highComment: 'Durchschaut große Versprechen mit einem einzigen freundlichen Lächeln.',
    lowComment: 'Gibt Menschen gern einen Vertrauensvorschuss – ein schöner Zug.',
  },
  {
    label: 'Gespür für gutes Timing',
    emoji: '⏳',
    highComment: 'Kommt selten zu früh, aber erstaunlich oft genau im richtigen Augenblick.',
    lowComment: 'Schafft sich den richtigen Augenblick einfach selbst.',
  },
  {
    label: 'Eleganz beim Widersprechen',
    emoji: '♟️',
    highComment: 'Kann so charmant „Nein“ sagen, dass es fast wie ein Kompliment klingt.',
    lowComment: 'Sagt klar, was Sache ist – spart allen Beteiligten wertvolle Zeit.',
  },
];

const OMEN_OBJECTS = [
  'Ein wohlgesetztes Kompliment zur rechten Zeit',
  'Ein vergessener Zettel mit einer überraschend guten Idee',
  'Ein Schlüssel, der beim ersten Versuch passt',
  'Eine kleine Münze mit Glanz auf der richtigen Seite',
  'Ein Buch, das genau an der richtigen Stelle aufschlägt',
  'Ein unerwartetes Lächeln im Vorbeigehen',
  'Ein warmes Getränk im genau richtigen Moment',
  'Eine grüne Ampel, mit der du nicht gerechnet hast',
];

const DAILY_WARNINGS: Record<HumorMode, string[]> = {
  witzig: [
    'Versprich heute nichts leichtfertig per Handschlag – dein Charme sorgt dafür, dass man dich sofort beim Wort nimmt.',
    'Hüte dich vor dem Satz „Das mache ich im Handumdrehen“ – manchmal hat die Schraube eine eigene Meinung.',
    'Wenn dir heute eine zu gute Pointe auf der Zunge liegt: Kurz lächeln, eine Sekunde warten – dann sitzt sie doppelt so gut.',
    'Verliere heute nicht die Geduld mit Leuten, die langsamer denken als du – schenke ihnen einfach ein freundliches Kopfnicken.',
  ],
  drama: [
    'Gib heute nichts voreilig aus der Hand, was dir lieb ist – besonders nicht deinen letzten freien Abend dieser Woche.',
    'Traue keinem allzu glatten Plan ohne kleine Lücke für den Zufall; gerade dort versteckt sich heute das Beste.',
    'Meide heute unnötige Eile – das Schicksal bevorzugt Menschen, die noch Zeit für einen zweiten Blick haben.',
  ],
  roast: [
    'Lass heute ausnahmsweise mal jemand anderen das letzte Wort haben – nur um zu sehen, wie verwirrt die Person danach guckt.',
    'Wenn dein Kopf heute wieder drei Schritte vorausrennt, nimm ruhig ab und zu die Füße mit.',
    'Widerstehe der Versuchung, eine perfekt funktionierende Sache noch schnell „zu optimieren“.',
  ],
};

const FORECASTS_48H: Record<HumorMode, string[]> = {
  witzig: [
    'In den nächsten 48 Stunden spielt dir das Timing in die Karten: Ein Gespräch nimmt eine unerwartet angenehme Wendung, und etwas, das dir zuletzt im Weg lag, löst sich fast im Handumdrehen.',
    'Die kommenden zwei Tage belohnen deinen feinen Sinn für Zwischentöne. Eine kleine Geste bringt eine große Reaktion – und ein längst fälliger Grund zum Schmunzeln steht schon vor der Tür.',
    'Innerhalb der nächsten 48 Stunden zahlt sich deine Gelassenheit aus: Während andere noch suchen, hast du die elegante Lösung längst bei der Hand. Gönn dir danach etwas Schönes.',
    'Zwei gute Tage für kluge Einfälle und leichte Begegnungen: Jemand erinnert sich überraschend warm an etwas, das du längst vergessen hattest. Nimm das Kompliment einfach an, ohne abzuwinken.',
  ],
  drama: [
    'In den kommenden 48 Stunden neigt sich das Glück ein kleines Stück zu dir herüber: Eine unerwartete Nachricht hellt deinen Tag auf, und ein kleiner Zufall wirkt, als wäre er von langer Hand für dich eingefädelt worden.',
    'Die Linien künden von zwei Tagen voller freundlicher Fügungen: Die richtige Begegnung zur rechten Stunde, ein treffendes Wort im rechten Moment – und am Abend das wohlige Gefühl, genau am richtigen Platz zu sein.',
  ],
  roast: [
    'Prognose für die nächsten 48 Stunden: Du wirst mindestens einmal völlig zu Recht „Hab ich doch gesagt“ denken – und es mit so viel Charme für dich behalten, dass man dir allein dafür applaudieren müsste.',
    'In den kommenden zwei Tagen beweist du wieder einmal dein Talent für stilvolle Rettung auf den letzten Metern. Am Ende sieht alles souverän aus – dein kleines Geheimnis bleibt bei Aurelia Noctis sicher verwahrt.',
  ],
};

const ORACLE_STAMPS: Record<HumorMode, string[]> = {
  witzig: ['HAND & FUSS', 'FEINES HÄNDCHEN', 'KLARE LINIE', 'GOLDENE SIGNATUR'],
  drama: ['MONDLICHT-SIEGEL', 'HOHES OMEN', 'STERNENGEPRÜFT', 'ORAKEL-SEGEN'],
  roast: ['CHARMANT ENTLARVT', 'SPITZE FEDER', 'FALTEN LÜGEN NICHT', 'MIT AUGENZWINKERN'],
};

/**
 * Generates a complete, charming & wordplay-rich German palm reading from CV PalmFeatures.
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
  const modeSalt = options.humorMode === 'witzig' ? 17 : options.humorMode === 'drama' ? 53 : 97;
  const sideSalt = options.handSide === 'left' ? 7 : 31;
  const rng = createRng((features.fingerprint ^ (modeSalt * 2654435761) ^ sideSalt) >>> 0);

  const archetype = pick(ARCHETYPES[options.humorMode], rng);
  const elementInfo = ELEMENT_COPY[features.element][options.humorMode];
  const openingQuip = pick(OPENING_QUIPS[options.humorMode], rng);

  const handSideNote =
    options.handSide === 'left'
      ? options.humorMode === 'roast'
        ? 'Linke Hand: Zeigt deine angeborenen Talente – also das brillante Startpaket, mit dem die Natur dich ins Rennen geschickt hat.'
        : 'Linke Hand: Zeigt deine angeborenen Anlagen, stillen Wünsche und das feine Gespür, das du von Haus aus mitbringst.'
      : options.humorMode === 'roast'
        ? 'Rechte Hand: Zeigt, was du aus deinen Anlagen gemacht hast – eine herrlich eigenwillige Handschrift.'
        : 'Rechte Hand: Zeigt deinen aktiven Weg, deine Entscheidungen und die Spuren deiner schönsten Umwege.';

  const lineReadings = features.lines.map((l) => buildLineReading(l, options.humorMode, rng));

  const heart = features.lines.find((l) => l.id === 'heart');
  const head = features.lines.find((l) => l.id === 'head');
  const life = features.lines.find((l) => l.id === 'life');
  const fate = features.lines.find((l) => l.id === 'fate');

  // Deterministically pick 5 distinct stats from STAT_POOL so each hand gets a tailored profile
  const shuffledPool = [...STAT_POOL];
  for (let i = shuffledPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledPool[i], shuffledPool[j]] = [shuffledPool[j], shuffledPool[i]];
  }

  const baseScores = [
    clampNumber(Math.round(((heart?.curvatureScore ?? 62) + (heart?.depthScore ?? 64)) / 2 + rng() * 14 - 4), 42, 98),
    clampNumber(Math.round(((head?.lengthScore ?? 65) + (fate?.depthScore ?? 60)) / 2 + rng() * 14 - 5), 38, 97),
    clampNumber(Math.round(45 + features.creaseDensity * 0.45 + rng() * 14), 35, 96),
    clampNumber(Math.round(((life?.curvatureScore ?? 60) + (fate?.lengthScore ?? 60)) / 2 + rng() * 14 - 6), 36, 95),
    clampNumber(Math.round(((head?.curvatureScore ?? 58) + (life?.depthScore ?? 62)) / 2 + rng() * 12 - 4), 39, 97),
  ];

  const stats: FunStat[] = shuffledPool.slice(0, 5).map((tpl, idx) => {
    const value = baseScores[idx];
    return {
      label: tpl.label,
      emoji: tpl.emoji,
      value,
      comment: value >= 62 ? tpl.highComment : tpl.lowComment,
    };
  });

  const luckyNumber = (Math.abs(features.fingerprint) % 88) + 11;
  const luckySnack = pick(OMEN_OBJECTS, rng);
  const dailyWarning = pick(DAILY_WARNINGS[options.humorMode], rng);
  const forecast48h = pick(FORECASTS_48H[options.humorMode], rng);
  const oracleStamp = pick(ORACLE_STAMPS[options.humorMode], rng);

  return {
    id: options.id ?? `scan-${Date.now()}-${Math.floor(rng() * 10000)}`,
    timestamp: options.timestamp ?? Date.now(),
    handSide: options.handSide,
    humorMode: options.humorMode,
    imageDataUrl: options.imageDataUrl,
    thumbnailDataUrl: options.thumbnailDataUrl,
    features,
    archetypeTitle: archetype.title,
    archetypeBadge: archetype.badge,
    elementTitle: elementInfo.title,
    elementDescription: elementInfo.desc,
    openingQuip,
    handSideNote,
    lines: lineReadings,
    stats,
    forecast48h,
    luckyNumber,
    luckySnack,
    dailyWarning,
    oracleStamp,
  };
}
