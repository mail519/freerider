export default function Placeholder({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl">{title}</h1>
      <div className="bg-butter/40 rounded-2xl p-8 text-center">
        <p className="text-butter-foreground">{subtitle}</p>
      </div>
    </div>
  );
}
