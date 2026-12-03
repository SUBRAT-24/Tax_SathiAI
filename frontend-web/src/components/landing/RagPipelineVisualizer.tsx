import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Search,
  GitMerge,
  ListFilter,
  ShieldAlert,
  Cpu,
  CheckCircle2,
  FileCheck2,
  Play,
  Pause,
} from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/useMotionHooks';
import styles from './RagPipelineVisualizer.module.css';

interface PipelineStage {
  id: number;
  title: string;
  sub: string;
  icon: typeof BookOpen;
  groundedTitle: string;
  groundedBadge: string;
  groundedDetail: string;
  groundedFrags: Array<{ code: string; score: string; text: string; faded?: boolean }>;
  refusalTitle: string;
  refusalBadge: string;
  refusalDetail: string;
  refusalFrags: Array<{ code: string; score: string; text: string; faded?: boolean }>;
  groundedConfidence: number;
  refusalConfidence: number;
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 0,
    title: 'Official CBIC Documents',
    sub: 'CGST Act, Rules & Notifs',
    icon: BookOpen,
    groundedTitle: 'Indexed Statutory Corpus + HSN Master',
    groundedBadge: 'LIVE INDEX · CBIC VERIFIED',
    groundedDetail:
      'Every section of the CGST/IGST Acts, CGST Rules, Notifications, Circulars, and 1,954 HSN/SAC tariff entries carries canonical effective-date metadata.',
    groundedFrags: [
      {
        code: 'CGST Act §17(5)(a)',
        score: 'Effective 01 Jul 2017 · Amended 2019',
        text: 'Blocked credits on motor vehicles for transportation of persons (seating capacity <= 13), with explicit statutory exceptions.',
      },
      {
        code: 'Notif. 11/2017-CT(R)',
        score: 'SAC 998314 · 18% GST',
        text: 'Information technology design and development services classified under Heading 9983.',
      },
    ],
    refusalTitle: 'Statutory Scope Boundary Check',
    refusalBadge: 'DOMAIN FILTER',
    refusalDetail:
      'Query submitted: "Forecast Reliance stock price or compute US IRS Section 179 depreciation." Outside Indian GST statutory corpus.',
    refusalFrags: [
      {
        code: 'CGST CORPUS',
        score: 'No Statutory Match',
        text: 'Corpus contains Indian GST Acts, Rules, CBIC circulars, and taxpayer uploaded GST Vault PDFs only.',
        faded: true,
      },
    ],
    groundedConfidence: 0.94,
    refusalConfidence: 0.08,
  },
  {
    id: 1,
    title: 'Semantic Retrieval + BM25',
    sub: '0.6 Vector · 0.4 Exact',
    icon: Search,
    groundedTitle: 'Dual-Path Dense + Lexical Recall',
    groundedBadge: 'TOP-K HYBRID CANDIDATES',
    groundedDetail:
      'Semantic embeddings capture legal intent ("employee cab ITC") while BM25 locks exact section strings ("17(5)", "seating capacity", "SAC 998314").',
    groundedFrags: [
      {
        code: 'VEC 0.89 · BM25 14.2',
        score: 'Rank #1 Raw',
        text: 'Section 17(5)(a): motor vehicles for transportation of persons having approved seating capacity of not more than thirteen persons...',
      },
      {
        code: 'VEC 0.81 · BM25 9.6',
        score: 'Rank #2 Raw',
        text: 'Section 17(5)(b)(iii): obligatory for an employer to provide to its employees under any law for the time being in force.',
      },
    ],
    refusalTitle: 'Sparse & Dense Recall Returns Noise',
    refusalBadge: 'LOW SIMILARITY',
    refusalDetail:
      'Neither vector similarity nor BM25 finds meaningful statutory alignment for US IRS / equity forecasting tokens.',
    refusalFrags: [
      {
        code: 'VEC 0.14 · BM25 0.0',
        score: 'Weak Match',
        text: 'No statutory section references US IRS Section 179 or equity price prediction.',
        faded: true,
      },
    ],
    groundedConfidence: 0.89,
    refusalConfidence: 0.14,
  },
  {
    id: 2,
    title: 'Reciprocal Rank Fusion',
    sub: '1.25x Recency · 0.35x Old',
    icon: GitMerge,
    groundedTitle: 'RRF Fusion + Temporal Statute Weighting',
    groundedBadge: 'TEMPORAL GOVERNANCE',
    groundedDetail:
      'Merges semantic + BM25 rankings using Reciprocal Rank Fusion, boosting active amendments (1.25x) and demoting superseded circulars (0.35x).',
    groundedFrags: [
      {
        code: 'RRF BOOST · 1.25x ACTIVE',
        score: 'CGST Amendment Act 2018 (wef 01-Feb-2019)',
        text: 'Replaced old clause (a) to clarify the 13-person seating threshold and employer legal obligation proviso.',
      },
      {
        code: 'DEMOTED · 0.35x SUPERSEDED',
        score: 'Pre-2019 Draft Text',
        text: 'Original 2017 wording before seating-capacity specification cleanly down-weighted.',
        faded: true,
      },
    ],
    refusalTitle: 'Fused Candidate Score Remains Near Floor',
    refusalBadge: 'RRF SCORE 0.11',
    refusalDetail:
      'Reciprocal Rank Fusion combines weak lexical and semantic hits with no temporal boost.',
    refusalFrags: [
      {
        code: 'RRF SUMMARY',
        score: '0 Relevant Authorities',
        text: 'Top fused score cannot support a statutory citation.',
        faded: true,
      },
    ],
    groundedConfidence: 0.91,
    refusalConfidence: 0.11,
  },
  {
    id: 3,
    title: 'Cross-Encoder Reranking',
    sub: 'Precision Relevance Order',
    icon: ListFilter,
    groundedTitle: 'Clause-Level Cross-Attention Scoring',
    groundedBadge: 'RERANK SCORE 0.93',
    groundedDetail:
      'Cross-encoder inspects full query-clause pairs together, isolating exceptions under Sec 17(5)(a)/(b) ahead of tangential rules.',
    groundedFrags: [
      {
        code: 'RERANK #1 · 0.93',
        score: 'Exception Clause',
        text: 'ITC IS allowed where motor vehicle seating capacity exceeds 13 persons (including driver), OR when legally mandated for employees.',
      },
    ],
    refusalTitle: 'Cross-Encoder Confirms Out-of-Scope',
    refusalBadge: 'RERANK SCORE 0.09',
    refusalDetail:
      'Cross-attention confirms retrieved GST sections do not answer the non-GST prompt.',
    refusalFrags: [
      {
        code: 'RERANK #1 · 0.09',
        score: 'Rejected Pair',
        text: 'Context-query entailment score drops well below minimum acceptance bar.',
        faded: true,
      },
    ],
    groundedConfidence: 0.93,
    refusalConfidence: 0.09,
  },
  {
    id: 4,
    title: 'Statutory Refusal Gate',
    sub: 'Threshold >= 0.25',
    icon: ShieldAlert,
    groundedTitle: 'Refusal Gate Passed (0.93 >= 0.25)',
    groundedBadge: 'GATE CLEARED',
    groundedDetail:
      'Top passage clears the mandatory 0.25 confidence floor. Prompt assembly proceeds strictly locked to retrieved evidence.',
    groundedFrags: [
      {
        code: 'GATE CHECK',
        score: '0.93 >= 0.25 PASS',
        text: 'Sufficient primary CBIC statutory authority assembled. Zero open-ended guessing permitted.',
      },
    ],
    refusalTitle: 'Refusal Gate Triggered (0.09 < 0.25)',
    refusalBadge: 'EXECUTION HALTED',
    refusalDetail:
      'Confidence score falls under the 0.25 statutory floor. LLM generation is bypassed and a safe refusal is returned immediately.',
    refusalFrags: [
      {
        code: 'SAFE REFUSAL LOCK',
        score: '0.09 < 0.25 BLOCK',
        text: '"I cannot verify statutory GST authority for this query from CBIC records." Zero hallucinated tax advice.',
      },
    ],
    groundedConfidence: 0.93,
    refusalConfidence: 0.09,
  },
  {
    id: 5,
    title: 'Constrained LLM Synthesis',
    sub: 'Evidence-Only Context',
    icon: Cpu,
    groundedTitle: 'Deterministic Citation-Bound Synthesis',
    groundedBadge: 'STRICT GROUNDING',
    groundedDetail:
      'LLM synthesizes an executive breakdown strictly from passed CBIC clauses and any user Vault documents isolated by user_id.',
    groundedFrags: [
      {
        code: 'DRAFT OUTPUT',
        score: 'Structured Statutory Reply',
        text: 'General employee transport in <=13-seater vehicles is blocked u/s 17(5)(a), EXCEPT >13-seaters or statutory workplace safety mandates u/s 17(5)(b).',
      },
    ],
    refusalTitle: 'LLM Bypassed Completely',
    refusalBadge: 'ZERO TOKEN FABRICATION',
    refusalDetail:
      'Because the Refusal Gate blocked Stage 5, no generative model invents plausible-sounding legal citations.',
    refusalFrags: [
      {
        code: 'BYPASSED',
        score: 'Deterministic Fallback',
        text: 'User receives clear boundary explanation and suggested Indian GST queries instead.',
      },
    ],
    groundedConfidence: 0.93,
    refusalConfidence: 0.09,
  },
  {
    id: 6,
    title: 'Citation Verification',
    sub: 'Section & Circular Lock',
    icon: CheckCircle2,
    groundedTitle: 'Post-Generation Citation Audit',
    groundedBadge: 'CITATIONS VERIFIED',
    groundedDetail:
      'Every cited Act section, Rule number, and Notification ID in the response is cross-checked against the retrieved source chunks.',
    groundedFrags: [
      {
        code: 'VERIFIED SOURCE MAP',
        score: '2/2 Citations Matched',
        text: 'Sec 17(5)(a) CGST Act -> Verified in Chunk #1 · Proviso to Sec 17(5)(b) -> Verified in Chunk #2.',
      },
    ],
    refusalTitle: 'Boundary Audit Logged',
    refusalBadge: 'AUDIT TRAIL CLEAN',
    refusalDetail:
      'System records clean refusal telemetry without exposing ungrounded claims.',
    refusalFrags: [
      {
        code: 'VERIFICATION STATUS',
        score: 'No Uncited Claims',
        text: '0 fabricated section references emitted.',
      },
    ],
    groundedConfidence: 0.95,
    refusalConfidence: 0.09,
  },
  {
    id: 7,
    title: 'Grounded Answer',
    sub: 'Audit-Ready Output',
    icon: FileCheck2,
    groundedTitle: 'Audit-Ready Reply with Source Cards',
    groundedBadge: 'READY FOR FILING',
    groundedDetail:
      'Delivered to the workspace with expandable CBIC citations, confidence badge, and one-click Rule 42 / calculator follow-ups.',
    groundedFrags: [
      {
        code: 'TAXSATHI REPLY',
        score: '95% Confidence · 2 Sources',
        text: 'ITC is blocked under Sec 17(5)(a) for <=13-seat vehicles unless obligatory under law (17(5)(b) proviso) or >13 seating capacity.',
      },
    ],
    refusalTitle: 'Safe Statutory Guidance Returned',
    refusalBadge: 'ZERO HALLUCINATION',
    refusalDetail:
      'Users know immediately when a topic sits outside CBIC statutory scope rather than trusting made-up numbers.',
    refusalFrags: [
      {
        code: 'SAFE REFUSAL REPLY',
        score: 'Protected Workspace',
        text: 'Refusal response rendered with prompt guidance to ask a CBIC Act, HSN/SAC, or GSTR compliance question.',
      },
    ],
    groundedConfidence: 0.95,
    refusalConfidence: 0.09,
  },
];

