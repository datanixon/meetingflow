import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Header } from '../components/layout/Header';
import { TabBar } from '../components/layout/TabBar';
import { TranscriptPanel } from '../components/shared/TranscriptPanel';
import { PlaybackControls } from '../components/shared/PlaybackControls';
import { ScenarioSelector } from '../components/shared/ScenarioSelector';
import { FilePicker } from '../components/shared/FilePicker';
import { liveAudioAvailability } from '../sources/liveAudioAvailability';
import { TranscriptPicker } from '../components/shared/TranscriptPicker';
import { InsightCallout } from '../components/shared/InsightCallout';
import { ToastStack } from '../components/shared/Toast';
import { EvidenceDrawer } from '../components/shared/EvidenceDrawer';
import { ExtractionSourceBadge } from '../components/shared/ExtractionSourceBadge';
import { OverviewView } from '../components/overview/OverviewView';
import { SpeakerReview } from '../components/shared/SpeakerReview';
import { AboutPage } from '../components/about/AboutPage';
import { RiverDeltaViz } from '../components/river-delta/RiverDeltaViz';
import { RiverDeltaSidebar } from '../components/river-delta/RiverDeltaSidebar';
import { PulseViz } from '../components/pulse/PulseViz';
import { PulseLegend } from '../components/pulse/PulseLegend';
import { FractureMapViz } from '../components/fracture-map/FractureMapViz';
import { AlignmentMeter } from '../components/fracture-map/AlignmentMeter';
import { useMeetingStore } from '../store/meetingStore';
import { allScenarios } from '../engine/scenarios';

