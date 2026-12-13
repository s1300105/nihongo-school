import React from "react";
import { type CalculateMetadataFunction, Composition } from "remotion";
import { Episode } from "./Episode";
import type { EpisodeProps } from "./types";

const calculateMetadata: CalculateMetadataFunction<EpisodeProps> = ({ props }) => ({
  durationInFrames: Math.max(1, props.durationInFrames),
});

// The episode comes in with --props (make.mjs writes it); opened in the Studio without one, the stage is empty.
const EMPTY: EpisodeProps = { id: "", series: "", durationInFrames: 30, scenes: [] };

export const Root: React.FC = () => (
  <Composition id="Episode" component={Episode} width={1080} height={1920} fps={30} durationInFrames={30} defaultProps={EMPTY} calculateMetadata={calculateMetadata} />
);
