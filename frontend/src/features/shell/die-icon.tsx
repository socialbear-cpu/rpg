import { UiIcon } from './ui-icon';

const dice = { 4: 'd4', 6: 'd6', 8: 'd8', 10: 'd10', 12: 'd12', 20: 'd20', 100: 'd100' } as const;

export function DieIcon({ faces }: { faces: number }) {
  const name = dice[faces as keyof typeof dice];
  return name ? <><UiIcon name={name} />{' '}</> : null;
}

export function animateDie(button: HTMLButtonElement) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  button.querySelector('svg')?.animate?.([
    { transform: 'translateY(0) rotate(0deg)' },
    { transform: 'translateY(-.35em) rotate(155deg)', offset: .4 },
    { transform: 'translateY(0) rotate(325deg)', offset: .78 },
    { transform: 'translateY(-.08em) rotate(350deg)', offset: .9 },
    { transform: 'translateY(0) rotate(360deg)' },
  ], { duration: 480, easing: 'ease-out' });
}
