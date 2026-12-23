export interface SceneDefinition {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  start: number;
  end: number;
  narrationCue: string;
  atmosphere: string;
}

export const VICE_SCENES: SceneDefinition[] = [
  {
    id: 'arrival',
    number: '01',
    title: 'The Arrival',
    subtitle: 'Sunset over Vice City',
    start: 0.0,
    end: 0.16,
    narrationCue:
      'Welcome back to Vice City. The sun is going down, and the whole coast is waking up.',
    atmosphere: 'Sunset',
  },
  {
    id: 'streets',
    number: '02',
    title: 'The Streets',
    subtitle: 'Driving down Ocean Boulevard',
    start: 0.16,
    end: 0.34,
    narrationCue:
      'Cruising down Ocean Boulevard as the strip lights up for the night.',
    atmosphere: 'Night Drive',
  },
  {
    id: 'characters',
    number: '03',
    title: 'Lucia & Jason',
    subtitle: 'On the run together',
    start: 0.34,
    end: 0.52,
    narrationCue:
      'Lucia and Jason. No plan B, no turning back, just the road ahead.',
    atmosphere: 'Slow Motion',
  },
  {
    id: 'lifestyle',
    number: '04',
    title: 'The Lifestyle',
    subtitle: 'Beaches, cars, and nightlife',
    start: 0.52,
    end: 0.72,
    narrationCue:
      'Late afternoons on Vice Beach, loud nights outside the clubs, and fast boats out on the bay.',
    atmosphere: 'Coastal Nightlife',
  },
  {
    id: 'underworld',
    number: '05',
    title: 'The Underworld',
    subtitle: 'High-speed police chase',
    start: 0.72,
    end: 0.88,
    narrationCue:
      'The rain hits hard, sirens close in behind you, and the night turns into a chase.',
    atmosphere: 'Rain Chase',
  },
  {
    id: 'finale',
    number: '06',
    title: 'The Final Reveal',
    subtitle: 'Vice City is waiting',
    start: 0.88,
    end: 1.0,
    narrationCue:
      'The city looks quiet from up here. It never is. Vice City is waiting.',
    atmosphere: 'Night Skyline',
  },
];

export const TOTAL_SCROLL_HEIGHT_VH = 920;

export function getActiveScene(progress: number): SceneDefinition {
  const clamped = Math.max(0, Math.min(0.9999, progress));
  for (let i = VICE_SCENES.length - 1; i >= 0; i--) {
    if (clamped >= VICE_SCENES[i].start) {
      return VICE_SCENES[i];
    }
  }
  return VICE_SCENES[0];
}
