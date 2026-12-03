import { useMemo, useState } from 'react';
import { Calculator, ArrowRight, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import styles from './LiveGstSimulator.module.css';

const SLABS = [5, 12, 18, 28, 40] as const;

const GSTIN_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function verifyGstinMod36(raw: string): { valid: boolean; stateCode: string; reason: string } {
  const gstin = raw.trim().toUpperCase();
  const formatOk = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin);
  if (!formatOk) {
    return {
      valid: false,
      stateCode: gstin.slice(0, 2) || '--',
      reason: 'Expecting 15-char PAN-embedded GSTIN pattern (e.g. 27AAACA3849K1Z6).',
    };
  }

  // ISO 7064 Mod-36 checksum calculation for 15th character
  let factor = 2;
  let sum = 0;
  for (let i = 13; i >= 0; i--) {
    const codePoint = GSTIN_CHARSET.indexOf(gstin[i]);
    if (codePoint === -1) {
      return { valid: false, stateCode: gstin.slice(0, 2), reason: 'Invalid GSTIN character.' };
    }
    const digit = factor * codePoint;
    const quotient = Math.floor(digit / 36);
    const remainder = digit % 36;
    sum += quotient + remainder;
    factor = factor === 2 ? 1 : 2;
  }
  const checkIndex = (36 - (sum % 36)) % 36;
  const expected = GSTIN_CHARSET[checkIndex];
  const matches = expected === gstin[14];

  return {
    valid: matches,
    stateCode: gstin.slice(0, 2),
    reason: matches
      ? `ISO 7064 Mod-36 checksum "${expected}" verified · State code ${gstin.slice(0, 2)}.`
      : `Checksum mismatch: expected "${expected}" at position 15, got "${gstin[14]}".`,
  };
}

