export type SkeletonLayout = 'content' | 'systems' | 'profile' | 'form';

export function ContentSkeleton({ layout = 'content' }: { layout?: SkeletonLayout }) {
  return <span className={`loading-skeleton loading-skeleton--${layout}${layout === 'systems' ? ' worlds-skeletons' : ''}`} aria-hidden="true">
    {layout === 'profile' && <><span className="loading-skeleton-block loading-skeleton-banner" /><span className="loading-skeleton-block loading-skeleton-avatar" /></>}
    {Array.from({ length: layout === 'form' ? 4 : 3 }, (_, index) => <span className="loading-skeleton-card" key={index}>
      {layout === 'systems' && <span className="loading-skeleton-block loading-skeleton-cover" />}
      <span className="loading-skeleton-block loading-skeleton-title" />
      <span className="loading-skeleton-block loading-skeleton-line" />
      <span className="loading-skeleton-block loading-skeleton-line loading-skeleton-line--short" />
      {(layout === 'systems' || layout === 'form') && <span className="loading-skeleton-block loading-skeleton-control" />}
    </span>)}
  </span>;
}
