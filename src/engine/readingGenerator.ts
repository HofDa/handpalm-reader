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
    tagline: 'Absurd, verspielt & voller Wortwitz',
  },
  {
    id: 'drama',
    label: 'Hohepriesterin',
    emoji: '🔮',
    tagline: 'Pompös-prophetisch mit Augenrollen',
  },
  {
    id: 'roast',
    label: 'Schattenspiegel',
    emoji: '🔥',
    tagline: 'Frech, entlarvend & liebevoll gemein',
  },
];

export const SCAN_MESSAGES: string[] = [
  'Zähle die Linien. Und gleich nochmal – eine ist weggelaufen…',
  'Frage den Daumen, ob er drückt…',
  'Lasse die Lebenslinie kurz ins Röhrchen pusten…',
  'Entstaube das dritte Auge – es war im Urlaub…',
  'Bitte die Kopflinie, mal kurz den Kopf auszuschalten…',
  'Übersetze aus dem Handschriftlichen ins Handgreifliche…',
  'Prüfe, ob alles Hand und Fuß hat. Der Fuß wird nachgereicht…',
  'Verhandle mit der Schicksalslinie über ein Exklusiv-Interview…',
  'Kläre mit dem kleinen Finger, wer hier wem was reicht…',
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
    { title: 'Der Daumen, nach dem sich alle richten', badge: 'Faustregel-Erfindung' },
    { title: 'Hat den Dreh raus – weiß nur nicht mehr, wo', badge: 'Schraubenlocker' },
    { title: 'Ein Händchen für alles, zwei für den Rest', badge: 'Vierhändig begabt' },
    { title: 'Kleiner Finger, sehr große Pläne', badge: 'Fingerzeig des Kosmos' },
    { title: 'Wer dir den kleinen Finger reicht, kriegt ein Gedicht', badge: 'Reimgefahr' },
    { title: 'Eine Hand wäscht die andere – deine nebenbei noch Socken', badge: 'Multitasking-Siegel' },
    { title: 'Handfest im Kopf, luftig in der Hosentasche', badge: 'Krümel-Kompetenz' },
  ],
  drama: [
    { title: 'Erwähltes Wesen des Siebten Knöchels', badge: 'Knöchel-Orden' },
    { title: 'Die Prophezeiung, die man im Archiv verlegt hatte', badge: 'Endlich gefunden' },
    { title: 'Hüter der heiligen Handcreme', badge: 'Geschmeidigkeits-Weihe' },
    { title: 'Die Hand, vor der sich selbst Handschuhe verneigen', badge: 'Fingerkuppen-Krone' },
    { title: 'Botschaft aus einer Zukunft mit besserem Wetter', badge: 'Sternen-Eilzustellung' },
  ],
  roast: [
    { title: 'Mehr Daumen als Plan', badge: 'Daumen-Diagnose' },
    { title: 'Hält das Heft in der Hand – leider verkehrt herum', badge: 'Leserichtung: kreativ' },
    { title: 'Zwei linke Hände, aber beide mit Stil', badge: 'Linkshand ehrenhalber' },
    { title: 'Fingerspitzengefühl, aber mit Fäustlingen', badge: 'Grobmotorik-Poesie' },
    { title: 'Würde für dich die Hand ins Feuer legen. Mit Grillzange.', badge: 'Lauwarm-Loyal' },
  ],
};

const ELEMENT_COPY: Record<
  PalmElement,
  Record<HumorMode, { title: string; desc: string }>
