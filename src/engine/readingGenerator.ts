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
    tagline: 'Sanfte Weissagung im Silberlicht',
  },
  {
    id: 'drama',
    label: 'Hohepriesterin',
    emoji: '🔮',
    tagline: 'Feierliche Prophezeiung aus alter Zeit',
  },
  {
    id: 'roast',
    label: 'Schattenspiegel',
    emoji: '🕯️',
    tagline: 'Dunkle Wahrheiten hinter dem Glas',
  },
];

export const SCAN_MESSAGES: string[] = [
  'Die Alte zündet die Kerzen an…',
  'Halt still, Kind. Ganz still…',
  'Aurelia Noctis beugt sich über deine Hand…',
  'Mmh … ja … ich sehe etwas…',
  'Die Linien beginnen zu sprechen…',
  'Der Schleier wird dünner…',
  'Ah. Das habe ich lange nicht gesehen…',
  'Die Karten bestätigen, was die Hand sagt…',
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
    { title: 'Die Wandelnde zwischen Licht und Schatten', badge: 'Zeichen des Zwielichts' },
    { title: 'Hüterin des stillen Feuers', badge: 'Siegel der Glut' },
    { title: 'Kind des abnehmenden Mondes', badge: 'Silberne Sichel' },
    { title: 'Die Seele mit dem offenen Tor', badge: 'Zeichen der Schwelle' },
    { title: 'Trägerin der leisen Gabe', badge: 'Verborgener Stern' },
    { title: 'Die Suchende am Kreuzweg', badge: 'Zeichen der Wegscheide' },
  ],
  drama: [
    { title: 'Erwählt vom Siebten Stern', badge: 'Hohes Omen' },
    { title: 'Erbin der alten Prophezeiung', badge: 'Siegel der Ahnen' },
    { title: 'Die Hand, die das Schicksal webt', badge: 'Goldener Faden' },
    { title: 'Bewahrerin der vergessenen Namen', badge: 'Runen-Siegel' },
    { title: 'Gezeichnet von den Gezeiten', badge: 'Mal des Meeres' },
  ],
  roast: [
    { title: 'Die Seele mit dem doppelten Schatten', badge: 'Zeichen des Spiegels' },
    { title: 'Wächterin der verschlossenen Kammer', badge: 'Eisernes Siegel' },
    { title: 'Die Flamme, die nach innen brennt', badge: 'Mal der Asche' },
    { title: 'Gefangen zwischen zwei Monden', badge: 'Zeichen der Zerrissenheit' },
    { title: 'Die Unbeugsame im Sturm', badge: 'Dornenkrone' },
  ],
};

const ELEMENT_COPY: Record<
  PalmElement,
  Record<HumorMode, { title: string; desc: string }>
