import { Compass, Home, ShieldCheck, Video } from 'lucide-react';
import type { ActiveView } from '../types/sakhi';

interface TopBarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onStartCall: () => void;
  inCall: boolean;
}

const NAV_ITEMS: Array<{ id: ActiveView; label: string }> = [
  { id: 'lounge', label: 'Lounge' },
  { id: 'call', label: 'Video Call' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'safety', label: 'Safety' },
];

export function TopBar({ activeView, onNavigate, onStartCall, inCall }: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-canvas/95 backdrop-blur-md border-b border-line">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('lounge')}
            className="font-display text-2xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm"
          >
            Sakhi
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-ink border-berry'
                      : 'text-ink-muted border-transparent hover:text-ink hover:border-line'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onStartCall}
              className="min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-berry hover:bg-berry-dark rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {inCall ? 'Open Call' : 'Start Call'}
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-surface/95 backdrop-blur-md border-t border-line grid grid-cols-4"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          const Icon =
            item.id === 'lounge'
              ? Home
              : item.id === 'call'
                ? Video
                : item.id === 'rooms'
                  ? Compass
                  : ShieldCheck;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isActive ? 'text-berry' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={isActive ? 2.25 : 1.75} />
              <span className="text-[11px] font-medium whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