> = {
  feuer: {
    witzig: {
      title: 'Feuer-Hand · Brennt für alles, auch für Unsinn',
      desc: 'Du würdest für deine Leute die Hand ins Feuer legen – und vorher noch Marshmallows draufspießen. Deine Begeisterung ist hochansteckend: Ärzte raten zu Abstand, Freunde zu mehr davon. Rauchmelder grüßen dich mit Vornamen.',
    },
    drama: {
      title: 'ELEMENT FEUER · Die Glut der tausend Grillabende',
      desc: 'Siehe, in dieser Hand lodert eine Flamme, so alt wie das erste Würstchen. Prometheus brachte den Menschen das Feuer – du bringst ihnen die gute Laune dazu. Und vergisst die Grillzange. Jedes Mal. Es steht geschrieben.',
    },
    roast: {
      title: 'Feuer-Hand · Heißblütig mit Wackelkontakt',
      desc: 'Deine Zündschnur ist so kurz, dass man sie unter dem Mikroskop suchen muss. Dafür kühlst du genauso schnell wieder ab – wie ein Toaster mit Gefühlen, der sich hinterher für die Krümel entschuldigt.',
    },
  },
  wasser: {
    witzig: {
      title: 'Wasser-Hand · Tiefgang mit Nichtschwimmerbecken',
      desc: 'Stille Wasser sind tief – du bist ein ganzes Hallenbad, inklusive Wellenbad um halb vier. Du spürst Stimmungen, bevor sie den Raum betreten, und weinst bei Werbung für Bausparverträge. Das ist kein Makel, das ist ein hoher Wasserstand.',
    },
    drama: {
      title: 'ELEMENT WASSER · Gezeiten der Empfindsamkeit',
      desc: 'Der Mond zieht an den Meeren – und an dir, meist gegen 23 Uhr, wenn du über ein Gespräch von vor sechs Jahren nachdenkst. Deine Intuition ist ein Tiefseefisch: selten gesehen, aber er leuchtet.',
    },
    roast: {
      title: 'Wasser-Hand · Nah am Wasser gebaut, mit Bootssteg',
      desc: 'Du merkst dir jede kleine Kränkung so sorgfältig wie andere Leute Geburtstage. Zum Ausgleich verzeihst du wie ein Ozean: langsam, gründlich und mit gelegentlichem Treibgut am Strand.',
    },
  },
  luft: {
    witzig: {
      title: 'Luft-Hand · Luftschlösser mit Baugenehmigung',
      desc: 'Du baust Luftschlösser – aber mit Statik, Fluchtwegen und Wintergarten. Deine Gedanken fliegen so hoch, dass sie Vielfliegermeilen sammeln, und landen trotzdem pünktlich. Meistens. Manchmal auf dem Nachbarflughafen.',
    },
    drama: {
      title: 'ELEMENT LUFT · Der Atem der Gedankenvögel',
      desc: 'Aus dieser Hand steigen Ideen auf wie Spatzen aus einer Hecke: zahlreich, laut und in alle Himmelsrichtungen. Fange die eine, die golden glänzt. Die anderen tun nur so – es sind lackierte Tauben.',
    },
    roast: {
      title: 'Luft-Hand · Viel Wind um viele Sachen',
      desc: 'Du hast so viele Ideen, dass du eine Abstellkammer für halbfertige Pläne bräuchtest – und eine zweite für die Pläne zur Abstellkammer. Heiße Luft produzierst du nie. Höchstens lauwarme, aber mit Anspruch.',
    },
  },
  erde: {
    witzig: {
      title: 'Erde-Hand · Hat Hand, Fuß und Gartenzwerg',
      desc: 'Du bist so geerdet, dass Kompassnadeln sich an dir orientieren. Wenn um dich herum alles Kopf steht, stehst du – auf beiden Füßen, mit belegtem Brot. Eichen halten dich für eine Kollegin oder einen Kollegen und nicken dir zu.',
    },
    drama: {
      title: 'ELEMENT ERDE · Fels in der Brandung des Alltags',
      desc: 'Einst fragten die Berge dich, wie man so ruhig bleibt. Du hast nur genickt. Seitdem schreiben die Berge ein Buch darüber. Es dauert. Sehr lange. Es sind eben Berge.',
    },
    roast: {
      title: 'Erde-Hand · Bodenständig bis zur Bodenhaftung',
      desc: 'Du bist so schwer aus der Ruhe zu bringen, dass Erdbeben bei dir vorher einen Termin anfragen. Veränderung findest du großartig – solange sie in zwanzig Jahren stattfindet und schriftlich angekündigt wird.',
    },
  },
};

