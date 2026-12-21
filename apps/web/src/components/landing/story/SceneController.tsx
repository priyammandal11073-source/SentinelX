import React from 'react';
import { StoryBeat } from './storyboard';
import { SceneContent } from './SceneContent';
import { SceneModulesShowcase } from './SceneModulesShowcase';
import { ProductInsertPanel } from './ProductInsertPanel';
import { TelemetryPipelineStrip } from './TelemetryPipelineStrip';

export interface SceneControllerProps {
  scene: StoryBeat;
  index: number;
  totalBeats: number;
  isReduced: boolean;
  onScrollToSection: (id: string) => void;
}

/**
 * SceneController — Full-viewport narrative beat container layered above the
 * pinned continuous photographic environment. Composes each beat according to
 * its mediaLayout so real SentinelX product interfaces weave throughout the journey.
 */
export const SceneController: React.FC<SceneControllerProps> = ({
  scene,
  index,
  totalBeats,
  isReduced,
  onScrollToSection,
}) => {
  const isHero = index === 0;
  const isClosing = index === totalBeats - 1;
  const isCommandCentre = scene.mediaLayout === 'command-centre';

  return (
    <section
      id={scene.id}
      aria-label={`Beat ${scene.index}: ${scene.navLabel}`}
      className={`relative z-10 w-full px-5 sm:px-8 lg:px-12 flex items-center ${
        isCommandCentre
          ? 'min-h-[115vh] py-28 sm:py-32'
          : isHero
          ? 'min-h-[100svh] pt-28 pb-16'
          : 'min-h-[100svh] py-24 sm:py-28'
      }`}
    >
      <div className="mx-auto w-full max-w-7xl">
        {scene.mediaLayout === 'product-right' && scene.productInsert ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5">
              <SceneContent
                scene={scene}
                isReduced={isReduced}
                onScrollToSection={onScrollToSection}
              />
            </div>
            <div className="lg:col-span-7">
              <ProductInsertPanel config={scene.productInsert} isReduced={isReduced} />
            </div>
          </div>
        ) : scene.mediaLayout === 'product-left' && scene.productInsert ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 order-2 lg:order-1">
              <ProductInsertPanel config={scene.productInsert} isReduced={isReduced} />
            </div>
            <div className="lg:col-span-5 order-1 lg:order-2">
              <SceneContent
                scene={scene}
                isReduced={isReduced}
                onScrollToSection={onScrollToSection}
              />
            </div>
          </div>
        ) : scene.mediaLayout === 'pipeline' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <TelemetryPipelineStrip isReduced={isReduced} />
            </div>
            <div className="lg:col-span-6 order-1 lg:order-2">
              <SceneContent
                scene={scene}
                isReduced={isReduced}
                onScrollToSection={onScrollToSection}
              />
            </div>
          </div>
        ) : isCommandCentre ? (
          <div className="space-y-12">
            <SceneContent
              scene={scene}
              isReduced={isReduced}
              onScrollToSection={onScrollToSection}
            />
            <SceneModulesShowcase isReduced={isReduced} />
          </div>
        ) : (
          <SceneContent
            scene={scene}
            isReduced={isReduced}
            isHero={isHero}
            isClosing={isClosing}
            onScrollToSection={onScrollToSection}
          />
        )}
      </div>
    </section>
  );
};
