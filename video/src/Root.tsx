import React from "react";
import { Composition } from "remotion";
import { FINAL_LEN, FinalReel } from "./Final";
import { RAPTORDLE_LEN, RaptordleReel } from "./Raptordle";
import { raceLen, StatRace } from "./Race";
import final from "../data/final.json";
import raptordle from "../data/raptordle.json";
import race from "../data/race.json";
import { quoteLen, QuoteReel } from "./Quote";
import quote from "../data/quote.json";
import { COUNTDOWN_LEN, CountdownReel, COUNTUP_LEN, CountupReel, DUEL_LEN, DuelReel, PACE_LEN, PaceReel, TREND_LEN, TrendReel } from "./Charts";
import pace from "../data/pace.json";
import duel from "../data/duel.json";
import countdown from "../data/countdown.json";
import trend from "../data/trend.json";
import countup from "../data/countup.json";

const V = { fps: 30, width: 1080, height: 1920 };
export const Root = () => (
  <>
    <Composition id="final" component={FinalReel as any} durationInFrames={FINAL_LEN} {...V} defaultProps={final as any} />
    <Composition id="raptordle" component={RaptordleReel as any} durationInFrames={RAPTORDLE_LEN} {...V} defaultProps={raptordle as any} />
    <Composition id="race" component={StatRace as any} durationInFrames={raceLen(race as any)} {...V} defaultProps={race as any}
      calculateMetadata={({ props }) => ({ durationInFrames: raceLen(props as any) })} />
    <Composition id="quote" component={QuoteReel as any} durationInFrames={quoteLen(quote as any)} {...V} defaultProps={quote as any}
      calculateMetadata={({ props }) => ({ durationInFrames: quoteLen(props as any) })} />
    <Composition id="pace" component={PaceReel as any} durationInFrames={PACE_LEN} {...V} defaultProps={pace as any} />
    <Composition id="duel" component={DuelReel as any} durationInFrames={DUEL_LEN} {...V} defaultProps={duel as any} />
    <Composition id="countdown" component={CountdownReel as any} durationInFrames={COUNTDOWN_LEN} {...V} defaultProps={countdown as any} />
    <Composition id="trend" component={TrendReel as any} durationInFrames={TREND_LEN} {...V} defaultProps={trend as any} />
    <Composition id="countup" component={CountupReel as any} durationInFrames={COUNTUP_LEN} {...V} defaultProps={countup as any} />
  </>
);
