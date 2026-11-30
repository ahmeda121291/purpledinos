// The Fan Diagnosis vocabulary: who you can be, and which Raptor you'd be.
// Shared by the engine (prompting + validation), the cards and the pages.

export type Archetype = {
  id: string; name: string; emoji: string; color: string;
  tagline: string;   // one line on the hub gallery
  tells: string;     // what it looks like in someone's posts (for the model)
};

export const ARCHETYPES: Archetype[] = [
  { id: "kawhi_widow", name: "The Kawhi Widow", emoji: "🥀", color: "#B9A4F0",
    tagline: "Still checks the Clippers box score. Won't say why.",
    tells: "Nostalgia for 2019, Kawhi/Lowry/Nurse references, comparing everything to the title run, wistful about the past." },
  { id: "tank_commander", name: "Tank Commander", emoji: "🪖", color: "#8FA37A",
    tagline: "Cheers losses. Refreshes the lottery odds before the box score.",
    tells: "Draft prospects, lottery odds, pick protections, relief or joy after losses, 'lose for the pick' energy." },
  { id: "front_office_truther", name: "Front Office Truther", emoji: "♟️", color: "#D9B878",
    tagline: "The front office has a plan. They don't know what it is. They trust it.",
    tells: "Defends the front office, talks contracts, cap space, timelines, 'process', patient long-view takes." },
  { id: "box_score_goblin", name: "Box Score Goblin", emoji: "📊", color: "#7FB3D5",
    tagline: "Watches the game through on/off splits and true shooting.",
    tells: "Advanced stats, percentages, per-36, net rating, lineup data, charts, 'actually the numbers say'." },
  { id: "jurassic_lifer", name: "Jurassic Park Lifer", emoji: "🦖", color: "#9A72F5",
    tagline: "Here since the purple jerseys. Every win is personal.",
    tells: "Long-memory loyalty, old players, 'we' language, unconditional support, positive through losing seasons." },
  { id: "doom_poster", name: "The Doom Poster", emoji: "🌧️", color: "#8C8C99",
    tagline: "One loss is a rebuild. Three is the end of the franchise.",
    tells: "Catastrophising after losses, 'it's over', 'blow it up', fire the coach, pessimism that outlives wins." },
  { id: "hype_merchant", name: "The Hype Merchant", emoji: "🚀", color: "#F2A65A",
    tagline: "Down 20 in the third? \"We're so back.\"",
    tells: "All-caps celebration, emoji, every highlight is historic, MVP talk, optimism that survives losses." },
  { id: "ref_conspiracist", name: "The Ref Conspiracist", emoji: "🦓", color: "#E5484D",
    tagline: "Knows every official by name. Trusts none of them.",
    tells: "Complaints about refs, fouls, whistles, free-throw disparities, 'rigged', league office grievances." },
  { id: "trade_machine", name: "Trade Machine Addict", emoji: "🔁", color: "#5FC2A8",
    tagline: "Has fourteen hypothetical deals saved. Every player is salary filler.",
    tells: "Trade ideas, 'would you do this', rumours, deadline talk, picks-and-salary packages, roster reshuffling." },
  { id: "emotional_hostage", name: "Emotional Hostage", emoji: "🎢", color: "#E58FB1",
    tagline: "Loves them, hates them, same quarter.",
    tells: "Wild mood swings between posts, in-game live reactions that flip from despair to euphoria." },
  { id: "day_one_stan", name: "The Day-One Stan", emoji: "🫶", color: "#F3C969",
    tagline: "One Raptor is their whole personality. Defends him like family.",
    tells: "Overwhelmingly posts about a single player, defends him from criticism, celebrates his every stat line." },
  { id: "group_chat_general", name: "Group Chat General", emoji: "📣", color: "#A8B8FF",
    tagline: "Live-tweets every possession. Yes, including 905 games.",
    tells: "High volume during games, play-by-play reactions, quick takes, memes, deep-cut players, watches everything." },
  { id: "purple_romantic", name: "Purple Era Romantic", emoji: "💜", color: "#A57CF2",
    tagline: "Everything was better in purple. Has the Vince jersey to prove it.",
    tells: "Nostalgia for the late-90s/2000s: Vince, T-Mac, Damon, the dino jerseys, the SkyDome era, throwbacks, 'kids today don't know'." },
  { id: "scout_905", name: "The 905 Scout", emoji: "🔭", color: "#6FC3E8",
    tagline: "Knew the two-way guy's name before his mom did.",
    tells: "Raptors 905, two-way contracts, deep-bench and rookie development, G League call-ups, 'give the young guys minutes'." },
  { id: "superstition_dept", name: "Superstition Department", emoji: "🧿", color: "#C9A2E8",
    tagline: "Blames the Drake curse. Hasn't washed the lucky hoodie since October.",
    tells: "Jinxes, curses, the Drake curse, lucky rituals, 'don't say it', refusing to celebrate early, cosmic explanations for results." },
  { id: "playoff_tourist", name: "2019 Bandwagon Veteran", emoji: "🎟️", color: "#E0B86A",
    tagline: "Shows up for the big moments. Has strong opinions about 2019.",
    tells: "Posts mostly after big wins, milestones or national-TV games; quiet otherwise; nods to the title run as the reason they're here." },
  { id: "clip_merchant", name: "The Clip Merchant", emoji: "🎬", color: "#F08A5D",
    tagline: "Every post is a highlight. Has a folder of dunks for every mood.",
    tells: "Mostly videos, GIFs, highlight reposts and edits, posting the play more than talking about it." },
  { id: "armchair_coach", name: "The Armchair Coach", emoji: "📋", color: "#86B37D",
    tagline: "Has a better rotation than Darko. Has never coached.",
    tells: "Rotations, minutes, timeouts, play calls, who should start, coaching decisions questioned in real time." },
  { id: "disrespect_detector", name: "The Disrespect Detector", emoji: "🍁", color: "#E5484D",
    tagline: "Catches every time ESPN forgets Toronto exists.",
    tells: "Grievance at national/US media, rankings, award snubs, 'no respect for Toronto', Canada vs America framing." },
  { id: "rival_hater", name: "Professional Knicks Hater", emoji: "🗽", color: "#F28C38",
    tagline: "Hates the Knicks (and Celtics, and Sixers) more than they love the Raptors.",
    tells: "More posts dunking on rivals (Knicks, Celtics, 76ers, Cavs) and their fans than about the Raptors themselves." },
  { id: "meme_lord", name: "The Meme Lord", emoji: "🐸", color: "#9FD356",
    tagline: "Has never posted a take without a reaction image attached.",
    tells: "Jokes, memes, shitposts, irony, reaction pics, 'lmao', punchlines over analysis." },
  { id: "hedge_fund", name: "The Hedge Fund", emoji: "⚖️", color: "#B8B8C8",
    tagline: "\"Not overreacting, but…\" Has both takes drafted. Posts whichever ages better.",
    tells: "Qualified takes, 'small sample size', 'cautiously optimistic', 'not overreacting but', balancing every hot take with a caveat." },
  { id: "maple_patriot", name: "Maple Ball Patriot", emoji: "🇨🇦", color: "#E85D75",
    tagline: "Tracks every Canadian in the league. Counts SGA as a home game.",
    tells: "Canadian players across the NBA, Canada Basketball, national team, 'Canadian kid', provincial pride, hoops-in-Canada growth." },
  { id: "mlse_grievance", name: "MLSE Grievance Committee", emoji: "🏢", color: "#9A8C7A",
    tagline: "Blames ownership for everything, including the weather.",
    tells: "Criticises ownership/MLSE, ticket and beer prices, the arena experience, spending, 'they don't care about winning'." },
];
export const LURKER: Archetype = { id: "lurker", name: "Witness Protection Fan", emoji: "🕶️", color: "#A8A29A",
  tagline: "Watches every game. Tweets about none of them.", tells: "" };
