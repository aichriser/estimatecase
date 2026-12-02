export function Main({ children }: { children: React.ReactNode }) {
  return (
    <div className="@container/main flex flex-1 flex-col gap-12 px-4 py-12 md:px-6">
      {children}
    </div>
  );
}
