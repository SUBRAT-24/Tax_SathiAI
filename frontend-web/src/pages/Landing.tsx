import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView } from 'framer-motion';
import { Menu, Printer, X } from 'lucide-react';
import { wakeBackend } from '../utils/api';
import {
  gazetteWipe,
  ledgerRowContainer,
  ledgerRowItem,
  legalStampIn,
} from '../animations/variants';

const HERO_SUBHEAD =
  'Ask complex GST questions across the CGST Act, Rules, Notifications, and your uploaded tax notices — powered by Hybrid Vector + BM25 retrieval, a strict >= 0.25 refusal gate, and 6 deterministic tax engines.';

const TICKER_TEXT =
  'CGST ACT 2017 · SECTION 16(2)(aa) · IGST ACT · RULE 42 · NOTIFICATION 09/2025 · 1,954 HSN CODES';

const STATUTORY_LEDGER_ROWS = [
  {
    statute: 'CGST ACT 2017',
    section: '§16(2)(aa)',
    status: 'ACTIVE',
    effective: '2021-07-01',
    alt: false,
  },
  {
    statute: 'CGST RULES 2017',
    section: 'RULE 42',
    status: 'ACTIVE',
    effective: '2017-07-01',
    alt: true,
  },
  {
    statute: 'NOTIF 09/2025',
    section: '56TH COUNCIL',
    status: 'ACTIVE',
    effective: '2025-09-22',
    alt: false,
  },
  {
    statute: 'IGST ACT 2017',
    section: '§12(8)',
    status: 'ACTIVE',
    effective: '2017-07-01',
    alt: true,
  },
  {
    statute: 'CGST ACT 2017',
    section: '§17(5)(a)',
    status: 'SUPERSEDED',
    effective: '2021-07-01',
    alt: false,
  },
];

const STORY_CHAPTERS = [
  {
    id: 0,
    num: '§ 01',
    tag: 'CHAPTER 01 · CANONICAL CORPUS',
    title: 'Grounded directly in official CBIC legislation',
    desc: 'Instead of training on internet tax blogs, TaxSathi indexes the CGST Act, IGST Act, CGST Rules, Council Notifications, and 1,954 HSN/SAC tariff schedules with effective dates.',
    codePreview:
      'SOURCE : CGST Act 2017 · Sec 16(2)(aa)\nSTATUS : Active (Inserted via Finance Act 2021)\nTARIFF : 1,954 HSN/SAC Codes Verified\nINDEX  : Dense Semantic + BM25 Statutory Tokens',
  },
  {
    id: 1,
    num: '§ 02',
    tag: 'CHAPTER 02 · HYBRID RETRIEVAL + RRF',
    title: 'Lexical precision meets statutory semantics',
    desc: 'Vector similarity locates legal concepts while BM25 matches exact section numbers, notification dates, and rule references. Reciprocal Rank Fusion applies a 1.25x recency boost and demotes superseded provisions (0.35x).',
    codePreview:
      'WEIGHT : 0.60 Semantic Vector + 0.40 BM25\nRECENCY: 1.25x Active Notifications (56th Council)\nDEMOTE : 0.35x Superseded Circulars\nRERANK : Cross-Encoder Clause Alignment',
  },
  {
    id: 2,
    num: '§ 03',
    tag: 'CHAPTER 03 · REFUSAL GATE (>= 0.25)',
    title: 'Zero guesswork when statutory evidence is absent',
    desc: 'Before an answer reaches your screen, the mandatory Refusal Gate verifies top retrieval confidence exceeds the 0.25 floor. Out-of-scope or unsupported queries trigger a clean, honest refusal.',
    codePreview:
      'FLOOR  : >= 0.25 Minimum Confidence\nCHECK  : Verified Passage Match Required\nAUDIT  : Citations Cross-Checked Against Retrieved IDs\nPOLICY : Deterministic Refusal (Zero Fabrications)',
  },
  {
    id: 3,
    num: '§ 04',
    tag: 'CHAPTER 04 · VAULT OVERLAY + 6 TOOLS',
    title: 'Private Notice Vault + Deterministic GST Math',
    desc: 'Upload GST Show-Cause Notices, ASMT-10 letters, or invoices into your isolated Vault (user_id scoped). Combine statutory answers with 6 deterministic calculators.',
    codePreview:
      'VAULT  : %PDF Magic Bytes + Prompt-Injection Filter\nSCOPE  : Per-User Partition (user_id Isolated)\nTOOLS  : Slab Calc · Rule 42 ITC · Sec 47/50 Late Fee\nGSTIN  : ISO 7064 Mod-36 Structural & Checksum Audit',
  },
];

