import {Composition} from 'remotion';
import {Video} from './active';
import {DURATION, FPS} from './data';
// `active.ts` and `timeline.json` are written by pipeline.py for the episode being rendered.
export const Root = () => <Composition id="Video" component={Video} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} defaultProps={{noAudio: false}} />;
