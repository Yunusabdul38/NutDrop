import React from 'react';
import { Composition, Still } from 'remotion';
import { NutDrop, TOTAL } from './NutDrop';
import { Thumbnail } from './Thumbnail';

export const Root: React.FC = () => (
  <>
    <Composition id="NutDrop" component={NutDrop} durationInFrames={TOTAL} fps={30} width={1080} height={1080} />
    <Composition id="NutDropVertical" component={NutDrop} durationInFrames={TOTAL} fps={30} width={1080} height={1920} />
    <Still id="Thumbnail" component={Thumbnail} width={1280} height={720} />
    <Still id="ThumbnailSquare" component={Thumbnail} width={1080} height={1080} />
  </>
);