interface PipelineStage {
  id: number;
  logText: string;
  refusalLogText: string;
  title: string;
  groundedTitle: string;
  groundedBadge: string;
  groundedDetail: string;
  groundedFrags: Array<{ code: string; score: string; text: string }>;
  refusalTitle: string;
  refusalBadge: string;
  refusalDetail: string;
  refusalFrags: Array<{ code: string; score: string; text: string }>;
  groundedConfidence: number;
  refusalConfidence: number;
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 0,
    logText: '> initializing statutory corpus...           ',
    refusalLogText: '> initializing statutory corpus...           ',
    title: 'Official CBIC Documents',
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
      },
    ],
    groundedConfidence: 0.94,
    refusalConfidence: 0.08,
  },
  {
    id: 1,
    logText: '> embedding query: "ITC on employee bus"     ',
    refusalLogText: '> embedding query: "US IRS 179 depreciation" ',
    title: 'Semantic Retrieval + BM25',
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
      },
    ],
    groundedConfidence: 0.89,
    refusalConfidence: 0.14,
  },
  {
    id: 2,
    logText: '> bm25 retrieval: §17(5)(a) match: 0.94      ',
    refusalLogText: '> bm25 retrieval: 0 exact section hits      ',
    title: 'Semantic + BM25 Match',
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
      },
    ],
    groundedConfidence: 0.91,
    refusalConfidence: 0.11,
  },
  {
    id: 3,
    logText: '> reciprocal rank fusion: recency 1.25x      ',
    refusalLogText: '> reciprocal rank fusion: score 0.11         ',
    title: 'Reciprocal Rank Fusion',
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
      },
    ],
    groundedConfidence: 0.93,
    refusalConfidence: 0.09,
  },
  {
    id: 4,
    logText: '> cross-encoder reranking...                 ',
    refusalLogText: '> cross-encoder reranking...                 ',
    title: 'Cross-Encoder Reranking',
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
    logText: '> refusal gate: score 0.93 >= 0.25 floor     ',
    refusalLogText: '> refusal gate: score 0.09 < 0.25 [BLOCKED]  ',
    title: 'Statutory Refusal Gate',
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
    logText: '> constrained llm synthesis...               ',
    refusalLogText: '> synthesis aborted: gate floor not met      ',
    title: 'Constrained LLM Synthesis',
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
    logText: '> citation verification...                   ',
    refusalLogText: '> refusal audit complete...                  ',
    title: 'Citation Verification',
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

const CAPABILITIES = [
  {
    symbol: '§',
    title: 'Temporal Law Governance',
    desc: 'Applies a 1.25x boost to latest CBIC circulars and 0.35x weight to superseded rules so repealed provisions do not override current law.',
  },
  {
    symbol: '◈',
    title: 'Mandatory Refusal Gate',
    desc: 'Enforces a strict >= 0.25 retrieval confidence gate and post-generation citation check before returning any statutory opinion.',
  },
  {
    symbol: '⊕',
    title: 'Private Taxpayer Vault',
    desc: 'Inspect ASMT-10 notices, SCNs, and tax invoices alongside CBIC law using PyMuPDF + OCR strictly isolated per user_id.',
  },
  {
    symbol: '※',
    title: '56th Council Date-Aware Math',
    desc: 'Deterministic rate switching including 22 Sep 2025 slab transitions (0%, 5%, 12%, 18%, 28%, 40%) without LLM arithmetic.',
  },
  {
    symbol: '⊞',
    title: 'Rule 42 ITC Reversal Engine',
    desc: 'Automates common credit attribution across taxable, exempt, and blocked supplies under CGST Rule 42 & Sec 17(5).',
  },
  {
    symbol: '⚖',
    title: '1,954 HSN & SAC Search',
    desc: 'Instant tariff code lookup with statutory descriptions, effective rates, and notification history.',
  },
];

const ENGINES_TOC = [
  {
    code: 'ENGINE 01',
    title: 'DATE-AWARE GST CALCULATOR',
    sectionRef: '§4.1',
    tag: 'CGST + SGST / IGST',
    desc: 'Forward & tax-inclusive computation with Cess and 56th Council effective-date logic.',
    endpoint: 'POST /api/v1/tools/gst-calculator',
    slabs: '0% · 5% · 12% · 18% · 28% · 40%',
  },
  {
    code: 'ENGINE 02',
    title: 'RULE 42 ITC ELIGIBILITY',
    sectionRef: '§4.2',
    tag: 'SEC 17(5) + RULE 42',
    desc: 'Evaluate blocked credits and monthly common-credit reversals with statutory reasoning.',
    endpoint: 'POST /api/v1/tools/itc-checker',
    slabs: 'T1–T4 · C2 · D1 = C2×(E/F) · D2 = 5%×C2',
  },
  {
    code: 'ENGINE 03',
    title: 'HSN & SAC MASTER FINDER',
    sectionRef: '§4.3',
    tag: '1,954 TARIFF CODES',
    desc: 'Search goods and services classifications across historical and latest notification dates.',
    endpoint: 'GET /api/v1/tools/hsn-search',
    slabs: 'Pre & Post 22 Sep 2025 Effective Schedules',
  },
  {
    code: 'ENGINE 04',
    title: 'LATE FEE & INTEREST ENGINE',
    sectionRef: '§4.4',
    tag: 'SEC 47 & SEC 50',
    desc: 'Calculate exact GSTR-3B / GSTR-1 late fees (incl. nil-return caps) and 18% p.a. interest.',
    endpoint: 'POST /api/v1/tools/late-fee-calculator',
    slabs: '₹50/day · ₹20/day Nil Cap · 18% p.a.',
  },
  {
    code: 'ENGINE 05',
    title: 'GSTIN MOD-36 VALIDATOR',
    sectionRef: '§4.5',
    tag: 'ISO 7064 CHECKSUM',
    desc: 'Validate state codes, embedded PAN structure, entity digit, and 15th character check digit.',
    endpoint: 'POST /api/v1/tools/validate-gstin',
    slabs: '15-Char PAN-Embedded Checksum Audit',
  },
  {
    code: 'ENGINE 06',
    title: 'RETURN FILING DUE DATES',
    sectionRef: '§4.6',
    tag: 'GSTR-1 · 3B · QRMP',
    desc: 'Check statutory monthly and quarterly compliance deadlines to avoid interest accrual.',
    endpoint: 'GET /api/v1/tools/due-dates',
    slabs: '11th · 13th · 20th · 22nd/24th Calendar',
  },
];

const SECURITY_ARTICLES = [
  {
    num: '1',
    title: 'Signed JWT + Refresh Rotation',
    desc: 'Bcrypt credential hashing paired with short-lived access tokens and silent refresh token renewal on authenticated API requests.',
  },
  {
    num: '2',
    title: 'Prompt-Injection Sanitization & %PDF Magic-Byte Check',
    desc: 'Uploaded ASMT-10 notices and SCN PDFs undergo binary %PDF header verification, PyMuPDF + OCR parsing, and instruction stripping isolated by user_id.',
  },
  {
    num: '3',
    title: 'Isolated Admin Governance & Audit Console',
    desc: 'Separate administrator credential scope monitors CBIC knowledge-base ingestion, activity telemetry, and system security controls without touching taxpayer vaults.',
  },
];

function MassiveCounter({
  start = 0,
  target,
  decimals = 0,
  padZero = false,
  suffix = '',
  prefix = '',
}: {
  start?: number;
  target: number;
  decimals?: number;
  padZero?: boolean;
  suffix?: string;
  prefix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 'some' });
  const [val, setVal] = useState(start);

  useEffect(() => {
    if (!inView) return;
    const duration = 1100;
    const t0 = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(start + (target - start) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setVal(target);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, start, target]);

  let formatted = val.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (padZero && Math.round(val) < 10 && decimals === 0) {
    formatted = `0${Math.round(val)}`;
  }

  return (
    <span ref={ref} className="tabular">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function Landing() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [typedLen, setTypedLen] = useState(0);

  const terminalRef = useRef<HTMLDivElement>(null);
  const terminalInView = useInView(terminalRef, { once: true, amount: 'some' });
  const [scenario, setScenario] = useState<'grounded' | 'refusal'>('grounded');
  const [visibleLines, setVisibleLines] = useState(PIPELINE_STAGES.length);
  const [activeStageIdx, setActiveStageIdx] = useState(3);
  const [autoTrace, setAutoTrace] = useState(true);

  const [hoveredEngineIdx, setHoveredEngineIdx] = useState<number>(0);
  const [selectedEngineIdx, setSelectedEngineIdx] = useState<number>(0);
  const engineDetailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    wakeBackend();
  }, []);

  useEffect(() => {
    let pos = 0;
    const timer = window.setInterval(() => {
      pos += 1;
      setTypedLen(pos);
      if (pos >= HERO_SUBHEAD.length) {
        window.clearInterval(timer);
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!terminalInView) return;
    setVisibleLines(1);
    let count = 1;
    const id = window.setInterval(() => {
      count += 1;
      setVisibleLines(count);
      if (count >= PIPELINE_STAGES.length) {
        window.clearInterval(id);
      }
    }, 60);
    return () => window.clearInterval(id);
  }, [terminalInView]);

  useEffect(() => {
    if (!autoTrace) return;
    const id = window.setInterval(() => {
      setActiveStageIdx((prev) => (prev + 1) % PIPELINE_STAGES.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [autoTrace]);

  const currentStage = PIPELINE_STAGES[activeStageIdx] ?? PIPELINE_STAGES[0];
  const isRefusalBlocked = scenario === 'refusal' && currentStage.id >= 4;
  const confidence =
    scenario === 'grounded' ? currentStage.groundedConfidence : currentStage.refusalConfidence;
  const frags = scenario === 'grounded' ? currentStage.groundedFrags : currentStage.refusalFrags;

  const filledMeter = Math.round(confidence * 16);
  const asciiConfidenceBar = `${'█'.repeat(filledMeter)}${'░'.repeat(16 - filledMeter)}`;

  const previewEngine = ENGINES_TOC[hoveredEngineIdx] ?? ENGINES_TOC[0];
  const activeEngine = ENGINES_TOC[selectedEngineIdx] ?? ENGINES_TOC[0];

  const handleEngineClick = (idx: number) => {
    setSelectedEngineIdx(idx);
    setHoveredEngineIdx(idx);
    engineDetailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="st-landing">
      {/* ─── 1. Pill Top Navigation Bar ─── */}
      <header className="st-navbar">
        <div className="st-navbar-inner">
          <Link to="/" className="st-brand">
            <span className="st-brand-rupee">₹</span>
            <span className="st-brand-text">TaxSathi</span>
            <span className="st-brand-pill-ai">AI</span>
          </Link>

          <nav className="st-nav-links" aria-label="Primary Navigation">
            <a href="#capabilities" className="st-nav-link">Capabilities</a>
            <a href="#architecture" className="st-nav-link">Live Demo</a>
            <a href="#tools" className="st-nav-link">GST Tools</a>
            <a href="#ledger" className="st-nav-link">Sources</a>
            <a href="#pricing" className="st-nav-link">Plans</a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Link to="/login" className="st-nav-link">
              Sign In
            </Link>
            <Link to="/register" className="st-nav-cta">
              Open Workspace
            </Link>
            <button
              type="button"
              className="st-mobile-btn"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            style={{
              marginTop: 8,
              background: '#FFFFFF',
              border: '1px solid #E3DED2',
              borderRadius: 16,
              padding: '14px 20px',
              boxShadow: '0 10px 28px rgba(20, 19, 15, 0.1)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <a href="#capabilities" className="st-nav-link" onClick={() => setMobileMenuOpen(false)}>Capabilities</a>
            <a href="#architecture" className="st-nav-link" onClick={() => setMobileMenuOpen(false)}>Live Demo</a>
            <a href="#tools" className="st-nav-link" onClick={() => setMobileMenuOpen(false)}>GST Tools</a>
            <a href="#ledger" className="st-nav-link" onClick={() => setMobileMenuOpen(false)}>Sources</a>
            <a href="#pricing" className="st-nav-link" onClick={() => setMobileMenuOpen(false)}>Plans</a>
            <Link to="/login" className="st-nav-link" onClick={() => setMobileMenuOpen(false)}>Sign In</Link>
          </div>
        )}
      </header>

      {/* ─── 2. Hero Front Page ─── */}
      <div className="st-dateline">
        <div className="st-wrap st-dateline-inner">
          <span>STATUTORY INTELLIGENCE PLATFORM · CBIC VERIFIED · GST COUNCIL 56TH MEETING</span>
          <span>GAZETTE EDITION · ZERO HALLUCINATION PROTOCOL</span>
        </div>
      </div>

      <section className="st-hero">
        <div className="st-wrap">
          <div className="st-watermark-cbic" aria-hidden="true">
            CBIC
          </div>
          <div className="st-hero-cols" style={{ position: 'relative', zIndex: 2 }}>
            <div>
              <h1 className="st-hero-title">
                Statutory GST Intelligence,
                <span className="st-hero-title-verified">Verified to the Section.</span>
              </h1>

              <hr className="st-accent-rule" />

              <p className="st-hero-typewriter">
                {HERO_SUBHEAD.slice(0, typedLen)}
                {typedLen < HERO_SUBHEAD.length && <span className="st-cli-cursor">█</span>}
              </p>

              <div className="st-hero-btns">
                <Link to="/register" className="st-btn-emerald">
                  Launch Compliance Workspace →
                </Link>
                <a href="#architecture" className="st-btn-paper">
                  Explore 8-Stage RAG Flow
                </a>
              </div>
            </div>

            <aside className="st-gazette-box" aria-label="Official Statutory Excerpt">
              <div className="st-diagonal-ribbon">CBIC VERIFIED</div>

              <div className="st-gazette-head">
                <div>
                  <div className="st-label-upper" style={{ color: '#0F5C4D', marginBottom: 4 }}>
                    THE GAZETTE OF INDIA · EXTRAORDINARY
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-subhead)',
                      fontWeight: 700,
                      fontSize: '0.96rem',
                      letterSpacing: '0.04em',
                      color: '#14130F',
                    }}
                  >
                    GOVERNMENT OF INDIA — MINISTRY OF FINANCE
                  </div>
                  <div className="st-label-upper" style={{ color: '#6B675C', marginTop: 2 }}>
                    DEPARTMENT OF REVENUE · CBIC STATUTORY DESK
                  </div>
                </div>
                <div className="st-gov-seal">
                  CBIC
                  <br />
                  STATUTE
                  <br />
                  REGISTRY
                </div>
              </div>

              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '13px',
                  lineHeight: 1.72,
                  color: '#14130F',
                  paddingBottom: 52,
                }}
              >
                <div><strong>DOCKET NO.</strong> : GST/CBIC/17(5)/SAC-998314</div>
                <div><strong>AUTHORITY</strong> : CGST ACT 2017 · SEC 16(2)(aa) &amp; 17(5)(a)</div>
                <div><strong>NOTIF. REF</strong>: 11/2017-CT(R) · 56TH COUNCIL SLAB LOCK</div>
                <div><strong>RRF WEIGHT</strong>: 0.60 VECTOR + 0.40 BM25 (1.25x RECENCY)</div>
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed #D6D1C2' }}>
                  "Input tax credit on motor vehicles (&gt;13 seating capacity) or software consulting under SAC 998314 (18% GST) verified directly against retrieved statutory text."
                </div>
              </div>

              <div className="st-verified-stamp">VERIFIED ✓</div>
            </aside>
          </div>
        </div>
      </section>

      {/* ─── Bold 5-Stat Strip ─── */}
      <section className="st-massive-stats" aria-label="Platform Statutory Metrics">
        <div className="st-wrap">
          <div className="st-massive-grid">
            <div className="st-massive-cell">
              <div className="st-massive-num">
                <MassiveCounter target={1954} />
              </div>
              <div className="st-massive-label">HSN CODES INDEXED</div>
            </div>
            <div className="st-massive-cell">
              <div className="st-massive-num">
                <MassiveCounter target={6} padZero />
              </div>
              <div className="st-massive-label">DETERMINISTIC ENGINES</div>
            </div>
            <div className="st-massive-cell">
              <div className="st-massive-num" style={{ color: '#B4541A' }}>
                <MassiveCounter target={0.25} decimals={2} />
              </div>
              <div className="st-massive-label">REFUSAL GATE FLOOR</div>
            </div>
            <div className="st-massive-cell">
              <div className="st-massive-num">100%</div>
              <div className="st-massive-label">USER_ID VAULT ISOLATION</div>
            </div>
            <div className="st-massive-cell">
              <div className="st-massive-num" style={{ color: '#0F5C4D' }}>
                75
              </div>
              <div className="st-massive-label" style={{ color: '#0F5C4D' }}>
                TESTS PASSED · VERIFIED
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Deep Forest Ticker ─── */}
      <div className="st-ticker-bar" aria-label="Verified CBIC Statutes Ticker">
        <div className="st-ticker-track">
          {[0, 1, 2, 3].map((idx) => (
            <span key={idx} className="st-ticker-item" aria-hidden={idx > 0}>
              {TICKER_TEXT} ·
            </span>
          ))}
        </div>
      </div>

      {/* Section Label Bar */}
      <div id="ledger" className="st-section-bar">
        <div className="st-wrap st-section-bar-inner">
          <span>■ STATUTORY CORPUS INDEX · LAST UPDATED: 22 SEP 2025</span>
          <span>FINANCIAL &amp; LEGISLATIVE LEDGER</span>
        </div>
      </div>

      {/* ─── The Statutory Ledger ─── */}
      <section className="st-ledger-section" aria-label="The Statutory Ledger">
        <div className="st-wrap">
          <motion.div
            className="st-ledger-table"
            variants={ledgerRowContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
          >
            {STATUTORY_LEDGER_ROWS.map((row) => (
              <motion.div
                key={`${row.statute}-${row.section}`}
                variants={ledgerRowItem}
                className={`st-ledger-row ${row.alt ? 'st-ledger-row-alt' : 'st-ledger-row-paper'}`}
              >
                <span>{row.statute}</span>
                <span>{row.section}</span>
                <span
                  style={{
                    color: row.status === 'ACTIVE' ? '#0F5C4D' : '#B4541A',
                  }}
                >
                  {row.status}
                </span>
                <span style={{ textAlign: 'right', color: '#6B675C' }}>{row.effective}</span>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <div className="st-divider-soft" />

      {/* ─── Four Checkpoints ─── */}
      <div id="story" className="st-section-bar">
        <div className="st-wrap st-section-bar-inner">
          <span>■ SECTION I — FOUR STATUTORY RETRIEVAL CHECKPOINTS</span>
          <span>SCROLL STORYTELLING · ARCHITECTURE DEEP DIVE</span>
        </div>
      </div>

      <section aria-label="Four Statutory Checkpoints">
        {STORY_CHAPTERS.map((chap, idx) => (
          <motion.div
            key={chap.id}
            variants={legalStampIn}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            className={`st-checkpoint-row ${idx % 2 === 1 ? 'st-checkpoint-bg-alt' : ''}`}
          >
            <div className="st-wrap">
              <div className="st-checkpoint-grid">
                <div>
                  <div className="st-checkpoint-num">{chap.num}</div>
                  <div className="st-label-upper" style={{ color: '#0F5C4D', marginTop: 8 }}>
                    {chap.tag}
                  </div>
                </div>

                <div className="st-checkpoint-card">
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.55rem',
                      fontWeight: 700,
                      marginBottom: 10,
                    }}
                  >
                    {chap.title}
                  </h3>
                  <p style={{ fontSize: '0.96rem', lineHeight: 1.65, color: '#52504A', marginBottom: 16 }}>
                    {chap.desc}
                  </p>
                  <pre
                    style={{
                      background: '#FAF8F4',
                      border: '1px solid #E3DED2',
                      borderRadius: 10,
                      padding: '12px 14px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '13px',
                      lineHeight: 1.65,
                      color: '#14130F',
                      overflowX: 'auto',
                    }}
                  >
                    {chap.codePreview}
                  </pre>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </section>

      {/* ─── Deep Forest Terminal RAG Simulator ─── */}
      <section id="architecture" ref={terminalRef} className="st-terminal-full">
        <div className="st-wrap">
          <div className="st-terminal-window">
            <div className="st-terminal-topbar">
              <div className="st-traffic-lights">
                <span className="st-traffic-dot" style={{ background: '#FF5F56' }} />
                <span className="st-traffic-dot" style={{ background: '#FFBD2E' }} />
                <span className="st-traffic-dot" style={{ background: '#27C93F' }} />
              </div>

              <span style={{ color: '#F6F3EC', fontSize: '13px', fontWeight: 700 }}>
                taxsathi-rag.py · cbic-verified
              </span>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    setScenario('grounded');
                    setActiveStageIdx(3);
                  }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    border: '1px solid #4ADE80',
                    background: scenario === 'grounded' ? '#4ADE80' : 'transparent',
                    color: scenario === 'grounded' ? '#061713' : '#4ADE80',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  GROUNDED
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScenario('refusal');
                    setActiveStageIdx(5);
                  }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    border: '1px solid #FB923C',
                    background: scenario === 'refusal' ? '#FB923C' : 'transparent',
                    color: scenario === 'refusal' ? '#061713' : '#FB923C',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  REFUSAL TEST
                </button>
                <button
                  type="button"
                  onClick={() => setAutoTrace((v) => !v)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.2)',
                    background: 'transparent',
                    color: '#F6F3EC',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                  }}
                >
                  {autoTrace ? 'PAUSE' : 'RESUME'}
                </button>
              </div>
            </div>

            <div style={{ padding: '22px' }}>
              <div>
                {PIPELINE_STAGES.slice(0, visibleLines).map((st) => {
                  const isActive = st.id === activeStageIdx;
                  const isDone = st.id < activeStageIdx;
                  const stateLabel = isActive
                    ? isRefusalBlocked
                      ? '[BLOCKED]'
                      : '[ACTIVE]'
                    : isDone
                      ? '[DONE] ✓'
                      : '[PENDING]';

                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setAutoTrace(false);
                        setActiveStageIdx(st.id);
                      }}
                      className="st-terminal-log-row"
                      style={{
                        color: isActive
                          ? isRefusalBlocked
                            ? '#FB923C'
                            : '#4ADE80'
                          : isDone
                            ? '#86EFAC'
                            : 'rgba(167, 243, 208, 0.42)',
                        borderLeftColor: isActive ? '#4ADE80' : 'transparent',
                      }}
                    >
                      <span>
                        {scenario === 'grounded' ? st.logText : st.refusalLogText}
                        {isActive && <span className="st-cli-cursor">█</span>}
                      </span>
                      <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{stateLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="st-terminal-split">
                <div
                  style={{
                    padding: '14px',
                    borderRadius: 10,
                    border: '1px solid rgba(74, 222, 128, 0.2)',
                    background: '#08201A',
                  }}
                >
                  <div style={{ color: '#86EFAC', fontSize: '11px', marginBottom: 6 }}>
                    // RETRIEVED STATUTORY CHUNK · {currentStage.title.toUpperCase()}
                  </div>
                  <div style={{ color: '#4ADE80', fontWeight: 700, marginBottom: 6 }}>
                    {scenario === 'grounded' ? currentStage.groundedTitle : currentStage.refusalTitle}
                  </div>
                  {frags.map((f) => (
                    <div key={f.code} style={{ fontSize: '13px', color: '#ECFDF5', lineHeight: 1.6 }}>
                      <strong>[{f.code}]</strong> ({f.score}) — {f.text}
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    padding: '14px',
                    borderRadius: 10,
                    border: '1px solid rgba(74, 222, 128, 0.2)',
                    background: '#08201A',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ color: '#86EFAC', fontSize: '11px' }}>
                    // CONFIDENCE &amp; REFUSAL GATE TELEMETRY
                  </div>
                  <div
                    style={{
                      fontSize: '15px',
                      fontWeight: 700,
                      color: isRefusalBlocked ? '#FB923C' : '#4ADE80',
                      wordBreak: 'break-all',
                    }}
                  >
                    {asciiConfidenceBar} {confidence.toFixed(2)} CONFIDENCE
                  </div>
                  <div style={{ fontSize: '12px', color: '#D1FAE5' }}>
                    {scenario === 'grounded' ? currentStage.groundedDetail : currentStage.refusalDetail}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Capabilities Grid ─── */}
      <div id="capabilities" className="st-section-bar">
        <div className="st-wrap st-section-bar-inner">
          <span>■ SECTION III — CORE STATUTORY CAPABILITIES</span>
          <span>CHARTERED ACCOUNTANTS · CFOS · TAX PRACTITIONERS</span>
        </div>
      </div>

      <section className="st-news-section">
        <div className="st-wrap">
          <div style={{ marginBottom: 26 }}>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.9rem, 3.4vw, 2.75rem)',
                fontWeight: 700,
              }}
            >
              Engineered for Chartered Accountants, CFOs &amp; Tax Practitioners.
            </h2>
          </div>

          <motion.div
            variants={gazetteWipe}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 'some' }}
            className="st-news-grid"
          >
            {CAPABILITIES.map((cap) => (
              <div key={cap.title} className="st-news-col">
                <div className="st-news-symbol">{cap.symbol}</div>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', fontWeight: 700 }}>
                  {cap.title}
                </h3>
                <p style={{ fontSize: '0.94rem', lineHeight: 1.6, color: '#52504A' }}>
                  {cap.desc}
                </p>
                <Link
                  to="/register"
                  style={{
                    marginTop: 'auto',
                    paddingTop: 10,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '12px',
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    color: '#0F5C4D',
                  }}
                >
                  → READ MORE
                </Link>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      <div className="st-divider-soft" />

      {/* ─── 6 Engines Index + Live Preview ─── */}
      <div id="tools" className="st-section-bar">
        <div className="st-wrap st-section-bar-inner">
          <span>■ SECTION IV — DETERMINISTIC TAX ENGINES INDEX</span>
          <span>STATUTORY SCHEDULE · §4.1 TO §4.6</span>
        </div>
      </div>

      <section className="st-news-section">
        <div className="st-wrap">
          <div style={{ marginBottom: 24 }}>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.9rem, 3.2vw, 2.6rem)',
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              Tax arithmetic runs in deterministic Python — never probability.
            </h2>
            <p style={{ color: '#6B675C', fontSize: '0.98rem' }}>
              Hover any row to inspect the engine specification; click to jump to its computation form.
            </p>
          </div>

          <div className="st-toc-split">
            <div className="st-toc-list" role="tablist" aria-label="6 Statutory Engines Index">
              {ENGINES_TOC.map((eng, idx) => (
                <button
                  key={eng.code}
                  type="button"
                  role="tab"
                  aria-selected={selectedEngineIdx === idx}
                  onMouseEnter={() => setHoveredEngineIdx(idx)}
                  onFocus={() => setHoveredEngineIdx(idx)}
                  onClick={() => handleEngineClick(idx)}
                  className={`st-toc-row ${selectedEngineIdx === idx ? 'st-toc-row-active' : ''}`}
                >
                  <span>
                    {eng.code} — {eng.title}
                  </span>
                  <span className="st-toc-dots" aria-hidden="true" />
                  <span className="st-toc-section-ref">{eng.sectionRef}</span>
                </button>
              ))}
            </div>

            <div className="st-toc-preview">
              <div className="st-label-upper" style={{ color: '#0F5C4D', marginBottom: 6 }}>
                INDEX PREVIEW · {previewEngine.sectionRef}
              </div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 700, marginBottom: 10 }}>
                {previewEngine.title}
              </h3>
              <p style={{ fontSize: '0.92rem', lineHeight: 1.6, color: '#52504A', marginBottom: 14 }}>
                {previewEngine.desc}
              </p>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '12px',
                  padding: '8px 10px',
                  background: '#FAF8F4',
                  border: '1px solid #E3DED2',
                  borderRadius: 8,
                  marginBottom: 14,
                }}
              >
                RULE: {previewEngine.slabs}
              </div>
              <Link to="/login" className="st-btn-emerald" style={{ width: '100%', justifyContent: 'center' }}>
                Open Engine →
              </Link>
            </div>
          </div>

          <div ref={engineDetailRef} className="st-gov-form">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="st-label-upper" style={{ color: '#0F5C4D' }}>
                  SELECTED COMPUTATION SCHEDULE · {activeEngine.code} ({activeEngine.sectionRef})
                </div>
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', fontWeight: 700, marginTop: 4 }}>
                  {activeEngine.title}
                </h3>
              </div>
              <Link to="/login" className="st-btn-emerald">
                Launch {activeEngine.sectionRef} →
              </Link>
            </div>

            <div className="st-form-grid">
              <div className="st-form-cell">
                <div className="st-label-upper" style={{ color: '#6B675C', marginBottom: 4 }}>
                  STATUTORY TAG
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px' }}>
                  {activeEngine.tag}
                </div>
              </div>
              <div className="st-form-cell">
                <div className="st-label-upper" style={{ color: '#6B675C', marginBottom: 4 }}>
                  API ROUTE SCHEDULE
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px' }}>
                  {activeEngine.endpoint}
                </div>
              </div>
              <div className="st-form-cell">
                <div className="st-label-upper" style={{ color: '#6B675C', marginBottom: 4 }}>
                  STATUTORY RULE MATRIX
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px', color: '#0F5C4D' }}>
                  {activeEngine.slabs}
                </div>
              </div>
            </div>
            <p style={{ fontSize: '0.96rem', lineHeight: 1.65, color: '#52504A' }}>{activeEngine.desc}</p>
          </div>
        </div>
      </section>

      {/* ─── Security Editorial Section ─── */}
      <section id="security" className="st-news-section" style={{ paddingTop: 12 }}>
        <div className="st-wrap">
          <div style={{ marginBottom: 20 }}>
            <div className="st-label-upper" style={{ color: '#0F5C4D', marginBottom: 6 }}>
              SPECIAL AUDIT REPORT · TAXSATHI STATUTORY DESK
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2rem, 4vw, 3.2rem)',
                fontWeight: 900,
                lineHeight: 1.08,
                marginBottom: 8,
              }}
            >
              ZERO DATA BREACH ARCHITECTURE
            </h2>
            <div className="st-label-upper" style={{ color: '#6B675C' }}>
              By TaxSathi Engineering · Nov 2026
            </div>
          </div>

          <div className="st-article-grid">
            <div className="st-article-col-left">
              <p style={{ fontSize: '1rem', lineHeight: 1.7, color: '#14130F' }}>
                Enterprise GST advisories handle live ASMT-10 notices, supplier reconciliations, and
                show-cause PDFs. TaxSathi isolates every uploaded taxpayer record strictly behind
                signed JWT sessions and per-user vector namespace filters so confidential filings
                never cross tenant boundaries.
              </p>

              <blockquote className="st-pull-quote">
                “Uploaded taxpayer PDFs undergo binary %PDF magic-byte verification and strict
                user_id tenant isolation before a single token enters retrieval.”
              </blockquote>

              <p style={{ fontSize: '0.96rem', lineHeight: 1.7, color: '#6B675C' }}>
                Combined with bcrypt credential hashing, silent refresh rotation, and separated Admin
                audit controls, statutory research remains verifiable without sacrificing confidentiality.
              </p>

              <div style={{ marginTop: 'auto' }}>
                <Link to="/register" className="st-btn-paper">
                  Upload to Private Vault →
                </Link>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {SECURITY_ARTICLES.map((sec) => (
                <div key={sec.num} className="st-dropcap-item">
                  <div className="st-dropcap-num">{sec.num}</div>
                  <div>
                    <h3
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '1.25rem',
                        fontWeight: 700,
                        marginBottom: 6,
                      }}
                    >
                      {sec.title}
                    </h3>
                    <p style={{ fontSize: '0.93rem', lineHeight: 1.6, color: '#52504A' }}>
                      {sec.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Pricing Section ─── */}
      <div id="pricing" className="st-section-bar">
        <div className="st-wrap st-section-bar-inner">
          <span>■ SECTION V — WORKSPACE &amp; ENTERPRISE ACCESS SCHEDULE</span>
          <span>TRANSPARENT PLANS</span>
        </div>
      </div>

      <section className="st-news-section">
        <div className="st-wrap st-dual-grid">
          <div className="st-ledger-card">
            <div className="st-label-upper" style={{ color: '#0F5C4D' }}>
              PRACTITIONER ACCESS · ₹0
            </div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.7rem', fontWeight: 700 }}>
              Free Workspace · ₹0
            </h3>
            <p style={{ fontSize: '0.94rem', lineHeight: 1.6, color: '#52504A' }}>
              Full access to grounded CBIC AI Q&amp;A, the 6 deterministic GST engines, 1,954+ HSN/SAC
              tariff search, and personal Document Vault.
            </p>
            <div style={{ marginTop: 'auto' }}>
              <Link to="/register" className="st-btn-paper">
                Create Free Account →
              </Link>
            </div>
          </div>

          <div className="st-ledger-card st-ledger-card-featured">
            <div className="st-label-upper" style={{ color: '#86EFAC' }}>
              CA FIRM &amp; ENTERPRISE READY
            </div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.7rem', fontWeight: 700, color: '#FFFFFF' }}>
              Dedicated Deployment
            </h3>
            <p style={{ fontSize: '0.94rem', lineHeight: 1.6, color: 'rgba(246, 243, 236, 0.85)' }}>
              Custom Knowledge Base &amp; Tribunal Circular uploads, dedicated Admin Governance &amp;
              Activity Tracker, and self-hosted PostgreSQL + Redis + Chroma deployment.
            </p>
            <div style={{ marginTop: 'auto' }}>
              <Link to="/login" className="st-btn-paper">
                Sign In to Workspace →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 4-Column Editorial Footer ─── */}
      <footer className="st-footer">
        <div className="st-wrap st-footer-grid">
          <div className="st-footer-col">
            <div className="st-brand">
              <span className="st-brand-rupee">₹</span>
              <span className="st-brand-text">TaxSathi</span>
              <span className="st-brand-pill-ai">AI</span>
            </div>
            <div className="st-label-upper" style={{ color: '#6B675C', marginTop: 6 }}>
              © 2026 TAXSATHI AI · ALL STATUTORY REFERENCES CBIC VERIFIED
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              style={{
                marginTop: 8,
                alignSelf: 'flex-start',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 12px',
                border: '1px solid #E3DED2',
                borderRadius: 999,
                background: '#FFFFFF',
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                fontWeight: 700,
                color: '#14130F',
              }}
            >
              <Printer size={13} />
              <span>PRINT THIS PAGE</span>
            </button>
          </div>

          <div className="st-footer-col">
            <div className="st-label-upper" style={{ color: '#0F5C4D' }}>WORKSPACE INDEX</div>
            <Link to="/chat" className="st-nav-link">Statutory Chat</Link>
            <Link to="/dashboard" className="st-nav-link">Compliance Ledger</Link>
            <Link to="/tools" className="st-nav-link">6 GST Engines</Link>
            <Link to="/documents" className="st-nav-link">Document Vault</Link>
          </div>

          <div className="st-footer-col">
            <div className="st-label-upper" style={{ color: '#0F5C4D' }}>PORTAL ACCESS</div>
            <Link to="/login" className="st-nav-link">User Sign In</Link>
            <Link to="/register" className="st-nav-link">Create Account</Link>
            <Link to="/admin/login" className="st-nav-link">Admin Control Console</Link>
          </div>

          <div className="st-footer-col">
            <div className="st-label-upper" style={{ color: '#0F5C4D' }}>STATUTORY NOTICE</div>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', lineHeight: 1.55, color: '#6B675C' }}>
              PUBLISHED IN ACCORDANCE WITH CBIC CGST/IGST NOTIFICATIONS. STATUTORY OUTPUTS ARE GROUNDED SOLELY IN INDEXED GAZETTE TEXTS; CONSULT A PRACTICING CHARTERED ACCOUNTANT BEFORE APPELLATE FILINGS UNDER MINISTRY OF FINANCE JURISDICTION.
            </p>
            <div className="st-label-upper" style={{ marginTop: 'auto', fontSize: '10px', color: '#6B675C' }}>
              Page 1 of 1 · TaxSathi AI · CBIC Statutory Platform
            </div>
          </div>
        </div>
      </footer>

      {/* Fixed Bottom Live Status Bar */}
      <div className="st-fixed-statusbar" role="status" aria-live="off">
        <span>
          <span className="st-status-dot" aria-hidden="true" />
          CBIC STATUTORY ENGINE · LIVE · 1,954 CODES INDEXED · REFUSAL GATE ACTIVE
        </span>
        <span>Page 1 of 1 · TaxSathi AI · CBIC Statutory Platform</span>
      </div>
    </div>
  );
}

export default Landing;