const OPENING_QUIPS: Record<HumorMode, string[]> = {
  witzig: [
    'Aurelia Noctis hat lange auf diese Hand geschaut. Dann hat sie die Brille geputzt und nochmal geschaut. Fazit: Hier hat jemand das Leben fest im Griff – nur nicht immer an der Stelle, die dafür vorgesehen ist.',
    'Die gute Nachricht: Deine Hand ist voller Linien. Die bessere: Keine davon ist ein Kassenbon. Das spricht für einen Charakter, der sich nicht festhalten lässt – außer beim Händchenhalten.',
    'Was hier auf der Hand liegt, ist erstaunlich viel: Talent, Eigensinn und ein Krümel. Den Krümel deuten wir selbstverständlich als Zeichen.',
    'Deine Handfläche liest sich wie ein Krimi, in dem der Gärtner unschuldig ist und die Topfpflanze alles geplant hat. Verschlungen, spannend, leicht feucht.',
  ],
  drama: [
    'HALT! Die Kristallkugel ist beschlagen – denn deine Hand strahlt eine Wärme aus, wie sie nur Auserwählte und frisch gebügelte Bettwäsche besitzen.',
    'Seit dreitausend Jahren lese ich Hände. Pharaonen, Bäcker, einen sehr verwirrten Postboten. Doch diese Hand … diese Hand hat etwas, das ich nur flüstern kann: Charakter. Und eine Schwiele.',
    'Die Sterne haben getagt, die Planeten abgestimmt, Saturn hat sich enthalten. Das Ergebnis ist eindeutig: Du bist zu Großem bestimmt. Oder zu Mittelgroßem mit Meerblick.',
  ],
  roast: [
    'Hand aufs Herz – nein, die andere Hand, diese hier brauche ich noch. Also: Deine Linien sehen aus, als hätte das Schicksal beim Zeichnen telefoniert. Trotzdem ist was Schönes draus geworden.',
    'Der Schattenspiegel hat deine Hand gesehen und kurz gelacht. Dann hat er sich entschuldigt, denn ehrlich gesagt: Die Hand ist ziemlich gut. Er hatte nur nicht damit gerechnet.',
    'Deine Hand ist wie du: Auf den ersten Blick unauffällig, auf den zweiten verdächtig, auf den dritten eigentlich großartig. Der vierte Blick kostet extra.',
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
      witzig: 'Herzklopfen, Herzschmerz & Herzhaftes',
      drama: 'Der Purpurbogen der Leidenschaft',
      roast: 'Gefühle, ungefiltert & mit Pfand',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highCurve ? 'Ein Herz so groß wie eine Hüpfburg' : 'Herzlich, aber mit Türsteher',
          summary:
            'Deine Herzlinie schwingt wie eine Hängematte zwischen zwei Palmen – entspannt, einladend und schwer wieder zu verlassen. Wer bei dir einzieht, zahlt keine Miete, muss aber deine Witze ertragen. Fairer Deal.',
        },
        {
          headline: highDepth ? 'Liebe mit Tiefgang und Rettungsring' : 'Romantik im Energiesparmodus',
          summary:
            'Du liebst nicht oberflächlich, sondern mit Unterkellerung. Andere verschicken Herzchen – du verschickst ein Herz mit Gebrauchsanweisung, Garantieschein und dem Zettel „Pfleglich behandeln, beißt nur aus Zuneigung“.',
        },
        {
          headline: highLength ? 'Herzlinie in Überlänge – quasi der Director’s Cut' : 'Kurz, aber herzhaft',
          summary:
            'Du verliebst dich in Lachen, in kluge Sätze und gelegentlich in sehr gutes Brot. Das Orakel urteilt nicht. Das Orakel hat selbst einmal ein Baguette zu lange angesehen.',
        },
      ],
      drama: [
        {
          headline: 'DAS HERZ, DAS ZWEIMAL KLOPFT',
          summary:
            'Einmal für die Liebe – und einmal, um zu fragen, ob jemand zu Hause ist. Wie ein purpurner Halbmond spannt sich deine Herzlinie. Dichter würden Sonette darüber schreiben, hätten sie nicht gerade selbst Liebeskummer.',
        },
        {
          headline: 'SIEHE, DIE HÄNGEBRÜCKE AMORS',
          summary:
            'Die Alten nannten diese Linie „Amors Hängebrücke“. Die Jungen nennen sie „kompliziert“. Du nennst sie gar nicht – du fühlst sie. Bevorzugt laut, mit Musik und einer sehr großen Decke.',
        },
      ],
      roast: [
        {
          headline: highCurve ? 'Harte Schale, Schokoladenkern mit Füllung' : 'Gefühle? Nur nach Terminvereinbarung',
          summary:
            'Du tust so cool, dass Pinguine dich um Rat fragen. Aber deine Herzlinie petzt: Du hast bei der Tierdoku geweint. Bei der Stelle mit dem Otter. Wir haben es alle gesehen.',
        },
        {
          headline: 'Verliebt sich schnell, gibt es langsam zu',
          summary:
            'Dein Herz ist ein Hotel mit strenger Rezeption: Wer einchecken will, wird dreimal von oben bis unten gemustert – und bekommt dann die Suite, Frühstück ans Bett und lebenslanges Wohnrecht.',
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
      metricLabel: 'Kuscheltemperatur',
      score: clampNumber(Math.round((line.depthScore + line.curvatureScore) / 2), 34, 98),
      points: line.points,
    };
  }

  if (line.id === 'head') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Geistesblitze & Gedankensprünge mit Anlauf',
      drama: 'Der Silberfaden des Verstandes',
      roast: 'Grübelzentrale mit Notausgang',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highCurve ? 'Denkt um die Ecke – und um die nächste gleich mit' : 'Geradeaus gedacht, quer gelacht',
          summary:
            'Deine Kopflinie schlägt einen Bogen wie ein Gedanke, der beim Bäcker beginnt und bei der Frage endet, ob Enten Knie haben. (Haben sie. Gern geschehen.)',
        },
        {
          headline: highLength ? 'Ein Kopf mit Anbau und Dachterrasse' : 'Kompakt, aber mit Turbo',
          summary:
            'Du hast mehr Ideen im Kopf als eine Schublade Socken – und genau wie bei Socken findest du nie die passende zweite. Macht nichts: Deine Einzelstücke sind ohnehin die besten.',
        },
        {
          headline: 'Kopf hoch – aber nicht zu hoch, da hängt eine Lampe',
          summary:
            'Dein Verstand funktioniert wie ein Taschenmesser: Schraubenzieher, Korkenzieher, Pinzette – und diese eine Klinge, von der niemand weiß, wofür sie ist. Vermutlich für Pointen.',
        },
      ],
      drama: [
        {
          headline: 'DER GEIST, DER DURCH WÄNDE DENKT',
          summary:
            'Höre, sterbliches Wesen! Diese Linie trägt die Gabe der Erkenntnis. Du wirst Rätsel lösen, an denen Philosophen zerbrachen – zum Beispiel, wohin die ganzen Tupperdeckel verschwinden.',
        },
        {
          headline: 'DIE KRONE DER GEDANKENGEWITTER',
          summary:
            'Unwetter ziehen durch deinen Kopf – keine Sorge, nur geistige. Blitz, Donner, Einfall. Wer neben dir steht, sollte einen Regenschirm für herabfallende Ideen bei sich tragen.',
        },
      ],
      roast: [
        {
          headline: 'Denkt so viel, dass der Kopf Überstunden einreicht',
          summary:
            'Du schläfst nachts erst ein, nachdem du noch einmal gründlich durchgegangen bist, was du vor Jahren auf einer Feier falsch gesagt hast. Deine Kopflinie empfiehlt: Ablage P. Für „Passiert“.',
        },
        {
          headline: 'Klug genug zum Zweifeln, zu klug zum Aufhören',
          summary:
            'Du wägst Entscheidungen so lange ab, dass die Waage inzwischen eine Kur beantragt hat. Tipp der Linie: Wirf eine Münze. Ärgert dich das Ergebnis, nimm das andere – dann weißt du, was du eigentlich wolltest.',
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
      metricLabel: 'Geistesblitz-Frequenz',
      score: clampNumber(Math.round((line.lengthScore + line.depthScore) / 2), 36, 99),
      points: line.points,
    };
  }

  if (line.id === 'life') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Lebenslust, Ausdauer & Nickerchen-Kompetenz',
      drama: 'Der heilige Bogen des Daseins',
      roast: 'Akkustand & Sofa-Gravitation',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highDepth ? 'Lebt in vollen Zügen – mit Sitzplatzreservierung' : 'Lebenskunst im Schongang',
          summary:
            'Deine Lebenslinie schlingt sich so selbstbewusst um den Daumenballen, als hätte sie dort einen Zweitwohnsitz. Du nimmst das Leben, wie es kommt – und schickst es zurück, wenn die Soße fehlt.',
        },
        {
          headline: highCurve ? 'Ein Lebensbogen wie eine Achterbahn – mit Fotopunkt' : 'Gerader Weg, beste Aussicht',
          summary:
            'Langeweile ist bei dir nicht vorgesehen: Ein Einkauf wird zur Expedition, ein Spaziergang zur Saga in drei Bänden. Biografen werden sich um dich streiten – und sich dann versöhnen, weil du es so willst.',
        },
        {
          headline: 'Hundert Jahre, mindestens die Hälfte mit Snacks',
          summary:
            'Die Linie ist lang, tief und hat ungefähr in der Mitte eine kleine Kerbe. Die Fachliteratur deutet sie als „großes Abenteuer“. Wir tippen auf „Mittagsschlaf von historischem Ausmaß“. Beides ist schön.',
        },
      ],
      drama: [
        {
          headline: 'DIE LINIE, VOR DER SICH CHRONOS VERBEUGT',
          summary:
            'Der Gott der Zeit warf einen Blick auf deine Hand und drehte seine Sanduhr um – aus Respekt. Oder weil sie leer war. So oder so: Dir steht eine lange Reise bevor, und du bekommst den Fensterplatz.',
        },
        {
          headline: 'DIE KRAFT DER SIEBEN FRÜHSTÜCKE',
          summary:
            'Aus dieser Linie spricht eine Lebensenergie, wie sie nur aus wahrhaft guten Mahlzeiten entsteht. Uralte Schriften nennen sie die „Brunch-Aura“. Wer dich am Sonntagmorgen stört, stört den Kosmos.',
        },
      ],
      roast: [
        {
          headline: 'Abenteuerlust mit eingebautem Heimweh',
          summary:
            'Du willst die Welt sehen – am liebsten in Dokumentationen, mit Decke und Tee. Deine Lebenslinie respektiert das: Auch ein Sofa ist ein Kontinent, wenn man es nur lange genug bereist.',
        },
        {
          headline: 'Energiesparlampe mit Flutlicht-Momenten',
          summary:
            'Achtzig Prozent der Zeit läufst du im Stromsparmodus, zwanzig Prozent bist du ein Feuerwerk. Das Orakel nennt das Effizienz. Deine Freunde nennen es „Wann kommst du endlich?“.',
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
      metricLabel: 'Lebenslust in Hüpfburgen',
      score: clampNumber(Math.round(line.lengthScore * 0.55 + line.depthScore * 0.45), 38, 98),
      points: line.points,
    };
  }

  if (line.id === 'fate') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Schicksal, Zufall & kosmische Paketzustellung',
      drama: 'Der goldene Faden der Vorsehung',
      roast: 'Lebensplan (Entwurf, Version 47)',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highDepth ? 'Das Schicksal hat deine Nummer gespeichert' : 'Das Schicksal hat dich auf „Vielleicht“ gesetzt',
          summary:
            'Deine Schicksalslinie verläuft wie eine Paketsendung: Sie kommt an, aber über Umwege, die niemand nachvollziehen kann – und am Ende liegt das Glück beim Nachbarn. Klingeln lohnt sich.',
        },
        {
          headline: highLength ? 'In Großbuchstaben vorherbestimmt' : 'Schicksal in Schönschrift, nur etwas klein',
          summary:
            'Das Universum hat einen Plan für dich. Leider hat es ihn auf eine Serviette gekritzelt, und die liegt irgendwo zwischen Neptun und deiner Jackentasche. Such zuerst in der Jackentasche. Neptun ist sehr weit.',
        },
        {
          headline: 'Glück ist, wenn der Zufall Überstunden macht',
          summary:
            'In der Mitte deiner Hand gabelt sich der Weg: Der eine führt zu Ruhm und Reichtum, der andere zu einem wirklich sehr guten Käse. Das Orakel weiß nicht, welcher besser ist. Das Orakel mag Käse.',
        },
      ],
      drama: [
        {
          headline: 'DIE GÖTTER WÜRFELN – UND DEINE SIND GEZINKT',
          summary:
            'Golden glüht die Linie der Bestimmung! Die Schicksalsweberinnen haben deinen Lebensfaden gesponnen, kurz innegehalten und dann noch Glitzer draufgeklebt. Das kommt selten vor. Normalerweise nur bei Einhörnern.',
        },
        {
          headline: 'DAS ORAKEL HAT GESPROCHEN – UND SICH VERSPROCHEN',
          summary:
            'Groß wird dein Ruhm sein, weit dein Ruf, tief dein … Moment, die Linie macht hier eine Kurve. Sagen wir: groß, weit und tief beeindruckend. Das passt immer.',
        },
      ],
      roast: [
        {
          headline: 'Improvisiert so gut, dass es wie Absicht aussieht',
          summary:
            'Deine Schicksalslinie ist kein Plan, sie ist eine Jazz-Session. Du triffst nicht jeden Ton, aber spielst so überzeugt, dass am Ende alle klatschen – auch die, die nicht wissen, warum.',
        },
        {
          headline: 'Der Zufall ist dein Assistent – und er hat gekündigt',
          summary:
            'Bisher bist du erstaunlich gut damit durchgekommen, alles auf den letzten Drücker zu erledigen. Der Zufall lässt ausrichten: Er braucht ab sofort mehr Vorlauf. Mindestens zwanzig Minuten.',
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
      metricLabel: 'Kosmischer Rückenwind',
      score: clampNumber(Math.round(line.depthScore * 0.5 + line.lengthScore * 0.5), 35, 97),
      points: line.points,
    };
  }

  // 5th line: Mondberg-Falte (the oracle's secret absurd bonus)
  const bonusSubtitles: Record<HumorMode, string> = {
    witzig: 'Die geheime Zugabe am Mondberg',
    drama: 'Das verborgene Siegel des Mondberges',
    roast: 'Eine Fußnote, die keiner bestellt hat',
  };
  const bonusTexts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
    witzig: [
      {
        headline: 'Die Falte der verlegten Gedanken',
        summary:
          'Hier wohnen deine besten Ideen, wenn sie gerade nicht zu Hause sind. Sie kommen meistens zurück – kurz vor dem Einschlafen, ohne Schlüssel, und wollen ausgerechnet dann reden.',
      },
      {
        headline: 'Die Kerbe des heimlichen Talents',
        summary:
          'Du hast ein verborgenes Talent, und diese Falte verrät es: Opernsingen, Origami oder das Erkennen von Hunden allein am Bellen. Die Linie ist an der Stelle leider etwas verschwommen. Probier alle drei.',
      },
      {
        headline: 'Das Mal der unaufhaltsamen Wortspiele',
        summary:
          'Wer diese Falte trägt, kann nicht anders: Wortwitze fallen dir ein wie Äpfel vom Baum – ungefragt und direkt auf die Köpfe der anderen. Newton hätte sich gefreut. Dein Umfeld seufzt liebevoll.',
      },
    ],
    drama: [
      {
        headline: 'DAS SIEGEL DER MONDKATZE',
        summary:
          'Nur jede tausendste Hand trägt diese Falte. Sie bedeutet: In einem früheren Leben warst du eine Katze, die auf einem Mondstrahl schlief. Daher deine Liebe zu sonnigen Fensterbänken – und dein heiliges Recht, Dinge vom Tisch zu schubsen.',
      },
      {
        headline: 'DIE RUNE DES UNERKLÄRLICHEN',
        summary:
          'Diese Falte widerspricht allen Lehrbüchern der Handlesekunst. Drei Gelehrte stritten über sie: Zwei wanderten aus, einer züchtet seitdem Alpakas. Sie bedeutet Großes. Vermutlich.',
      },
    ],
    roast: [
      {
        headline: 'Die Falte des „Ich mach das gleich“',
        summary:
          'Diese Linie entsteht, wenn man zu oft „gleich“ sagt. Wissenschaftlich betrachtet ist dein „gleich“ eine eigene Zeiteinheit irgendwo zwischen fünf Minuten und dem nächsten Schaltjahr.',
      },
      {
        headline: 'Die Kerbe der Kühlschrank-Philosophie',
        summary:
          'Du öffnest den Kühlschrank, starrst hinein und erwartest Antworten auf die großen Fragen. Diese Falte sagt: Die Antworten sind nicht im Kühlschrank. Aber der Pudding. Und der ist auch eine Antwort.',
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
    metricLabel: 'Mondberg-Magie',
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
    label: 'Überzeugungskraft gegenüber Gurken',
    emoji: '🥒',
    highComment: 'Gurken nennen dich „Chef“. Essiggurken salutieren.',
    lowComment: 'Gurken bleiben skeptisch. Aber Gurken sind auch schwierig.',
  },
  {
    label: 'Drücken an Türen mit „Ziehen“-Schild',
    emoji: '🚪',
    highComment: 'Du drückst mit solcher Überzeugung, dass die Tür sich umentscheidet.',
    lowComment: 'Du ziehst tatsächlich. Die Tür ist sprachlos.',
  },
  {
    label: 'Autorität bei Tauben',
    emoji: '🕊️',
    highComment: 'Tauben halten dich für eine Amtsperson. Nutze die Macht weise.',
    lowComment: 'Tauben misstrauen dir. Das ehrt dich.',
  },
  {
    label: 'Ideen am Schopf packen',
    emoji: '💡',
    highComment: 'Du packst Ideen am Schopf – sogar die mit Glatze.',
    lowComment: 'Du lässt Ideen erst ausreden. Ausgesprochen höflich.',
  },
  {
    label: 'Daumendrück-Kapazität',
    emoji: '👍',
    highComment: 'Bis zu vierzehn Prüfungen gleichzeitig, inklusive Wetter.',
    lowComment: 'Ein Daumen pro Anliegen. Ehrliches Handwerk.',
  },
  {
    label: 'Handlungsstränge pro Woche',
    emoji: '🧶',
    highComment: 'So viele, dass man daraus einen Pullover stricken könnte.',
    lowComment: 'Ein einziger Strang, aber dafür sauber verknotet.',
  },
  {
    label: 'Talent, Butter streichzart zu denken',
    emoji: '🧈',
    highComment: 'Deine Butter ist weich, bevor sie den Kühlschrank verlässt.',
    lowComment: 'Deine Butter bleibt hart. Wie deine Prinzipien.',
  },
  {
    label: 'Glaubwürdigkeit bei Pferden',
    emoji: '🐎',
    highComment: 'Das Pferd nickt. Pferde nicken selten.',
    lowComment: 'Das Pferd erbittet sich Bedenkzeit.',
  },
];

