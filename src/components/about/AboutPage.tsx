import { useMeetingStore } from '../../store/meetingStore';

export function AboutPage() {
  const setAboutOpen = useMeetingStore(s => s.setAboutOpen);
  return (
    <main className="flex-1 overflow-y-auto" style={{ background: 'var(--bg)' }}>
      <div className="mx-auto w-full max-w-[760px] px-8 py-10">
        <button
          onClick={() => setAboutOpen(false)}
          className="text-[13px] mb-8"
          style={{ color: 'var(--fg-muted)' }}
        >
          ← Back to the app
        </button>
        <h1 className="text-3xl" style={{ fontFamily: 'var(--font-display)', color: 'var(--fg)' }}>
          How I built this
        </h1>
      </div>
    </main>
  );
}
