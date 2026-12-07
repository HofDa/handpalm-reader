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
    tagline: 'Klarsichtige Enthüllungen',
  },
  {
    id: 'drama',
    label: 'Hohepriesterin',
    emoji: '🔮',
    tagline: 'Mächtige Prophezeiungen',
  },
  {
    id: 'roast',
    label: 'Schattenspiegel',
    emoji: '🔥',
    tagline: 'Schonungslose Wahrheiten',
  },
];

export const SCAN_MESSAGES: string[] = [
  'Kalibriere Esoterik-Fluxkompensator…',
  'Vermesse Herzlinie auf versteckte Situationships…',
  'Prüfe Daumenballen auf chronischen Kaffee-Durst…',
  'Zähle ungeschlossene Browser-Tabs in deiner Aura…',
  'Frage die Sterne (sie drücken gerade weg)…',
  'Übersetze verdächtige Falten ins Hochdeutsche…',
  'Berechne realistische Lotto-Chancen (autsch)…',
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

const ARCHETYPES: Record<HumorMode, Array<{ title: string; badge: string }>> = {
  witzig: [
    { title: 'Die legendäre „Mach ich morgen“-Hand', badge: 'Prokrastinations-Adel' },
    { title: 'Koffeinbetriebene Impuls-Pfote', badge: 'Espresso-Antrieb' },
    { title: 'Meisterhand der 47 offenen Tabs', badge: 'Multitasking-Mythos' },
    { title: 'Zertifizierte Snack-Sucher-Hand', badge: 'Kühlschrank-Flüsterer' },
    { title: 'Die heimliche CEO-des-Sofas-Hand', badge: 'Gemütlichkeits-Profi' },
    { title: 'Hochbegabte „Nur kurz gucken“-Hand', badge: 'Doomscroll-Elite' },
    { title: 'Die goldene „Halt mal mein Getränk“-Hand', badge: 'Spontan-Legende' },
  ],
  drama: [
    { title: 'DIE ERWÄHLTE PRANKE DES KOSMOS', badge: 'Sternenstaub-Level 9000' },
    { title: 'Hand des ewigen Mondlicht-Dramas', badge: 'Prophetische Falten' },
    { title: 'Die mythische Klaue der verlorenen Tupperdeckel', badge: 'Orakel-Alarm' },
    { title: 'Schicksalshand des dritten Kaffees', badge: 'Kosmisch Übermüdet' },
    { title: 'Das sagenumwobene WLAN-Orakel', badge: 'Astral-Empfang: 2 Balken' },
  ],
  roast: [
    { title: 'Die „Wollte eigentlich früh ins Bett“-Hand', badge: 'Schlafrhythmus: 404' },
    { title: 'Zertifizierte Online-Warenkorb-Abbruch-Hand', badge: 'Kauft um 02:14 Uhr' },
    { title: 'Die „Ich brauch keinen Einkaufszettel“-Hand', badge: 'Vergisst immer Milch' },
    { title: 'Hand der optimistischen Wecker-Snoozer', badge: '5-Minuten-Lügner' },
    { title: 'Die unbelehrbare „Wird schon passen“-Hand', badge: 'Augenmaß-Desaster' },
  ],
};

const ELEMENT_COPY: Record<
  PalmElement,
  Record<HumorMode, { title: string; desc: string }>
> = {
  feuer: {
    witzig: {
      title: '🔥 Feuer-Hand (Typ: Erst handeln, dann googeln)',
      desc: 'Längliche Handform mit Energie-Überschuss: Du startest Projekte mit 200 % Begeisterung – und deine halbfertigen Hobbys grüßen freundlich aus dem Schrank.',
    },
    drama: {
      title: '🔥 ELEMENT FEUER – Vulkan im Ruhezustand!',
      desc: 'DIE GEISTER SPÜREN HITZE! Deine Hand glüht vor Leidenschaft – oder du hast gerade eine zu heiße Ofenkartoffel angefasst. Das Universum legt sich da nicht fest.',
    },
    roast: {
      title: '🔥 Feuer-Hand (Geduld: ca. 3,4 Sekunden)',
      desc: 'Du drückst beim Aufzug mehrfach auf den Knopf, weil du tief im Inneren glaubst, dass er dann schneller fährt. Spoiler: Tut er nicht.',
    },
  },
  wasser: {
    witzig: {
      title: '🌊 Wasser-Hand (Typ: Gefühlvoll & leicht ablenkbar)',
      desc: 'Viele feine Linien verraten maximale Empathie und blühende Fantasie. Du merkst sofort, wenn jemand komisch guckt – und grübelst darüber noch drei Tage später unter der Dusche.',
    },
    drama: {
      title: '🌊 ELEMENT WASSER – Ozean der tausend Gefühle!',
      desc: 'OH WEHE, WELCH TIEFE! Deine Handfläche spiegelt die Mondgezeiten wider. Kein Wunder, dass dich selbst eine rührende Supermarkt-Werbung kurz emotional erschüttert.',
    },
    roast: {
      title: '🌊 Wasser-Hand (Overthinking-Weltmeister)',
      desc: 'Du liest in ein einfaches „Okay.“ sechs verschiedene versteckte Beleidigungen hinein und schreibst erst mal drei Sprachnachrichten zur Klärung.',
    },
  },
  luft: {
    witzig: {
      title: '💨 Luft-Hand (Typ: Kopf voller genialer Ideen)',
      desc: 'Kompakte Hand, quirliges Liniennetz: Dein Gehirn springt in 10 Sekunden von „Was esse ich?“ zu „Wie funktionieren eigentlich U-Boote?“ – und das macht dich herrlich unterhaltsam.',
    },
    drama: {
      title: '💨 ELEMENT LUFT – Wirbelwind des Intellekts!',
      desc: 'STÜRME DER WEISHEIT TOBEN IN DEINER HAND! Du denkst schneller als das Licht – nur leider vergisst du manchmal, warum du gerade in die Küche gelaufen bist.',
    },
    roast: {
      title: '💨 Luft-Hand (Fun-Fact-Maschine ohne Aus-Knopf)',
      desc: 'Du weißt zufällig das Geburtsjahr von drei historischen Pinguinen, aber dein eigenes Fahrrad-Schloss-Passwort musst du jedes Mal neu erraten.',
    },
  },
  erde: {
    witzig: {
      title: '🌿 Erde-Hand (Typ: Bodenständig mit geheimem Dickkopf)',
      desc: 'Solide Handform mit klaren Linien: Auf dich ist Verlass! Wenn alle in Panik geraten, bist du die Person, die ruhig fragt: „Haben wir schon was gegessen?“',
    },
    drama: {
      title: '🌿 ELEMENT ERDE – Fels in der kosmischen Brandung!',
      desc: 'UNERSCHÜTTERLICHE URKRAFT! Selbst wenn der Himmel einstürzt, bleibst du stabil stehen – es sei denn, jemand verstellt deinen Lieblingssitzplatz.',
    },
    roast: {
      title: '🌿 Erde-Hand (Sturheit auf Granit-Niveau)',
      desc: 'Du baust Möbel ohne Anleitung auf, merkst bei Schritt 14, dass drei Schrauben übrig sind, und erklärst sie souverän zu „Ersatzteilen“.',
    },
  },
};

const OPENING_QUIPS: Record<HumorMode, string[]> = {
  witzig: [
    'Unser hochwissenschaftlicher Hand-Scanner (okay, 90 % Mathematik und 10 % Bauchgefühl) hat gesprochen.',
    'Faszinierend! Entweder hast du eine unglaubliche Zukunft vor dir – oder du solltest mal wieder Handcreme benutzen.',
    'Die Linien sind eindeutig: Du bist genau die richtige Mischung aus Genie, Charme und leichtem Alltags-Chaos.',
    'Kurzer Realitätscheck aus deiner Handfläche: Das Universum mag dich, aber es findet dich auch ein bisschen witzig.',
  ],
  drama: [
    'HALTET DEN ATEM AN! Die Nebel lichten sich und offenbaren eine Handfläche von ungeahnter Brisanz!',
    'BEI ALLEN SIEBEN STERNBILDERN! Selten haben meine digitalen Augen ein derart schicksalhaftes Faltengebirge erblickt!',
    'SCHWEIGT, STERBLICHE! Die Linien vibrieren – irgendetwas Großes (oder zumindest ein sehr gutes Abendessen) naht!',
  ],
  roast: [
    'Ich habe deine Hand gescannt und meine KI wollte kurz eine Pause einlegen. Spaß – es wird nur ein kleines bisschen direkt.',
    'Achtung, schonungslose Falten-Analyse: Setz dich lieber hin, bevor deine Kopflinie noch mehr ausplaudert.',
    'Gute Nachricht: Deine Hand sieht absolut menschlich aus. Schlechte Nachricht: Sie petzt gnadenlos alles über dich.',
  ],
};

function buildLineReading(
  line: DetectedLine,
  mode: HumorMode,
  rng: () => number
): LineReading {
  const highDepth = line.depthScore >= 65;
  const highCurve = line.curvatureScore >= 55;
  const highLength = line.lengthScore >= 65;

  if (line.id === 'heart') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Liebe, Gefühle & Pizza-Teilen',
      drama: 'Der Tempel der flammenden Emotionen',
      roast: 'Dating-Historie & Red-Flag-Radar',
    };
    const texts: Record<HumorMode, { headline: string; summary: string }[]> = {
      witzig: [
        {
          headline: highCurve ? 'Großes Herz mit Turbo-Kurve' : 'Loyal wie ein Golden Retriever',
          summary: highDepth
            ? 'Deine Herzlinie ist tief wie der Marianengraben: Wenn du jemanden magst, teilst du sogar deine letzten Pommes. (Aber bitte nur nach vorheriger Rücksprache!)'
            : 'Du wirkst nach außen cool und abgeklärt, aber sobald ein süßer Hund vorbeiläuft, schmilzt deine komplette Fassade in 0,8 Sekunden.',
        },
        {
          headline: highLength ? 'Romantik-Profi im Geheimmodus' : 'Qualität statt Massenware',
          summary:
            'Du erkennst sofort, ob Menschen echt sind – und hast ein eingebautes Allergiesystem gegen falsche Komplimente und schlechte WhatsApp-Sprachnachrichten über 4 Minuten.',
        },
      ],
      drama: [
        {
          headline: 'EIN HERZ WIE EIN ROMAN MIT 800 SEITEN!',
          summary: highCurve
            ? 'STÜRMISCHE LEIDENSCHAFT! Dein Herz schlägt im Dreivierteltakt des Schicksals – mal für große Liebe, mal für perfekt knuspriges Knoblauchbrot.'
            : 'GEHEIMNISVOLLE TIEFE! Hinter deiner ruhigen Miene tobt ein Symphonieorchester aus Gefühlen, das nur Auserwählte hören dürfen.',
        },
      ],
      roast: [
        {
          headline: highCurve ? 'Romantiker mit leichtem Drama-Abo' : 'Emotionaler Tresor (PIN vergessen)',
          summary: highDepth
            ? 'Du sagst „Mir doch egal“ und planst im selben Moment ein gedankliches Drei-Gänge-Menü für jemanden, der dir einmal nett gelächelt hat.'
            : 'Deine Herzlinie macht eine elegante Kurve um unnötige Verpflichtungen herum – außer natürlich beim Online-Dating, wo du „nur mal kurz guckst“.',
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
      metricLabel: 'Romantik- & Charme-Index',
      score: Math.round((line.depthScore + line.curvatureScore) / 2),
      points: line.points,
    };
  }

  if (line.id === 'head') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Intellekt, Geistesblitze & 3-Uhr-Gedanken',
      drama: 'Das leuchtende Labyrinth des Geistes',
      roast: 'Rechenleistung & vergessene Passwörter',
    };
    const texts: Record<HumorMode, { headline: string; summary: string }[]> = {
      witzig: [
        {
          headline: highLength ? 'Premium-Gehirn im Dauerbetrieb' : 'Blitzschneller Querdenk-Prozessor',
          summary: highCurve
            ? 'Deine geschwungene Kopflinie beweist: Du kommst auf Lösungen, die kein Lehrbuch kennt. Nur beim Suchen deiner Sonnenbrille (sie sitzt auf deinem Kopf) hilft auch der höchste IQ nichts.'
            : 'Klar, logisch und direkt auf den Punkt – du durchschaust jedes Meeting nach 90 Sekunden und weißt genau, dass das Ganze auch eine Zwei-Zeilen-Mail hätte sein können.',
        },
        {
          headline: 'Kreativer Problemlöser mit Humor',
          summary:
            'Dein Verstand ist rasiermesserscharf – besonders nachts um 02:37 Uhr, wenn dir plötzlich die perfekte schlagfertige Antwort auf ein Gespräch von 2019 einfällt.',
        },
      ],
      drama: [
        {
          headline: 'DER GEIST EINES ANTIKEN PHILOSOPHEN!',
          summary:
            'WELCH STRAHLENDE WEISHEIT! Dein Verstand durchdringt Raum und Zeit – und vergisst trotzdem jedes zweite Mal, ob die Haustür wirklich abgeschlossen wurde.',
        },
      ],
      roast: [
        {
          headline: highCurve ? 'Fantasie: 10/10, Fokus: Eichhörnchen!' : 'Überanalysiert sogar die Speisekarte',
          summary:
            'Deine Kopflinie zeigt beeindruckende Denkleistung, die zu 60 % in geniale Ideen und zu 40 % in sinnlose Argumentationen mit imaginären Gegnern unter der Dusche fließt.',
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
      metricLabel: 'Geistesblitz-Quote',
      score: Math.round((line.lengthScore + line.depthScore) / 2),
      points: line.points,
    };
  }

  if (line.id === 'life') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Energie, Abenteuer & Schlafbedarf',
      drama: 'Der ewige Strom der Lebenskraft',
      roast: 'Akku-Stand & Rücken-Prognose',
    };
    const texts: Record<HumorMode, { headline: string; summary: string }[]> = {
      witzig: [
        {
          headline: highDepth ? 'Unkaputtbarer Energie-Bogen' : 'Selektive Höchstleistung',
          summary: highCurve
            ? 'Ein weiter Bogen um den Daumenballen bedeutet Abenteuerlust! Du liebst neue Erlebnisse – solange es am Ziel gutes Essen, stabiles WLAN und bequeme Schuhe gibt.'
            : 'Deine Lebenslinie sagt: Du teilst dir deine Energie extrem schlau ein. Warum rennen, wenn man auch stilvoll schlendern und dabei besser aussehen kann?',
        },
      ],
      drama: [
        {
          headline: 'UNSTERBLICHE VITALITÄT (NACH DEM ERSTEN KAFFEE)!',
          summary:
            'DIE URKRAFT FLIESST MÄCHTIG! Ein langes, glorreiches Leben voller legendärer Anekdoten liegt vor dir – vorausgesetzt, du trinkst heute endlich mal ein Glas Wasser.',
        },
      ],
      roast: [
        {
          headline: 'Starker Lebenswille, schwacher Morgensport-Wille',
          summary:
            'Deine Lebenslinie ist top in Schuss, meldet aber einen leichten Knick im Bereich „Ich gehe ab Montag wirklich dreimal die Woche joggen“.',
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
      metricLabel: 'Vitalitäts- & Überlebens-Score',
      score: Math.round((line.lengthScore * 0.55 + line.depthScore * 0.45)),
      points: line.points,
    };
  }

  if (line.id === 'fate') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Karriere, Glück & mysteriöser Reichtum',
      drama: 'Der goldene Faden der Bestimmung',
      roast: 'Kontostand & „Wird schon klappen“-Faktor',
    };
    const texts: Record<HumorMode, { headline: string; summary: string }[]> = {
      witzig: [
        {
          headline: highDepth ? 'Direktkurs Richtung VIP-Bereich' : 'Freigeist auf eigener Spur',
          summary: highLength
            ? 'Deine Schicksalslinie strebt steil nach oben: Beruflicher Erfolg ist absehbar – und bald findest du sogar einen 10-Euro-Schein in einer alten Jackentasche!'
            : 'Du lässt dir vom Schicksal nicht vorschreiben, wo es langgeht. Dein Lebenslauf liest sich eher wie ein spannender Roadtrip als wie eine Excel-Tabelle.',
        },
      ],
      drama: [
        {
          headline: 'GOLDENE ZEITEN ZIEHEN AM HORIZONT AUF!',
          summary:
            'SCHAUET DIESEN PFAD! Das Schicksal bereitet einen überraschenden Glücksmoment vor – vielleicht eine Beförderung, vielleicht aber auch einfach eine grüne Welle an allen Ampeln!',
        },
      ],
      roast: [
        {
          headline: 'Karriereplan: Improvisation auf Weltklasse-Niveau',
          summary:
            'Deine Schicksalslinie hat einen kleinen Schlenker – wahrscheinlich genau an der Stelle, an der du „aus Versehen“ drei Dinge bestellt hast, die du in einem Video gesehen hast.',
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
      metricLabel: 'Schicksals- & Glücks-Pegel',
      score: Math.round((line.depthScore * 0.5 + line.lengthScore * 0.5)),
      points: line.points,
    };
  }

  // Bonus line: Kaffee- & Chaos-Falte
  const bonusSubtitles: Record<HumorMode, string> = {
    witzig: 'Geheime Sonderlinie (wissenschaftlich völlig ungeprüft)',
    drama: 'DIE VERBOTENE PROPHEZEIUNGS-FALTE',
    roast: 'Die Petz-Linie für peinliche Angewohnheiten',
  };
  const bonusTexts: Record<HumorMode, { headline: string; summary: string }[]> = {
    witzig: [
      {
        headline: 'Ausgeprägte „Nur noch eine Folge“-Falte',
        summary:
          'Diese seltene Nebenlinie am Mondberg verrät: Du sagst um 22:30 Uhr „Nur noch 15 Minuten“ und wunderst dich um 01:12 Uhr, warum die Vögel schon proben.',
      },
      {
        headline: 'Seltene Gratis-Buffet-Witterung',
        summary:
          'Du findest auf jeder Feier instinktiv zuerst das beste Essen und den gemütlichsten Platz – eine evolutionäre Superkraft, die Neider sprachlos macht.',
      },
      {
        headline: 'Hochsensible Urlaubsreife-Linie',
        summary:
          'Unser Scanner schlägt alarmierend aus: Deine Hand schreit förmlich nach Sonne, Meer und mindestens vier Tagen ohne eine einzige „Kurze Rückfrage“-Nachricht.',
      },
    ],
    drama: [
      {
        headline: 'DAS GEHEIME SIEGEL DES SNACK-ORAKELS!',
        summary:
          'NUR EINE VON TAUSEND HÄNDEN TRÄGT DIESES ZEICHEN! Es verkündet eine schicksalhafte Begegnung mit einem unwiderstehlichen Dessert in sehr naher Zukunft!',
      },
    ],
    roast: [
      {
        headline: 'Tief eingegrabene „Handy-Akku bei 4 %“-Falte',
        summary:
          'Du lebst gern am Limit: Ladekabel erst suchen, wenn der Bildschirm schon flackert, und dann so tun, als wäre das ein spannender Extremsport.',
      },
      {
        headline: 'Deutliche „Antworte ich später“-Kerbe',
        summary:
          'Du liest Nachrichten in der Vorschau, antwortest gedanklich sofort – und merkst drei Wochen später, dass du gar nichts abgeschickt hast.',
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
    metricLabel: 'Chaos- & Legenden-Faktor',
    score: Math.round(clampNumber(line.depthScore + 12, 35, 99)),
    points: line.points,
  };
}

function clampNumber(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const LUCKY_SNACKS = [
  'Lauwarme Laugenbrezel mit Butter',
  'Pommes, die eigentlich jemand anderem gehören',
  'Ein Stück Käsekuchen „für die Seele“',
  'Knusprige Pizzakruste mit Knoblauchdip',
  'Schoko-Croissant (Krümel inklusive)',
  'Nachos mit verdächtig viel Käsesauce',
  'Eiskaffee, selbst bei 9 Grad draußen',
  'Gummibärchen (nur die roten)',
];

const DAILY_WARNINGS: Record<HumorMode, string[]> = {
  witzig: [
    'Heute besser keine wichtigen Entscheidungen hungrig im Supermarkt treffen.',
    'Vorsicht vor dem Satz „Das dauert nur fünf Minuten“ – es ist eine Falle.',
    'Lade dein Handy heute schon bei 25 % auf, um das Raum-Zeit-Kontinuum zu beruhigen.',
    'Wenn jemand sagt „Wir müssen reden“, will die Person vermutlich nur wissen, was ihr esst.',
  ],
  drama: [
    'HÜTE DICH VOR EINZELNEN SOCKEN! Die Waschmaschine fordert heute wieder ihren Tribut!',
    'TRAUE KEINEM AUFZUG, DER VERDÄCHTIG LANGSAM KOMMT! Die Treppe prüft deinen Charakter!',
    'MEIDE LEERE KAFFEEKANNEN! Eine düstere Aura umgibt jene, die den letzten Schluck trinken und nicht nachkochen!',
  ],
  roast: [
    'Geh heute nicht „nur mal kurz“ in einen Laden. Dein Kontostand beobachtet dich.',
    'Verzichte heute darauf, ein altes Foto von dir rauszusuchen – dein Selbstbewusstsein dankt.',
    'Schreib den Einkaufszettel WIRKLICH auf, statt zu behaupten „Ich merk mir die 4 Sachen“.',
  ],
};

const FORECASTS_48H: Record<HumorMode, string[]> = {
  witzig: [
    'In den nächsten 48 Stunden wartet ein unerwartet guter Moment auf dich – vermutlich zwischen einem genialen Einfall, einem lustigen Zufall und einer sehr verdienten Pause. Außerdem findest du etwas wieder, das du letzte Woche schon aufgegeben hast.',
    'Die kommenden zwei Tage stehen unter dem Zeichen „Klappt besser als gedacht“: Eine Sache, vor der du dich leicht gedrückt hast, erledigt sich überraschend geschmeidig. Danach hast du dir ein kleines Fest verdient.',
    'Achtung: In den nächsten 48 Stunden kreuzt ein hervorragender Grund zum Lachen deinen Weg. Halte die Augen offen nach grünen Ampeln, guten Nachrichten und verdächtig leckeren Snacks.',
  ],
  drama: [
    'IN DEN NÄCHSTEN 48 STUNDEN VERÄNDERT SICH DER WIND DES SCHICKSALS! Eine Nachricht wird dein Display erhellen, ein kleines Ärgernis löst sich in Sternenstaub auf, und am Ende triumphierst du mit einer Tasse deines Lieblingsgetränks in der Hand!',
    'DIE PLANETEN STEHEN IN SELTENER SNACK-KONJUNKTION! Zwei Tage voller magischer Mikro-Siege stehen bevor: Der richtige Schlüssel beim ersten Griff, der perfekte Parkplatz und ein unerwartetes Kompliment!',
  ],
  roast: [
    'Prognose für die nächsten 48 Stunden: Du wirst mindestens zweimal behaupten „Ab heute gehe ich früh schlafen“, einmal extrem stolz auf eine eigentlich normale Erwachsenen-Aufgabe sein – und trotzdem irgendwie verdammt gut durchkommen.',
    'Die nächsten zwei Tage bringen 1 genialen Moment, 2 leicht chaotische Umwege und 100 % Bestätigung, dass dein Improvisationstalent eigentlich einen eigenen Oscar verdient hätte.',
  ],
};

const ORACLE_STAMPS: Record<HumorMode, string[]> = {
  witzig: ['100 % WISSENSCHAFTLICH*', 'GEPRÜFTE LEGENDE', 'ORAKEL-APPROVED', 'GOLDENE PFOTE'],
  drama: ['KOSMISCH VERSIEGELT', 'SCHICKSALS-ALARM', 'ASTRAL GEPRÜFT', 'HOCHMYSTISCH'],
  roast: ['GNADENLOS ENTLARVT', 'SCHATTEN-SIEGEL', 'FALTEN LÜGEN NICHT', 'TÜV FÜR HÄNDE'],
};

/**
 * Generates a complete, funny, feature-reactive palm reading from CV PalmFeatures.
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
        ? 'Linke Hand: Zeigt dein angeborenes Potenzial (also das, womit die Natur richtig angegeben hat).'
        : 'Linke Hand gescannt: Zeigt deine angeborenen Talente, Träume und dein geheimes Superhelden-Potenzial.'
      : options.humorMode === 'roast'
        ? 'Rechte Hand: Zeigt, was du aus deinem Potenzial gemacht hast. Mutig, dass du sie herzeigst!'
        : 'Rechte Hand gescannt: Zeigt dein aktives Leben, deine Entscheidungen und deinen aktuellen Alltags-Vibe.';

  const lineReadings = features.lines.map((l) => buildLineReading(l, options.humorMode, rng));

  const heart = features.lines.find((l) => l.id === 'heart');
  const head = features.lines.find((l) => l.id === 'head');
  const life = features.lines.find((l) => l.id === 'life');
  const fate = features.lines.find((l) => l.id === 'fate');

  const coffeeNeed = clampNumber(
    Math.round(52 + (100 - (life?.depthScore ?? 60)) * 0.45 + rng() * 18),
    38,
    99
  );
  const flirtLuck = clampNumber(
    Math.round(((heart?.curvatureScore ?? 60) * 0.5 + (heart?.depthScore ?? 60) * 0.5) + (rng() * 14 - 5)),
    35,
    99
  );
  const trafficPatience = clampNumber(
    Math.round(20 + (features.element === 'erde' ? 38 : features.element === 'feuer' ? 6 : 22) + rng() * 22),
    8,
    89
  );
  const impulseBuy = clampNumber(
    Math.round(35 + (features.creaseDensity * 0.42) + rng() * 20),
    24,
    98
  );
  const geniusMoments = clampNumber(
    Math.round(((head?.lengthScore ?? 65) * 0.55 + (fate?.depthScore ?? 60) * 0.45)),
    42,
    99
  );

  const stats: FunStat[] = [
    {
      label: 'Kaffee-Bedarf',
      emoji: '☕',
      value: coffeeNeed,
      comment:
        coffeeNeed > 80
          ? 'Vor dem ersten Kaffee bitte nicht ansprechen.'
          : 'Läuft stabil, aber ein Espresso schadet nie.',
    },
    {
      label: 'Charme & Flirt-Glück',
      emoji: '💘',
      value: flirtLuck,
      comment:
        flirtLuck > 75
          ? 'Waffenscheinpflichtiges Lächeln erkannt.'
          : 'Unterschätzt – punktet brutal mit Humor.',
    },
    {
      label: 'Geniale Geistesblitze',
      emoji: '⚡',
      value: geniusMoments,
      comment:
        geniusMoments > 75
          ? 'Sollte dringend ein eigenes Buch schreiben.'
          : 'Kommen selten, aber dann richtig episch.',
    },
    {
      label: 'Geduld im Straßenverkehr',
      emoji: '🚦',
      value: trafficPatience,
      comment:
        trafficPatience < 35
          ? 'Kommentiert fremde Fahrkünste lautstark im Auto.'
          : 'Verdächtig entspannt – heimlicher Zen-Meister?',
    },
    {
      label: 'Impulskauf-Gefahr',
      emoji: '🛒',
      value: impulseBuy,
      comment:
        impulseBuy > 70
          ? 'Paketbote kennt deinen Vornamen auswendig.'
          : 'Widersteht Rabatten meistens tapfer.',
    },
  ];

  const luckyNumber = (Math.abs(features.fingerprint) % 88) + 11;
  const luckySnack = pick(LUCKY_SNACKS, rng);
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
