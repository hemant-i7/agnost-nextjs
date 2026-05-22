import { Shell, TopBar } from "../components/sidebar";

export function PlaceholderPage({ title, icon }: { title: string; icon: string }) {
  return (
    <Shell>
      <TopBar icon={icon} title={title} />
      <div className="flex-1 flex items-center justify-center page-content">
        <p className="text-[11px] text-on-surface-muted">{title} — coming soon</p>
      </div>
    </Shell>
  );
}