> = {
  feuer: {
    witzig: {
      title: 'Feuer-Hand · Die Glut im Verborgenen',
      desc: 'In deiner Hand wohnt das Feuer. Es lodert nicht laut, doch es erlischt nie. Wo du hingehst, wird es wärmer – und wer dir nahekommt, trägt einen Funken davon mit sich fort.',
    },
    drama: {
      title: 'ELEMENT FEUER · Das Zeichen des Salamanders',
      desc: 'Die Alten lehrten, dass Hände wie die deine aus der ersten Flamme geformt wurden. Dein Wille schmiedet, wo andere zögern. Doch hüte dich: Was Feuer erschafft, kann Feuer auch verzehren.',
    },
    roast: {
      title: 'Feuer-Hand · Brand ohne Rauch',
      desc: 'Hinter deiner Ruhe brennt etwas, das du selten zeigst. Du hast gelernt, die Flamme zu bändigen – doch manche Nacht fragt sie dich, wie lange noch.',
    },
  },
  wasser: {
    witzig: {
      title: 'Wasser-Hand · Die Stimme der Tiefe',
      desc: 'Feine Linien wie Wellen auf einem nächtlichen See. Du fühlst, was ungesagt bleibt, und siehst, was andere übersehen. Deine Träume tragen Botschaften – schreibe sie auf, bevor das Morgenlicht sie fortnimmt.',
    },
    drama: {
      title: 'ELEMENT WASSER · Das Zeichen der Undine',
      desc: 'Der Mond regiert die Gezeiten – und er regiert auch dich. Deine Intuition reicht tiefer als jedes Wissen. Was du in der Stille spürst, ist wahrer als jedes Wort, das zu dir gesprochen wird.',
    },
    roast: {
      title: 'Wasser-Hand · Stille über dunklem Grund',
      desc: 'Deine Oberfläche ist glatt, doch darunter ziehen Strömungen, die niemand kennt. Du bewahrst Erinnerungen wie Steine am Grund eines Brunnens – keiner davon ist vergessen.',
    },
  },
  luft: {
    witzig: {
      title: 'Luft-Hand · Der Atem der Gedanken',
      desc: 'Lange Finger, ein bewegter Geist. Deine Gedanken ziehen wie Vögel über weite Himmel. Du bist dort zu Hause, wo Fragen gestellt werden, auf die es noch keine Antwort gibt.',
    },
    drama: {
      title: 'ELEMENT LUFT · Das Zeichen der Sylphe',
      desc: 'Der Wind trägt dir Worte zu, die anderen verborgen bleiben. Dein Verstand ist eine Feder und eine Klinge zugleich. Wohin der Wind dich weht, dort wartet eine Wahrheit auf dich.',
    },
    roast: {
      title: 'Luft-Hand · Der rastlose Wind',
      desc: 'Dein Geist kommt selten zur Ruhe. Du suchst das Nächste, bevor das Jetzt vollendet ist. Lerne, still zu stehen – denn manches zeigt sich nur dem, der wartet.',
    },
  },
  erde: {
    witzig: {
      title: 'Erde-Hand · Die Kraft der Wurzeln',
      desc: 'Kräftige Linien, ruhige Form. Du bist verwurzelt wie eine alte Eiche, die viele Stürme gesehen hat. Andere suchen Halt bei dir, oft ohne es zu wissen.',
    },
    drama: {
      title: 'ELEMENT ERDE · Das Zeichen des Gnomen',
      desc: 'Die Erde hat dir Geduld geschenkt und die Gabe, Dinge wachsen zu lassen. Was du pflanzt, trägt Frucht – nicht heute, nicht morgen, aber zur rechten Zeit und reicher als erwartet.',
    },
    roast: {
      title: 'Erde-Hand · Der Stein, der nicht weicht',
      desc: 'Deine Stärke ist deine Beständigkeit – und deine Fessel. Du hältst fest, auch wo Loslassen dich befreien würde. Der Fels fragt nicht, ob er bewegt werden möchte.',
    },
  },
};