export const archetypeById = (id: string) => [...ARCHETYPES, LURKER].find((a) => a.id === id) ?? LURKER;

export type Comp = { id: string; name: string; era: string; line: string; fits: string };
export const COMPS: Comp[] = [
  { id: "lowry", name: "Kyle Lowry", era: "2012–21", line: "Takes charges, argues with refs, beloved anyway.", fits: "fiery, loyal, ref complaints, gritty, emotionally all-in" },
  { id: "vince", name: "Vince Carter", era: "1998–04", line: "Pure electricity. Everybody remembers the exit.", fits: "hype, highlight-chasing, dramatic, nostalgic for the dunk contest era" },
  { id: "derozan", name: "DeMar DeRozan", era: "2009–18", line: "Loyal to a fault. Feels everything. Still says the 6 is home.", fits: "loyalty, sentimentality, hurt by trades, emotional honesty" },
  { id: "kawhi", name: "Kawhi Leonard", era: "2018–19", line: "Three words a month. All of them correct.", fits: "low volume but sharp, unbothered, rare but devastating takes" },
  { id: "siakam", name: "Pascal Siakam", era: "2016–24", line: "Started as a punchline. Worked into a problem.", fits: "improvement mindset, believes in development, patient optimism" },
  { id: "fvv", name: "Fred VanVleet", era: "2016–23", line: "Bet on yourself. Then tell everyone about it.", fits: "confident, self-assured takes, undrafted-chip energy, steady hype" },
  { id: "og", name: "OG Anunoby", era: "2017–23", line: "Quiet. Does the dirty work. Nobody knows what he's thinking.", fits: "calm, understated, defensive-minded, rarely emotional" },
  { id: "bosh", name: "Chris Bosh", era: "2003–10", line: "Smart, a little nerdy, eventually left for somewhere sunnier.", fits: "analytical, thoughtful, stats-friendly, slightly detached" },
  { id: "gasol", name: "Marc Gasol", era: "2019–20", line: "Cerebral. The 'well, actually' of the title team.", fits: "basketball IQ, tactics, film-room takes, contrarian but right" },
  { id: "ibaka", name: "Serge Ibaka", era: "2017–20", line: "Pure vibes. Cooks. Dresses better than you.", fits: "fun, memes, positivity, culture over stats" },
  { id: "calderon", name: "José Calderón", era: "2005–13", line: "Never turns it over. Quietly elite. Nobody noticed.", fits: "measured, precise, careful, underrated reasonable takes" },
  { id: "valanciunas", name: "Jonas Valančiūnas", era: "2012–19", line: "Big heart, bigger hands, plays through anything.", fits: "wholesome, loyal, earnest, sticks with players through slumps" },
  { id: "oakley", name: "Charles Oakley", era: "1998–01", line: "Settles disputes in person. Still holds grudges.", fits: "combative, heat, grievances, enforcer energy" },
  { id: "nurse", name: "Nick Nurse", era: "coach, 2018–23", line: "Box-and-one at 2 a.m. Always one more idea.", fits: "tinkering, lineup ideas, trade machine, tactical what-ifs" },
  { id: "masai", name: "Masai Ujiri", era: "exec, 2013–25", line: "Plays chess while everyone plays checkers. Occasionally loses at checkers.", fits: "front office, long game, patience, process" },
  { id: "scottie", name: "Scottie Barnes", era: "2021–", line: "Everything at full volume. Smiling through it.", fits: "joy, youth, hype, optimism, highlight love" },
  { id: "bonner", name: "Matt Bonner", era: "2004–06", line: "Cult hero. Rides public transit. Loves the bench guys.", fits: "deep cuts, end-of-bench love, quirky, community" },
  { id: "dgreen", name: "Danny Green", era: "2018–19", line: "Hits the open three, then explains it on a podcast.", fits: "media brain, explains the game, steady, knowledgeable, calm analysis" },
  { id: "poeltl", name: "Jakob Poeltl", era: "2016–18, 2023–", line: "Sets the screen nobody notices. Quietly holds it all together.", fits: "reliable, unglamorous, process over flash, steady and supportive" },
  { id: "jyd", name: "Jerome Williams", era: "2001–03", line: "The Junkyard Dog. Pure hustle, high-fives the whole arena.", fits: "infectious energy, community, all heart, celebrates everyone" },
  { id: "tmac", name: "Tracy McGrady", era: "1997–00", line: "Saw it before anyone else. Then left to prove it.", fits: "early on prospects, ahead of the curve, restless, bigger-stage ambition" },
  { id: "bargnani", name: "Andrea Bargnani", era: "2006–13", line: "So much potential. So many what-ifs.", fits: "takes that didn't age well, big projections, roast tier: gently" },
  { id: "hedo", name: "Hedo Türkoğlu", era: "2009–10", line: "Arrived with huge expectations. Regretted it by February.", fits: "buyer's remorse, flip-flopping, early hype then quick disappointment" },
];
export const compById = (id: string) => COMPS.find((c) => c.id === id) ?? COMPS[0];

