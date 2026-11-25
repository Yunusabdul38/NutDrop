import React from 'react';
import { Composition } from 'remotion';
import { NutDrop, TOTAL } from './NutDrop';

export const Root: React.FC = () => (
  <>
    <Composition id="NutDrop" component={NutDrop} durationInFrames={TOTAL} fps={30} width={1080} height={1080} />
    <Composition id="NutDropVertical" component={NutDrop} durationInFrames={TOTAL} fps={30} width={1080} height={1920} />
  </>
);
