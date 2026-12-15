import React from 'react';
import { Card } from './Card';

const video = new URL('../assets/tactile/wrap-demo.mp4', import.meta.url).href;
const poster = new URL('../assets/tactile/wrap-preview.webp', import.meta.url).href;
const storyboard = new URL('../assets/tactile/wrap-stages.png', import.meta.url).href;

export function TactileDemo() {
  return (
    <section aria-labelledby="tactile-demo-title">
      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 id="tactile-demo-title" className="text-xl font-semibold text-text">
            How the sensor array feels a cube and a sphere
          </h2>
          <p className="text-sm text-text-muted">
            Follow the 22 rays from approach to wrap, then compare the 80 sensor readings.
          </p>
        </div>
        <video
          className="block h-auto w-full rounded-sm border border-border bg-surface-2"
          width={1600}
          height={900}
          controls
          playsInline
          preload="none"
          poster={poster}
          src={video}
          aria-labelledby="tactile-demo-title"
          aria-describedby="tactile-demo-results"
        />
        <p id="tactile-demo-results" className="text-sm text-text-muted leading-relaxed">
          The motion illustrates wrapping. The final heatmaps come from PyBullet with each object
          centered 0.2 cm above the array and sensor noise turned off. All 80 sensors registered
          hits for both shapes. The cube’s flat face produced a uniform signal of 0.92, while the
          sphere’s curved surface produced readings of about 0.70–0.91.
        </p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
          <a className="text-accent underline" href={storyboard}>
            View the four-stage storyboard
          </a>
          <a className="text-accent underline" href={video} download="Mole-Net_Tactile_Demo.mp4">
            Download video (23 seconds)
          </a>
        </div>
      </Card>
    </section>
  );
}
