import React from 'react';
import { Card } from './Card';

const stages = [
  {
    image: new URL('../assets/tactile/mole-approach.jpg', import.meta.url).href,
    title: 'Food ahead of the nose',
    alt: 'Nasal rays approaching a small piece of food, indicated by an arrow.',
  },
  {
    image: new URL('../assets/tactile/mole-contact.jpg', import.meta.url).href,
    title: 'Nasal rays touch the food',
    alt: 'The central nasal rays make contact with the food.',
  },
  {
    image: new URL('../assets/tactile/mole-grasp.jpg', import.meta.url).href,
    title: 'Front teeth grasp the food',
    alt: 'The mole positions the food between its front teeth.',
  },
  {
    image: new URL('../assets/tactile/mole-capture.jpg', import.meta.url).href,
    title: 'Food enters the mouth',
    alt: 'The food is drawn into the mouth after the teeth grasp it.',
  },
];

const storyboard = new URL('../assets/tactile/wrap-stages.png', import.meta.url).href;

export function TactileDemo() {
  return (
    <section aria-labelledby="tactile-demo-title" className="space-y-4">
      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 id="tactile-demo-title" className="text-xl font-semibold text-text">
            How a star-nosed mole catches food
          </h2>
          <p className="text-sm text-text-muted">
            Four stages from real high-speed footage. The 22 nasal rays locate and
            examine food by touch; the front teeth grasp it.
          </p>
        </div>
        <ol aria-label="Real prey-capture sequence" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {stages.map((stage, index) => (
            <li key={stage.title} className="min-w-0 overflow-hidden rounded-md border border-border bg-surface-2">
              <figure>
                <img
                  src={stage.image}
                  alt={stage.alt}
                  width={552}
                  height={332}
                  className="block h-auto w-full"
                  loading="lazy"
                />
                <figcaption className="flex items-baseline gap-2 p-3 text-sm font-medium text-text">
                  <span className="font-mono text-accent">{index + 1}.</span>
                  {stage.title}
                </figcaption>
              </figure>
            </li>
          ))}
        </ol>
        <p className="text-xs text-text-muted leading-relaxed">
          High-speed frames from Catania &amp; Braun (2026),{' '}
          <a className="text-accent underline" href="https://doi.org/10.1159/000551541">
            Of Moles and Men: The Evolution and Design of Soft Tissue Forceps
          </a>
          , supplementary Movie S1, clip 1. © 2026 K. C. Catania &amp; C. B. Braun. Cropped and
          annotated; licensed under{' '}
          <a className="text-accent underline" href="https://creativecommons.org/licenses/by-nc/4.0/">
            CC BY-NC 4.0
          </a>
          {' '}(noncommercial use).
        </p>
      </Card>
      <Card className="space-y-3">
        <h3 className="text-lg font-semibold text-text">From biological sensing to the Mole-Net array</h3>
        <p className="text-sm text-text-muted">
          The storyboard illustrates a hypothetical wrap around a cube and a sphere. It is not
          footage of a real mole or a simulation of flexible ray mechanics.
        </p>
        <a href={storyboard} className="block rounded-sm" aria-label="Open full-size cube and sphere storyboard">
          <img
            src={storyboard}
            alt="Four illustrated sensing stages for cube and sphere, followed by their static PyBullet proximity heatmaps."
            className="block h-auto w-full rounded-sm border border-border"
            loading="lazy"
          />
        </a>
        <p className="text-sm text-text-muted leading-relaxed">
          The final heatmaps come from PyBullet with each object centered 0.2 cm above the array
          and sensor noise turned off. All 80 sensors registered hits for both shapes. The cube’s
          flat face produced a uniform signal of 0.92, while the sphere’s curved surface produced
          readings of about 0.70–0.91.
        </p>
      </Card>
    </section>
  );
}