export function RagPipelineVisualizer() {
  const reduced = usePrefersReducedMotion();
  const [scenario, setScenario] = useState<'grounded' | 'refusal'>('grounded');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [autoPlay, setAutoPlay] = useState<boolean>(!reduced);

  useEffect(() => {
    if (!autoPlay || reduced) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % PIPELINE_STAGES.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [autoPlay, reduced]);

  const current = PIPELINE_STAGES[activeIndex] ?? PIPELINE_STAGES[0];
  const isRefusalBlocked = scenario === 'refusal' && current.id >= 4;
  const confidence =
    scenario === 'grounded' ? current.groundedConfidence : current.refusalConfidence;
  const frags = scenario === 'grounded' ? current.groundedFrags : current.refusalFrags;

  return (
    <div className={styles.pipelineShell}>
      <div className={styles.topControls}>
        <div className={styles.modeGroup} role="group" aria-label="Simulation scenario">
          <button
            type="button"
            className={`${styles.modeBtn} ${scenario === 'grounded' ? styles.modeBtnActive : ''}`}
            onClick={() => {
              setScenario('grounded');
              setActiveIndex(0);
            }}
          >
            Query: Employee Bus ITC u/s 17(5)
          </button>
          <button
            type="button"
            className={`${styles.modeBtn} ${scenario === 'refusal' ? styles.modeBtnActive : ''}`}
            onClick={() => {
              setScenario('refusal');
              setActiveIndex(4);
            }}
          >
            Test Refusal Gate (&lt; 0.25 Floor)
          </button>
        </div>

        <button
          type="button"
          className={styles.playBtn}
          onClick={() => setAutoPlay((v) => !v)}
        >
          {autoPlay ? <Pause size={14} /> : <Play size={14} />}
          <span>{autoPlay ? 'Pause Trace' : 'Auto-Trace Pipeline'}</span>
        </button>
      </div>

      {/* Animated SVG Signal Conduit */}
      <svg
        className={styles.svgBridge}
        viewBox="0 0 800 28"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line
          x1="20"
          y1="14"
          x2="780"
          y2="14"
          stroke="var(--rule)"
          strokeWidth="2"
        />
        <line
          x1="20"
          y1="14"
          x2={20 + (760 * activeIndex) / 7}
          y2="14"
          stroke={isRefusalBlocked ? '#E66B4E' : '#8496D8'}
          strokeWidth="3"
          className="svg-flow-line"
        />
        {PIPELINE_STAGES.map((st) => {
          const cx = 20 + (760 * st.id) / 7;
          const passed = st.id <= activeIndex;
          return (
            <circle
              key={st.id}
              cx={cx}
              cy={14}
              r={st.id === activeIndex ? 6.5 : 4}
              fill={
                st.id >= 4 && scenario === 'refusal' && passed
                  ? '#E66B4E'
                  : passed
                    ? '#8496D8'
                    : 'var(--rule)'
              }
            />
          );
        })}
      </svg>

      {/* 8 Interactive Nodes */}
      <div className={styles.nodesRail}>
        {PIPELINE_STAGES.map((st) => {
          const Icon = st.icon;
          const isActive = activeIndex === st.id;
          const blocked = scenario === 'refusal' && st.id >= 4 && isActive;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setActiveIndex(st.id);
              }}
              className={`${styles.nodeCard} ${isActive ? styles.nodeCardActive : ''} ${
                blocked ? styles.nodeCardBlocked : ''
              }`}
            >
              <div className={styles.nodeHeader}>
                <span className={styles.nodeStep}>STAGE 0{st.id + 1}</span>
                <span className={styles.nodeIconWrap}>
                  <Icon size={16} strokeWidth={1.8} />
                </span>
              </div>
              <div className={styles.nodeTitle}>{st.title}</div>
              <div className={styles.nodeSub}>{st.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Interactive Node Detail Inspector */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${scenario}-${current.id}`}
          initial={reduced ? undefined : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.24 }}
          className={styles.inspectorGrid}
        >
          <div className={styles.inspectorPane}>
            <div className={styles.inspectorHeader}>
              <h4 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
                {scenario === 'grounded' ? current.groundedTitle : current.refusalTitle}
              </h4>
              <span
                className={`${styles.badgePill} ${isRefusalBlocked ? styles.badgeDanger : ''}`}
              >
                {scenario === 'grounded' ? current.groundedBadge : current.refusalBadge}
              </span>
            </div>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem', lineHeight: 1.6 }}>
              {scenario === 'grounded' ? current.groundedDetail : current.refusalDetail}
            </p>
            <div className={styles.fragList}>
              {frags.map((f) => (
                <div
                  key={f.code}
                  className={`${styles.fragItem} ${f.faded ? styles.fragItemMuted : ''}`}
                >
                  <div className={styles.fragMeta}>
                    <strong>{f.code}</strong>
                    <span>{f.score}</span>
                  </div>
                  <div className={styles.fragBody}>{f.text}</div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.inspectorPane}>
            <div className={styles.inspectorHeader}>
              <span className="mono-tag" style={{ color: 'var(--muted)' }}>
                Refusal Gate Telemetry
              </span>
              <span className="mono-tag" style={{ color: isRefusalBlocked ? '#E66B4E' : '#8496D8' }}>
                Score {(confidence * 100).toFixed(0)}% vs 25% Floor
              </span>
            </div>

            <div>
              <div className={styles.meterTrack}>
                <div
                  className={styles.meterFill}
                  style={{
                    width: `${Math.round(confidence * 100)}%`,
                    background:
                      confidence >= 0.25 ? '#8496D8' : '#E66B4E',
                  }}
                />
                <div className={styles.thresholdMarker} title="Minimum 0.25 Refusal Floor" />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.72rem',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--muted)',
                  marginTop: 6,
                }}
              >
                <span>0.00</span>
                <span>0.25 Statutory Floor</span>
                <span>1.00</span>
              </div>
            </div>

            <div
              style={{
                marginTop: 'auto',
                padding: '14px',
                borderRadius: 10,
                background: 'var(--surface-subtle)',
                border: '1px solid var(--rule)',
                fontSize: '0.84rem',
                lineHeight: 1.55,
              }}
            >
              <strong style={{ display: 'block', marginBottom: 4 }}>
                {isRefusalBlocked ? 'Why TaxSathi Refused:' : 'Why This Prevents Hallucination:'}
              </strong>
              <span style={{ color: 'var(--muted)' }}>
                {isRefusalBlocked
                  ? 'No retrieved CBIC clause exceeded the 0.25 floor, so generation stopped safely instead of fabricating tax sections.'
                  : 'Hybrid dense+lexical retrieval surfaces exact legal wording first, boosts active notifications (1.25x), and locks LLM output to verified sections.'}
              </span>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