function formatINR(value: number) {
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function LiveGstSimulator() {
  const [amountStr, setAmountStr] = useState<string>('100000');
  const [rate, setRate] = useState<number>(18);
  const [isIgst, setIsIgst] = useState<boolean>(false);
  const [taxInclusive, setTaxInclusive] = useState<boolean>(false);
  const [gstinInput, setGstinInput] = useState<string>('27AAACA3849K1Z6');

  const calc = useMemo(() => {
    const parsed = Math.max(0, Number.parseFloat(amountStr) || 0);
    const taxable = taxInclusive ? parsed / (1 + rate / 100) : parsed;
    const totalTax = taxInclusive ? parsed - taxable : (parsed * rate) / 100;
    const totalInvoice = taxable + totalTax;
    const cgst = isIgst ? 0 : totalTax / 2;
    const sgst = isIgst ? 0 : totalTax / 2;
    const igst = isIgst ? totalTax : 0;
    const basePct = totalInvoice > 0 ? (taxable / totalInvoice) * 100 : 100;
    const taxPct = 100 - basePct;
    return { taxable, totalTax, totalInvoice, cgst, sgst, igst, basePct, taxPct };
  }, [amountStr, rate, isIgst, taxInclusive]);

  const gstinCheck = useMemo(() => verifyGstinMod36(gstinInput), [gstinInput]);

  return (
    <div className={styles.simShell}>
      <div className={styles.simCol}>
        <div className={styles.fieldGroup}>
          <label htmlFor="sim-amount" className={styles.fieldLabel}>
            <span>Invoice Amount (INR)</span>
            <span className="mono-tag" style={{ color: 'var(--accent)' }}>
              {taxInclusive ? 'Reverse Extraction' : 'Forward Computation'}
            </span>
          </label>
          <input
            id="sim-amount"
            type="number"
            min="0"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className={styles.amountInput}
          />
        </div>

        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>
            <span>Statutory GST Slab</span>
            <span className="mono-tag" style={{ color: 'var(--muted)' }}>
              Incl. 56th Council 40%
            </span>
          </span>
          <div className={styles.slabPills}>
            {SLABS.map((s) => (
              <button
                key={s}
                type="button"
                className={`${styles.slabBtn} ${rate === s ? styles.slabBtnActive : ''}`}
                onClick={() => setRate(s)}
              >
                {s}%
              </button>
            ))}
          </div>
        </div>

        <div className={styles.toggleRow}>
          <button
            type="button"
            className={`${styles.toggleChip} ${!isIgst ? styles.toggleChipActive : ''}`}
            onClick={() => setIsIgst(false)}
          >
            Intra-State (CGST + SGST)
          </button>
          <button
            type="button"
            className={`${styles.toggleChip} ${isIgst ? styles.toggleChipActive : ''}`}
            onClick={() => setIsIgst(true)}
          >
            Inter-State (IGST)
          </button>
        </div>

        <div className={styles.toggleRow}>
          <button
            type="button"
            className={`${styles.toggleChip} ${!taxInclusive ? styles.toggleChipActive : ''}`}
            onClick={() => setTaxInclusive(false)}
          >
            Exclusive of GST
          </button>
          <button
            type="button"
            className={`${styles.toggleChip} ${taxInclusive ? styles.toggleChipActive : ''}`}
            onClick={() => setTaxInclusive(true)}
          >
            Tax Inclusive
          </button>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="sim-gstin" className={styles.fieldLabel}>
            <span>Live ISO 7064 Mod-36 GSTIN Checksum</span>
          </label>
          <input
            id="sim-gstin"
            type="text"
            maxLength={15}
            value={gstinInput}
            onChange={(e) => setGstinInput(e.target.value.toUpperCase())}
            className={styles.amountInput}
            style={{ fontSize: '0.92rem' }}
          />
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.8rem',
              color: gstinCheck.valid ? 'var(--accent)' : 'var(--danger)',
            }}
          >
            {gstinCheck.valid ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
            <span>{gstinCheck.reason}</span>
          </div>
        </div>
      </div>

      <div className={styles.simCol}>
        <div className={styles.receiptCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono-tag" style={{ color: '#E9BB54' }}>
              <Calculator size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Tax Ledger Breakdown
            </span>
            <span className="mono-tag" style={{ color: 'rgba(244,237,226,0.72)' }}>
              {rate}% SLAB
            </span>
          </div>

          <div>
            <div style={{ fontSize: '0.8rem', color: 'rgba(244,237,226,0.72)' }}>
              Total Invoice Value
            </div>
            <div className={`${styles.receiptTotal} tabular`}>₹{formatINR(calc.totalInvoice)}</div>
          </div>

          <div>
            <div className={styles.splitTrack}>
              <div style={{ width: `${calc.basePct}%`, background: '#F4EDE2' }} />
              <div style={{ width: `${calc.taxPct}%`, background: '#8496D8' }} />
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.72rem',
                fontFamily: 'var(--font-mono)',
                color: 'rgba(244,237,226,0.78)',
                marginTop: 6,
              }}
            >
              <span>Taxable {calc.basePct.toFixed(1)}%</span>
              <span>GST {calc.taxPct.toFixed(1)}%</span>
            </div>
          </div>

          <div className={styles.receiptRows}>
            <div className={styles.receiptRow}>
              <span>Taxable Base Value</span>
              <strong>₹{formatINR(calc.taxable)}</strong>
            </div>
            {!isIgst ? (
              <>
                <div className={styles.receiptRow}>
                  <span>CGST ({rate / 2}%)</span>
                  <strong>₹{formatINR(calc.cgst)}</strong>
                </div>
                <div className={styles.receiptRow}>
                  <span>SGST ({rate / 2}%)</span>
                  <strong>₹{formatINR(calc.sgst)}</strong>
                </div>
              </>
            ) : (
              <div className={styles.receiptRow}>
                <span>IGST ({rate}%)</span>
                <strong>₹{formatINR(calc.igst)}</strong>
              </div>
            )}
            <div className={styles.receiptRow}>
              <span>Total Tax Liability</span>
              <strong style={{ color: '#E9BB54' }}>₹{formatINR(calc.totalTax)}</strong>
            </div>
          </div>

          <Link
            to="/register"
            style={{
              marginTop: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '12px 16px',
              borderRadius: 10,
              background: '#E66B4E',
              color: '#FCF9F4',
              fontWeight: 700,
              textDecoration: 'none',
              fontSize: '0.9rem',
            }}
          >
            Open Full 6-Engine GST Suite
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}