const OPENING_QUIPS: Record<HumorMode, string[]> = {
  witzig: [
    'Komm näher, mein Kind, setz dich zu mir ans Licht. Ja … so. Halt still. Die alte Aurelia hat schon viele Hände gesehen, aber deine – deine erzählt von einem Weg, der noch lange nicht zu Ende gegangen ist.',
    'Gib mir deine Hand, Kind. Nicht so zaghaft. Ah … ich spüre es schon. Da ist eine Tür in deinem Leben, die bald aufgeht. Du ahnst es selbst, nicht wahr?',
    'Ich habe es gewusst, als du zur Tür hereinkamst. Deine Hand flüstert, mein Kind – und wer flüstert, hat etwas Wichtiges zu sagen. Hör gut zu, was die Alte dir liest.',
    'Mmh. Lass mich sehen … Die Linien sind wie Wege auf einer alten Karte. Manche verblasst, manche leuchten. Und einer, Kind, einer führt genau zu dem, was du suchst.',
  ],
  drama: [
    'Tritt ein, Fremde Seele, und schließe die Tür. Siehst du, wie die Kerze flackert? Es geht kein Wind. Du hast etwas mitgebracht, das älter ist als du selbst.',
    'Sechzig Jahre lese ich nun in den Händen der Menschen, wie meine Mutter vor mir und ihre Mutter vor ihr. Selten, sehr selten sah ich ein Muster wie dieses. Die Sterne haben dich nicht vergessen.',
    'Leg die Hand auf das Tuch, Handfläche nach oben. So. Und nun schweig, Kind, denn jetzt spricht nicht mehr die Alte – jetzt sprechen die Linien.',
  ],
  roast: [
    'Du willst die Wahrheit hören? Die ganze? Dann sieh mir in die Augen, Kind, nicht auf den Boden. Die Alte sagt dir nicht, was du hören willst. Sie sagt dir, was ist.',
    'Ich sehe eine Hand, die viel getragen hat. Zu viel. Manches davon war nie das Deine, mein Kind. Es wird Zeit, es niederzulegen.',
    'Schatten fallen nur dort, wo Licht ist, Kind. Deine Hand zeigt mir beides. Und die alte Aurelia verschweigt keines von beiden – dafür bin ich zu alt.',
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
      witzig: 'Die Linie der Liebe und der Sehnsucht',
      drama: 'Der Purpurbogen der Venus',
      roast: 'Was das Herz verschweigt',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highCurve ? 'Ein Herz, das weit geöffnet ist' : 'Ein Herz, das sorgsam wählt',
          summary:
            'Sieh her, Kind: Deine Herzlinie schwingt sich empor zum Jupiterberg. Du liebst tief und treu, und wen du einmal in dein Herz geschlossen hast, den gibst du nicht mehr frei.',
        },
        {
          headline: highDepth ? 'Tiefe Wasser der Zuneigung' : 'Die leise Flamme',
          summary:
            'Ich sehe es an der Tiefe der Linie: Deine Gefühle zeigen sich nicht laut, doch sie brennen beständig. Eine Begegnung aus der Vergangenheit hat Spuren hinterlassen – sie ist noch nicht abgeschlossen.',
        },
        {
          headline: highLength ? 'Ein langer Bogen der Treue' : 'Das kurze, helle Licht',
          summary:
            'Die Linie verrät eine Seele, die nach echter Verbindung sucht. Ich sehe, bald wird dir jemand begegnen, dessen Blick dir seltsam vertraut erscheint.',
        },
      ],
      drama: [
        {
          headline: 'DAS ZEICHEN DER GEBUNDENEN SEELEN',
          summary:
            'Wie ein Halbmond spannt sich deine Herzlinie über die Hand. Die Alten nannten dies das Zeichen der gebundenen Seelen: Irgendwo existiert ein Mensch, dessen Schicksal mit deinem verflochten ist.',
        },
        {
          headline: 'DER SCHWUR DER VENUS',
          summary:
            'Venus selbst hat diese Linie gezogen. Du wirst einmal lieben, wie es nur wenigen gegeben ist – mit ganzer Seele und ohne Furcht vor dem Preis.',
        },
      ],
      roast: [
        {
          headline: highCurve ? 'Ein Herz hinter verschlossenen Toren' : 'Die Wunde, die noch nicht verheilt ist',
          summary:
            'Du hast gelernt, dein Herz zu schützen, Kind. Doch die Mauer, die dich bewahrt, hält auch fern, wonach du dich sehnst. Der Spiegel fragt: Wer hat den Schlüssel?',
        },
        {
          headline: 'Die Sehnsucht, die keinen Namen trägt',
          summary:
            'Eine Unterbrechung in der Linie zeigt einen Abschied, der noch in dir nachhallt. Er hat dich nicht geschwächt – aber er hat dich verändert.',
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
      metricLabel: 'Kraft des Herzens',
      score: clampNumber(Math.round((line.depthScore + line.curvatureScore) / 2), 34, 98),
      points: line.points,
    };
  }

  if (line.id === 'head') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Die Linie des Geistes und der Weisheit',
      drama: 'Der Silberfaden des Merkur',
      roast: 'Die Gedanken, die nicht schlafen',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highCurve ? 'Ein Geist, der zum Mond hin strebt' : 'Der klare, gerade Pfad',
          summary:
            'Deine Kopflinie neigt sich dem Mondberg zu – ein Zeichen für Vorstellungskraft und innere Bilder. Deine besten Einsichten kommen in der Stunde zwischen Wachen und Träumen.',
        },
        {
          headline: highLength ? 'Ein Verstand von weiter Reichweite' : 'Die gebündelte Klarheit',
          summary:
            'Du siehst Zusammenhänge, wo andere nur Zufall erkennen. Vertrau diesem Blick, Kind – eine Frage, die dich lange beschäftigt, steht kurz vor ihrer Antwort.',
        },
        {
          headline: 'Die Weisheit der stillen Stunden',
          summary:
            'Dein Geist arbeitet leise und gründlich. Was du in der Einsamkeit erkennst, wird anderen eines Tages den Weg weisen.',
        },
      ],
      drama: [
        {
          headline: 'DAS AUGE, DAS HINTER DEN SCHLEIER BLICKT',
          summary:
            'Merkur hat dir die Gabe der Erkenntnis verliehen. Du durchschaust, was verborgen werden soll. Nutze diese Gabe weise, denn nicht jede Wahrheit will zur gleichen Stunde gehört werden.',
        },
        {
          headline: 'DIE LINIE DER ALTEN GELEHRTEN',
          summary:
            'Diese Form der Kopflinie fand sich in den Händen von Sehern und Sternkundigen. Ein Wissen ruht in dir, das du noch nicht vollständig erschlossen hast.',
        },
      ],
      roast: [
        {
          headline: 'Der Geist, der keine Ruhe findet',
          summary:
            'Ich sehe, deine Gedanken kreisen in der Nacht wie Motten um eine Flamme. Du suchst Gewissheit, wo es keine gibt. Der Spiegel rät: Lass die Frage ruhen, und die Antwort wird kommen.',
        },
        {
          headline: 'Die Verzweigung am Ende der Linie',
          summary:
            'Am Ende deiner Kopflinie teilt sich der Weg. Zwei Stimmen sprechen in dir, und beide glauben, recht zu haben. Nur eine von ihnen spricht aus Furcht.',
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
      metricLabel: 'Klarheit des Geistes',
      score: clampNumber(Math.round((line.lengthScore + line.depthScore) / 2), 36, 99),
      points: line.points,
    };
  }

  if (line.id === 'life') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Die Linie der Lebenskraft',
      drama: 'Der heilige Bogen um den Venusberg',
      roast: 'Die Spuren des Weges',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highDepth ? 'Tiefe Wurzeln, starker Strom' : 'Ein stilles, beständiges Fließen',
          summary:
            'Deine Lebenslinie umschließt den Venusberg in weitem Bogen. Sie spricht von Lebenskraft und von der Fähigkeit, nach jedem Winter neu zu erblühen.',
        },
        {
          headline: highCurve ? 'Der weite Bogen der Wanderschaft' : 'Der Weg nahe der Heimat',
          summary:
            'Ich sehe eine Reise in deinen Linien – nicht unbedingt in die Ferne, aber gewiss in ein neues Kapitel. Was du zurücklässt, wird dich nicht verfolgen.',
        },
        {
          headline: 'Die Linie mit dem verborgenen Zeichen',
          summary:
            'Da – siehst du die feine Kreuzung in der Mitte deiner Lebenslinie? Sie kündet von einer Wende, die du selbst herbeiführen wirst – zur rechten Zeit.',
        },
      ],
      drama: [
        {
          headline: 'DER UNGEBROCHENE KREIS',
          summary:
            'Tief gräbt sich deine Lebenslinie in die Hand. Die Weisen nennen dies den ungebrochenen Kreis: Was dir genommen wird, kehrt in anderer Gestalt zu dir zurück.',
        },
        {
          headline: 'DAS ZEICHEN DER WIEDERGEBURT',
          summary:
            'Eine zweite, feine Linie begleitet die erste wie ein Schatten. Eine schützende Kraft wacht über dich – vielleicht ein Mensch, vielleicht etwas Älteres.',
        },
      ],
      roast: [
        {
          headline: 'Ein Weg, der dich geprüft hat',
          summary:
            'Deine Lebenslinie trägt Narben, mein Kind – kleine Unterbrechungen, an denen das Schicksal dich auf die Probe stellte. Du hast jede bestanden, auch wenn du es nicht so empfunden hast.',
        },
        {
          headline: 'Die Kraft, die du dir nicht zugestehst',
          summary:
            'Du gibst mehr, als du empfängst, und hältst es für selbstverständlich. Der Spiegel zeigt: Deine Quelle ist tief, doch auch sie will gehütet werden.',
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
      metricLabel: 'Lebenskraft',
      score: clampNumber(Math.round(line.lengthScore * 0.55 + line.depthScore * 0.45), 38, 98),
      points: line.points,
    };
  }

  if (line.id === 'fate') {
    const subtitles: Record<HumorMode, string> = {
      witzig: 'Die Linie der Bestimmung',
      drama: 'Der goldene Faden des Saturn',
      roast: 'Was dir vorherbestimmt ist',
    };
    const texts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
      witzig: [
        {
          headline: highDepth ? 'Ein klar gezeichneter Pfad' : 'Ein Weg, der sich erst im Gehen zeigt',
          summary:
            'Deine Schicksalslinie steigt zum Saturnberg empor. Du bist nicht ziellos, Kind, auch wenn es dir manchmal so scheint. Der Weg zeigt sich Schritt für Schritt.',
        },
        {
          headline: highLength ? 'Eine Bestimmung von großer Tragweite' : 'Die späte Blüte',
          summary:
            'Die Linie beginnt zart und gewinnt nach oben an Kraft. Was dir bestimmt ist, entfaltet sich nicht früh, sondern umso gewisser. Deine Zeit kommt noch.',
        },
        {
          headline: 'Ein Zeichen der Fügung',
          summary:
            'Merk dir, was die Alte sagt: Eine Begegnung, die zufällig erscheinen wird, ist es nicht. Achte in den kommenden Tagen auf Namen, die sich wiederholen, und auf Wege, die sich kreuzen.',
        },
      ],
      drama: [
        {
          headline: 'DER FADEN DER NORNEN',
          summary:
            'Golden zieht sich die Linie der Bestimmung durch deine Hand. Die Schicksalsweberinnen haben deinen Faden mit besonderer Sorgfalt gesponnen – er reißt nicht, wo andere reißen.',
        },
        {
          headline: 'DAS SIEGEL DES SATURN',
          summary:
            'Saturn, der Hüter der Zeit, hat seine Hand auf deinen Weg gelegt. Prüfungen werden kommen, doch hinter jeder liegt ein Tor, das nur du durchschreiten kannst.',
        },
      ],
      roast: [
        {
          headline: 'Ein Schicksal, gegen das du dich wehrst',
          summary:
            'Deine Schicksalslinie zeigt einen Bruch – eine Stelle, an der du einen anderen Weg gewählt hast als den vorgezeichneten. Der alte Pfad wartet noch auf dich.',
        },
        {
          headline: 'Die Last fremder Erwartungen',
          summary:
            'Ein Teil deines Weges wurde von anderen gezeichnet. Der Spiegel zeigt dir, wo deine eigene Linie beginnt. Sie ist schwächer – aber sie gehört dir.',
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
      metricLabel: 'Kraft der Bestimmung',
      score: clampNumber(Math.round(line.depthScore * 0.5 + line.lengthScore * 0.5), 35, 97),
      points: line.points,
    };
  }

  // 5th line: Mondberg-Falte (the hidden sign of intuition)
  const bonusSubtitles: Record<HumorMode, string> = {
    witzig: 'Das verborgene Zeichen am Mondberg',
    drama: 'Das Siegel der Seherin',
    roast: 'Das Mal, das nur der Spiegel zeigt',
  };
  const bonusTexts: Record<HumorMode, Array<{ headline: string; summary: string }>> = {
    witzig: [
      {
        headline: 'Die Linie der Träume',
        summary:
          'Diese feine Falte am Mondberg findet sich bei Menschen, deren Träume mehr bedeuten als Bilder der Nacht. Achte auf den Traum, der wiederkehrt.',
      },
      {
        headline: 'Das Zeichen der Ahnung',
        summary:
          'Du spürst Dinge, bevor sie geschehen. Ein Gefühl, das du kürzlich beiseitegeschoben hast, war eine Warnung – oder eine Einladung.',
      },
      {
        headline: 'Die Brücke zur anderen Seite',
        summary:
          'Diese Linie verbindet das Sichtbare mit dem Unsichtbaren. Jemand, der nicht mehr unter uns ist, denkt noch an dich. Ich spüre es.',
      },
    ],
    drama: [
      {
        headline: 'DAS MAL DER SEHERIN',
        summary:
          'Nur wenige Hände tragen dieses Zeichen. Zu meiner Großmutter Zeiten hätte man dich in die Lehre geschickt. Die Gabe schläft in dir – doch sie schläft nicht tief.',
      },
      {
        headline: 'DIE RUNE DES MONDES',
        summary:
          'Der Mond hat dich bei deiner Geburt gezeichnet. In Vollmondnächten sind deine Sinne schärfer, deine Träume klarer, deine Worte wirkmächtiger.',
      },
    ],
    roast: [
      {
        headline: 'Das Wissen, das du verdrängst',
        summary:
          'Diese Falte zeigt eine Intuition, der du nicht traust. Du hast es gewusst, Kind – schon damals. Du wolltest es nur nicht glauben.',
      },
      {
        headline: 'Die Stimme in der Stille',
        summary:
          'Eine innere Stimme spricht zu dir, wenn alles still ist. Du übertönst sie mit Lärm und Pflichten. Der Spiegel sagt: Sie wird lauter werden.',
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
    metricLabel: 'Zweites Gesicht',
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
    label: 'Intuition',
    emoji: '👁️',
    highComment: 'Du siehst, was hinter den Dingen liegt.',
    lowComment: 'Deine innere Stimme flüstert noch – lerne, ihr zu lauschen.',
  },
  {
    label: 'Willenskraft',
    emoji: '🗝️',
    highComment: 'Was du dir vornimmst, beugt sich deinem Willen.',
    lowComment: 'Deine Stärke liegt im Nachgeben, nicht im Brechen.',
  },
  {
    label: 'Verbindung zum Mond',
    emoji: '🌘',
    highComment: 'Die Mondphasen wirken stark auf deine Stimmung und Träume.',
    lowComment: 'Du stehst eher unter dem Einfluss der Sonne.',
  },
  {
    label: 'Schutz der Ahnen',
    emoji: '🕯️',
    highComment: 'Eine alte Kraft wacht über deinen Weg.',
    lowComment: 'Du gehst deinen Weg aus eigener Kraft.',
  },
  {
    label: 'Gabe der Heilung',
    emoji: '🌿',
    highComment: 'In deiner Nähe finden andere Ruhe und Trost.',
    lowComment: 'Deine Heilkraft wendet sich zuerst nach innen.',
  },
  {
    label: 'Verborgene Leidenschaft',
    emoji: '🔥',
    highComment: 'Unter der Oberfläche brennt ein Feuer, das nur wenige kennen.',
    lowComment: 'Deine Leidenschaft ist ein ruhiges, beständiges Glimmen.',
  },
  {
    label: 'Empfänglichkeit für Zeichen',
    emoji: '✶',
    highComment: 'Das Universum spricht oft zu dir – du hörst es.',
    lowComment: 'Die Zeichen sind da. Du musst nur genauer hinsehen.',
  },
  {
    label: 'Seelentiefe',
    emoji: '🌊',
    highComment: 'Deine Seele ist alt und hat schon viele Leben gesehen.',
    lowComment: 'Deine Seele ist jung und neugierig auf die Welt.',
  },
];

const OMEN_OBJECTS = [
  'Eine schwarze Feder auf deinem Weg',
  'Ein Schlüssel ohne Schloss',
  'Eine Kerze, die von selbst erlischt',
  'Ein Spiegel, der beschlägt',
  'Ein Rabe, der dreimal ruft',
  'Eine weiße Motte am Fenster',
  'Ein Traum von Wasser',
  'Eine Uhr, die stehen bleibt',
  'Eine Münze mit dem Kopf nach unten',
];

const DAILY_WARNINGS: Record<HumorMode, string[]> = {
  witzig: [
    'Gib nichts aus der Hand, was dir lieb ist, bevor der Mond wieder zunimmt. Hörst du, Kind?',
    'Trau dem ersten Gefühl, nicht dem zweiten Gedanken. Das hat schon meine Großmutter gesagt.',
    'Sprich kein Versprechen leichtfertig aus in diesen Tagen. Worte haben ein langes Gedächtnis.',
    'Wenn dich ein Name zweimal erreicht, mein Kind – folge ihm.',
  ],
  drama: [
    'Hüte dich vor dem, der dir zu schnell vertraut. Ich sage es nur einmal.',
    'Öffne keine Tür, die dir verschlossen übergeben wird.',
    'Bei Neumond triff keine Entscheidung, die nicht rückgängig zu machen ist.',
  ],
  roast: [
    'Was du vor dir selbst versteckst, Kind, wird ein anderer finden.',
    'Kehr nicht zu dem zurück, was dich einmal verlassen hat. Die Alte weiß, wovon sie spricht.',
    'Nicht jeder, der dir das Licht hält, will, dass du siehst.',
  ],
};

const FORECASTS_48H: Record<HumorMode, string[]> = {
  witzig: [
    'Ich sehe einen Traum, Kind, in einer der nächsten zwei Nächte. Er zeigt dir, was du am Tag übersehen hast. Halt ihn fest, wenn du erwachst – bevor das Bild verblasst.',
    'Da ist eine Nachricht unterwegs zu dir. Ich sehe sie deutlich. Sie kommt von einer Seite, mit der du nicht rechnest, und bringt Klarheit in eine alte Frage.',
    'Etwas kehrt zurück, mein Kind. Oder jemand. Aus der Vergangenheit. Diesmal aber mit anderer Bedeutung – lass dich nicht täuschen vom vertrauten Gesicht.',
    'Bevor der Mond zweimal aufgegangen ist, wirst du dich entscheiden müssen. Du kennst die Antwort längst, Kind. Hab nur den Mut, sie auszusprechen.',
  ],
  drama: [
    'Hör mir gut zu: Ehe zwei Sonnen untergegangen sind, öffnet sich ein Tor, das lange verschlossen war. Geh nicht allein hindurch. Das ist alles, was ich sagen darf.',
    'Die Sterne stehen günstig, Kind. In den nächsten Tagen spricht jemand ein Wort zu dir, das mehr bedeutet, als er selber ahnt. Bewahre es gut.',
  ],
  roast: [
    'Die Karten lügen nicht, und ich auch nicht: Eine Prüfung kommt in den nächsten Tagen. Sie erinnert dich an etwas, das du hinter dir glaubtest. Diesmal, Kind, antwortest du anders.',
    'Zwei Nächte noch, dann fällt ein Schleier. Was du dann siehst, wird dich nicht überraschen. Es wird nur bestätigen, was du immer schon gewusst hast.',
  ],
};

const ORACLE_STAMPS: Record<HumorMode, string[]> = {
  witzig: ['IM MONDLICHT GELESEN', 'SILBERSIEGEL', 'DIE LINIEN HABEN GESPROCHEN', 'ZEICHEN DER NACHT'],
  drama: ['HOHES OMEN', 'SIEGEL DER PRIESTERIN', 'VON DEN STERNEN BESTÄTIGT', 'DAS WORT IST GESPROCHEN'],
  roast: ['AUS DEM SCHATTEN', 'DER SPIEGEL LÜGT NICHT', 'ENTHÜLLT', 'ZEICHEN DER WAHRHEIT'],
};

/**
 * Generates a complete, mysterious, fortune-teller style German palm reading from CV PalmFeatures.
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
        ? 'Die linke Hand, Kind, zeigt, was dir in die Wiege gelegt wurde. Die rechte verrät, was du daraus gemacht hast – und die Alte sieht beides.'
        : 'Die linke Hand, Kind – die Hand des Herzens. Sie zeigt, was dir in die Wiege gelegt wurde, und die Wünsche, die du keinem verrätst.'
      : options.humorMode === 'roast'
        ? 'Die rechte Hand, Kind, zeigt den Weg, den du gewählt hast. Nicht immer ist es der, der dir bestimmt war.'
        : 'Die rechte Hand, Kind – die Hand der Tat. Sie zeigt, welchen Weg du gegangen bist und welche Spuren er in dir hinterlassen hat.';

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