export default function App() {
  const mode = useMeetingStore(s => s.mode);
  const activeTab = useMeetingStore(s => s.activeTab);
  const source = useMeetingStore(s => s.source);
  const scenarioTitle = useMeetingStore(s => s.scenarioTitle);
  const scenarioDescription = useMeetingStore(s => s.scenarioDescription);
  const scenarioInsight = useMeetingStore(s => s.scenarioInsight);
  const completed = useMeetingStore(s => s.completed);
  const playing = useMeetingStore(s => s.playing);
  const elapsedSec = useMeetingStore(s => s.elapsedSec);
  const viewMode = useMeetingStore(s => s.viewMode);
  const setViewMode = useMeetingStore(s => s.setViewMode);
  const reviewing = useMeetingStore(s => s.reviewing);
  const pendingFilename = useMeetingStore(s => s.pendingFilename);
  const setScenarios = useMeetingStore(s => s.setScenarios);
  const aboutOpen = useMeetingStore(s => s.aboutOpen);

  useEffect(() => {
    setScenarios(allScenarios);
  }, [setScenarios]);

  const tabSupported = !source || source.supportedKinds().includes(activeTab);

  const detailLabel =
    activeTab === 'river' ? 'River detail'
    : activeTab === 'pulse' ? 'Pulse detail'
    : activeTab === 'fracture' ? 'Fracture detail'
    : 'Lens detail';

  // Lens-detail card only once replay has actually produced data — keeps it from
  // floating at the bottom of the empty flex column before the user hits play.
  const replayStarted = playing || completed || elapsedSec > 0;

  const renderViz = () => {
    if (reviewing) {
      return <SpeakerReview key={pendingFilename ?? 'review'} />;
    }

    if (!source) {
      const placeholders: Record<string, string> = {
        scenarios: 'Select a scenario to start',
        file: 'Load a transcript (.vtt, .srt, .txt, .md) to start',
        live: liveAudioAvailability({ VITE_DEEPGRAM_API_KEY: import.meta.env.VITE_DEEPGRAM_API_KEY }).placeholder,
      };
      return (
        <div
          className="h-full min-h-[400px] flex items-center justify-center rounded-lg"
          style={{ background: 'var(--surface)' }}
        >
          <p className="text-sm" style={{ color: 'var(--fg-muted)' }}>
            {placeholders[mode]}
          </p>
        </div>
      );
    }

    // Overview is cross-lens (tab-agnostic), so it wins over the per-tab support guard.
    if (viewMode === 'overview') {
      return <OverviewView />;
    }

    if (!tabSupported) {
      return (
        <div
          className="h-full min-h-[400px] flex items-center justify-center rounded-lg px-8 text-center"
          style={{ background: 'var(--surface)' }}
        >
          <p className="text-sm max-w-md" style={{ color: 'var(--fg-muted)' }}>
            {mode === 'scenarios'
              ? 'This scenario has no data for this lens. Pick a scenario for this lens, or a combined one.'
              : 'This lens requires transcript annotation. Try it in Scenarios mode.'}
          </p>
        </div>
      );
    }

    switch (activeTab) {
      case 'river': return <RiverDeltaViz />;
      case 'pulse': return <PulseViz />;
      case 'fracture': return <FractureMapViz />;
      default: return null;
    }
  };

  const renderSidebar = () => {
    if (!source || !tabSupported) {
      const labels: Record<string, string> = {
        river: 'Floor share',
        pulse: 'Topic Legend',
        fracture: 'Shared Understanding',
      };
      return (
        <>
          <div
            className="text-[11px] uppercase tracking-wider font-semibold mb-3"
            style={{ color: 'var(--fg-muted)' }}
          >
            {labels[activeTab]}
          </div>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
            {source ? 'Not available for this source.' : 'Load a source to see analytics.'}
          </p>
        </>
      );
    }

    switch (activeTab) {
      case 'river': return <RiverDeltaSidebar />;
      case 'pulse': return <PulseLegend />;
      case 'fracture': return <AlignmentMeter />;
      default: return null;
    }
  };

  if (aboutOpen) {
    return (
      <div className="h-screen overflow-hidden flex flex-col" style={{ background: 'var(--bg)' }}>
        <Header />
        <AboutPage />
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden flex flex-col" style={{ background: 'var(--bg)' }}>
      <Header />
      <TabBar />

      <div style={{ borderBottom: '1px solid var(--border)' }}>
      <div className="mx-auto w-full max-w-[1200px] px-8 py-3 flex items-center gap-4 flex-wrap">
        {mode === 'scenarios' && <ScenarioSelector />}
        {mode === 'file' && <TranscriptPicker />}
        {mode === 'live' && <FilePicker />}
        <div className="ml-auto flex items-center gap-3">
          {mode === 'file' && source && (
            <div className="flex items-center gap-1 rounded-md p-0.5" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
              {(['replay', 'overview'] as const).map(m => (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  className="px-2.5 py-1 rounded text-[12px] font-medium capitalize transition-colors"
                  style={viewMode === m
                    ? { background: 'var(--bg)', color: 'var(--fg)' }
                    : { color: 'var(--fg-muted)' }}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
          <PlaybackControls />
        </div>
      </div>
      </div>

      {scenarioTitle && (mode === 'scenarios' || mode === 'file') && (
        <div className="mx-auto w-full max-w-[1200px] px-8 pt-3">
          <div
            className="rounded-lg px-4 py-3"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-center justify-between gap-3 mb-1">
              <h3
                className="text-base"
                style={{ fontFamily: 'var(--font-display)', color: 'var(--accent)' }}
              >
                {scenarioTitle}
              </h3>
              <ExtractionSourceBadge />
            </div>
            {scenarioDescription && !playing && !completed && (
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                {scenarioDescription}
              </p>
            )}
            {completed && scenarioInsight && <InsightCallout insight={scenarioInsight} />}
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-[1200px] flex flex-1 px-8 py-3 gap-6 min-h-0">
        <div
          className={`flex-1 min-w-0 min-h-0 ${
            viewMode === 'replay' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              className={viewMode === 'replay' ? 'flex-[3] min-h-0' : ''}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {renderViz()}
            </motion.div>
          </AnimatePresence>
          {viewMode === 'replay' && source && replayStarted && (
            <div
              className="rounded-xl mt-4 flex-[2] min-h-0 overflow-y-auto"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '18px 22px' }}
            >
              <div
                className="text-[11px] uppercase tracking-[0.06em] font-medium mb-3.5"
                style={{ color: 'var(--fg-muted)' }}
              >
                {detailLabel}
              </div>
              {renderSidebar()}
            </div>
          )}
        </div>
        {viewMode === 'replay' && source && (
          <aside className="w-[320px] flex-shrink-0 flex flex-col min-h-0">
            <TranscriptPanel />
          </aside>
        )}
      </div>

      <EvidenceDrawer />
      <ToastStack />
    </div>
  );
}
