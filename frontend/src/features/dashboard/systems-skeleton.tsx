export function SystemsSkeleton() {
  return <span className="loading-status loading-status--panel" role="status" aria-label="Preparando seus mundos..." aria-live="polite" aria-atomic="true">
    <span className="loading-skeleton loading-skeleton--systems worlds-skeletons" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => <span className="worlds-destination" key={index}>
        <span className="worlds-cover loading-skeleton-block" />
        <span className="worlds-destination-content">
          <span className="loading-skeleton-block worlds-placeholder-title" />
          <span className="worlds-membership-role"><span className="loading-skeleton-block worlds-placeholder-role" /></span>
          <span className="worlds-placeholder-description">
            <span className="loading-skeleton-block" />
            <span className="loading-skeleton-block loading-skeleton-line--short" />
          </span>
          <span className="worlds-card-footer">
            <span className="worlds-metadata"><span className="loading-skeleton-block worlds-placeholder-tags" /></span>
            <span className="loading-skeleton-block worlds-placeholder-button" />
          </span>
        </span>
      </span>)}
    </span>
  </span>;
}
