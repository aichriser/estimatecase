export function Main({ children }: { children: React.ReactNode }) {
  return (
    <div className="@container/main mx-auto flex w-full min-w-0 max-w-7xl flex-1 flex-col gap-12 px-4 py-12 md:px-8">
      {children}
    </div>
  );
}