export const METERS = [
  { id: "doom", lo: "Eternal optimist", hi: "Full doom" },
  { id: "spreadsheet", lo: "Pure vibes", hi: "Spreadsheet" },
  { id: "heat", lo: "Zen", hi: "Ref rage" },
  { id: "loyalty", lo: "Fair-weather", hi: "Lifer" },
] as const;

export type FanResult = {
  archetype: string; trait?: string; headline: string; diagnosis: string;
  receipts: { quote: string; note: string; id?: string }[];
  their_guy: { name: string; line: string } | null;
  comp: { id: string; line: string };
  meters: { doom: number; spreadsheet: number; heat: number; loyalty: number };
  prescription: string;
  // Added Dec 2026. Older results don't have these.
  superpower?: string;
  game_night?: string;
  signature?: string;
  stats?: { per_week: number; game_night_pct: number; late_night_pct: number; top_players: string[] };
  tone?: "cool" | "roast";
  evidence: { posts: number; days: number };
};

export const ASK_TEXT = "@PurpleDinosTO diagnose me 🦖";
export const ROAST_TEXT = "@PurpleDinosTO roast me 🦖";
export const askIntent = (extra = "") => `https://x.com/intent/tweet?text=${encodeURIComponent(ASK_TEXT + extra)}`;
export const roastIntent = () => `https://x.com/intent/tweet?text=${encodeURIComponent(ROAST_TEXT)}`;