const OMEN_OBJECTS = [
  'Eine Ente, die dich etwas zu lange ansieht',
  'Ein Löffel, der falsch herum in der Schublade liegt',
  'Ein einzelner Handschuh – er weiß Bescheid',
  'Eine Socke, die aus der Waschmaschine zurückkehrt',
  'Ein Brot mit verdächtig viel Selbstbewusstsein',
  'Ein Kugelschreiber, der beim ersten Klick schreibt',
  'Eine Wolke in Form deines Ellenbogens',
  'Ein Radiergummi, der nach Ananas riecht',
  'Ein Parkautomat, der Wechselgeld gibt',
];

const DAILY_WARNINGS: Record<HumorMode, string[]> = {
  witzig: [
    'Gib heute niemandem die Hand, der sie behalten will.',
    'Leg heute nicht die Hand ins Feuer. Auch nicht für Toast.',
    'Wenn dir heute jemand die Hand reicht: zurückgeben. Das ist keine Schenkung.',
    'Trau heute keiner Gurke, die verdächtig gerade gewachsen ist.',
    'Meide Menschen, die „Kurze Frage“ sagen und dabei einen Ordner tragen.',
  ],
  drama: [
    'HÜTE DICH vor dem dritten Teelöffel. Du weißt, welcher gemeint ist.',
    'Eine Gestalt mit Hut wird dir eine Frage stellen. Die Antwort lautet „Mittwoch“. Frage nicht, warum.',
    'Wandle heute nicht unter Leitern. Wandle auch nicht über Leitern. Lass Leitern ganz allgemein in Frieden.',
  ],
  roast: [
    'Du wirst heute wieder „Bin gleich da“ schreiben, während du noch die zweite Socke suchst. Die Linien sehen alles.',
    'Hör auf, Zimmerpflanzen zu fragen, wie es ihnen geht, wenn du sie nicht gießt.',
    'Nimm heute nichts persönlich – schon gar nicht diese Deutung.',
  ],
};

