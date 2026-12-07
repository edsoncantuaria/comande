interface SkeletonProps {
  height?: number | string;
  width?: number | string;
  className?: string;
}

export function Skeleton({ height = 20, width = "100%", className = "" }: SkeletonProps) {
  return (
    <div className={`skeleton ${className}`.trim()} style={{ height, width }} aria-hidden="true" />
  );
}

export function CardSkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4" role="status" aria-label="Carregando">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="plate p-5 flex flex-col gap-3">
          <Skeleton height={22} width="45%" />
          <Skeleton height={16} width="82%" />
          <Skeleton height={16} width="60%" />
        </div>
      ))}
    </div>
  );
}
