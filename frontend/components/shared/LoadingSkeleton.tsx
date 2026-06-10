interface LoadingSkeletonProps {
  variant: 'card' | 'list-item' | 'chart' | 'text-block';
}

export default function LoadingSkeleton({ variant }: LoadingSkeletonProps) {
  const baseAnimation = "animate-pulse bg-saffron-light rounded-md";

  if (variant === 'card') {
    return (
      <div className="flex flex-col gap-3 p-3 bg-white rounded-2xl shadow-sm h-full">
        <div className={`w-full h-40 ${baseAnimation} rounded-xl`} />
        <div className={`w-3/4 h-5 ${baseAnimation}`} />
        <div className={`w-1/2 h-3 ${baseAnimation}`} />
        <div className="mt-auto flex justify-between items-center pt-2">
          <div className={`w-16 h-5 ${baseAnimation}`} />
          <div className={`w-8 h-8 ${baseAnimation} rounded-full`} />
        </div>
      </div>
    );
  }

  if (variant === 'list-item') {
    return (
      <div className="flex items-center gap-3 w-full p-2">
        <div className={`w-12 h-12 ${baseAnimation} rounded-lg`} />
        <div className="flex-1 space-y-2">
          <div className={`w-full h-4 ${baseAnimation}`} />
          <div className={`w-2/3 h-3 ${baseAnimation}`} />
        </div>
      </div>
    );
  }

  if (variant === 'chart') {
    return (
      <div className={`w-full h-64 ${baseAnimation} rounded-xl flex items-end justify-between p-4`}>
        {[40, 70, 45, 90, 65, 80, 55].map((h, i) => (
          <div key={i} className={`w-[10%] bg-paper-dark rounded-t-sm`} style={{ height: `${h}%` }} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className={`w-full h-4 ${baseAnimation}`} />
      <div className={`w-5/6 h-4 ${baseAnimation}`} />
      <div className={`w-4/6 h-4 ${baseAnimation}`} />
    </div>
  );
}