const FORECASTS_48H: Record<HumorMode, string[]> = {
  witzig: [
    'In den nächsten 48 Stunden wirst du etwas suchen, das du gerade in der Hand hältst. Das Orakel empfiehlt: zuerst in der Hand nachsehen. Danach stehen alle Zeichen auf Durchbruch – vermutlich beim Öffnen eines widerspenstigen Glases.',
    'Binnen zwei Tagen begegnet dir eine Gelegenheit, verkleidet als Unannehmlichkeit. Du erkennst sie an der falschen Nase. Greif zu – aber nicht an die Nase.',
    'Die nächsten 48 Stunden bringen einen Geistesblitz unter der Dusche. Leg einen wasserfesten Stift bereit, sonst bleibt am Ende nur ein nasser Gedanke.',
    'In spätestens 48 Stunden fragt dich jemand: „Kennst du das?“ Du wirst es kennen. Das wird euch verbinden – möglicherweise für immer, mindestens für drei Minuten.',
  ],
  drama: [
    'Wenn der Mond zweimal über dein Dach gezogen ist, wird sich ein Paket verspäten – doch siehe! Es wird das Paket eines anderen sein, und du wirst lächeln wie eine Sphinx mit Gratis-Versand.',
    'Zwei Sonnenaufgänge noch, dann spricht eine Taube zu dir. Nicht mit Worten – mit Blicken. Verstehe sie. Und gib ihr nicht dein Brötchen, das ist eine Prüfung.',
  ],
  roast: [
    'Prognose: In 48 Stunden fasst du einen Vorsatz. In 49 Stunden deutest du ihn elegant um. Das Orakel nennt das Flexibilität und schämt sich ein bisschen mit.',
    'In den kommenden zwei Tagen winkst du jemandem zurück, der gar nicht dir gewinkt hat. Mach einfach weiter, als wäre es Absicht, und richte dabei die Frisur. Die Linien bestätigen: Das ist Souveränität.',
  ],
};

