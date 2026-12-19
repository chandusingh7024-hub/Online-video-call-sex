import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { RoomCategory, ServerStats } from '../types/sakhi';
import { TOPIC_ROOMS } from '../utils/matching';

interface RoomsViewProps {
  stats: ServerStats;
  onJoinTopicRoom: (roomId: string) => void;
  onCreatePrivateRoom: () => void;
}

const CATEGORIES: RoomCategory[] = ['All', 'Social', 'Focus', 'Wellness', 'Creative'];

export function RoomsView({ stats, onJoinTopicRoom, onCreatePrivateRoom }: RoomsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<RoomCategory>('All');
  const [query, setQuery] = useState('');

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOPIC_ROOMS.filter((room) => {
      const categoryMatch = selectedCategory === 'All' || room.category === selectedCategory;
      const textMatch =
        !q ||
        room.title.toLowerCase().includes(q) ||
        room.subtitle.toLowerCase().includes(q) ||
        room.language.toLowerCase().includes(q);
      return categoryMatch && textMatch;
    });
  }, [query, selectedCategory]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 pb-24 md:pb-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-line">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
            Women-only topic rooms
          </h1>
          <p className="text-sm text-ink-muted mt-1.5">
            Choose a mood or language. Every room supports video, audio, and live text chat.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreatePrivateRoom}
          className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-berry hover:bg-berry-dark rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          Create Private Room
        </button>
      </div>

      <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter rooms by category"
          className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto"
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`min-h-[38px] px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="search-rooms" className="sr-only">
            Search rooms
          </label>
          <input
            id="search-rooms"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search rooms..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-berry/25 focus:border-berry"
          />
        </div>
      </div>

      {filteredRooms.length === 0 ? (
        <div className="bg-surface border border-line rounded-2xl p-12 text-center">
          <p className="font-display text-xl text-ink">No matching rooms found</p>
          <p className="text-sm text-ink-muted mt-1">
            Try clearing your search filter or start a private room with your own topic.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
            }}
            className="mt-4 min-h-[40px] px-4 py-2 text-sm font-medium text-berry hover:text-berry-dark cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRooms.map((room, index) => {
            const count = stats.roomCounts[room.id] ?? 0;
            return (
              <article
                key={room.id}
                className="bg-surface border border-line rounded-2xl p-6 flex flex-col justify-between gap-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs text-ink-muted mb-2">
                    <span>
                      0{index + 1}. {room.category}
                    </span>
                    <span className="tabular-nums">
                      {count} {count === 1 ? 'member' : 'members'}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-ink">{room.title}</h2>
                  <p className="mt-2 text-sm text-ink-muted leading-relaxed">{room.subtitle}</p>
                  <p className="mt-4 text-xs text-ink-muted">
                    Language: {room.language} · {room.hostNote}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onJoinTopicRoom(room.id)}
                  className="w-full min-h-[44px] px-4 py-2.5 text-sm font-medium text-white bg-ink hover:bg-berry rounded-lg transition-colors cursor-pointer"
                >
                  Enter Room
                </button>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
