import { Composition } from "remotion";
import { Film } from "./Film";
import { duration, fps } from "./timing";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="AutenticAI"
      component={Film}
      durationInFrames={duration * fps}
      fps={fps}
      width={1920}
      height={1080}
    />
  );
};