const ORACLE_STAMPS: Record<HumorMode, string[]> = {
  witzig: ['HANDVERLESEN', 'DAUMEN GEDRÜCKT', 'HANDFEST BEGLAUBIGT', 'KRÜMEL GEDEUTET'],
  drama: ['VOM MOND GESIEGELT', 'DREIFACH GEKNÖCHELT', 'KOSMISCH NOTARIELL', 'SATURN ENTHÄLT SICH'],
  roast: ['ERTAPPT', 'HANDZAHM? NIE.', 'DAUMEN RUNTER, HERZ HOCH', 'SCHONUNGSLOS EINGECREMT'],
};

/**
 * Generates a complete, absurd & wordplay-rich German palm reading from CV PalmFeatures.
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
        ? 'Linke Hand: Deine Werkseinstellungen. Was du daraus gemacht hast, verrät die rechte – wir wollen nicht petzen.'
        : 'Linke Hand: Zeigt, was dir in die Wiege gelegt wurde – inklusive des Talents, das du noch nicht gefunden hast, weil es unter dem Bett liegt.'
      : options.humorMode === 'roast'
        ? 'Rechte Hand: Zeigt, was du aus deinen Anlagen gemacht hast. Die Anlagen hätten da ein paar Rückfragen.'
        : 'Rechte Hand: Dein Lebenslauf in Handschrift – ohne Lücken, nur mit Kurven, Kaffeeflecken und einer Unterschrift, die keiner lesen kann.';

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
