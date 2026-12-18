import type { ScholarlyFigureKey } from '@/core/types';

export function ScholarlyFigure({ figureKey }: { readonly figureKey: ScholarlyFigureKey }) {
  if (figureKey === 'raft-election') {
    return (
      <svg
        viewBox="0 0 460 175"
        className="w-full max-w-[460px] h-auto"
        role="img"
        aria-label="Raft server role and term transition automaton"
      >
        <defs>
          <marker id="syk-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--syk-accent)" />
          </marker>
          <marker id="syk-arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--syk-muted)" />
          </marker>
        </defs>
        <rect x="20" y="64" width="106" height="44" rx="8" fill="var(--syk-surface-subtle)" stroke="var(--syk-border-strong)" strokeWidth="1.5" />
        <text x="73" y="90" textAnchor="middle" fill="var(--syk-text)" fontSize="12" fontWeight="600">Follower</text>

        <rect x="176" y="64" width="108" height="44" rx="8" fill="var(--syk-accent-soft)" stroke="var(--syk-accent)" strokeWidth="1.8" />
        <text x="230" y="90" textAnchor="middle" fill="var(--syk-text)" fontSize="12" fontWeight="600">Candidate</text>

        <rect x="336" y="64" width="104" height="44" rx="8" fill="var(--syk-surface-subtle)" stroke="#10b981" strokeWidth="1.8" />
        <text x="388" y="90" textAnchor="middle" fill="var(--syk-text)" fontSize="12" fontWeight="600">Leader</text>

        <path d="M 126 78 L 172 78" stroke="var(--syk-accent)" strokeWidth="1.6" markerEnd="url(#syk-arrow)" />
        <text x="149" y="60" textAnchor="middle" fill="var(--syk-muted)" fontSize="9.5">timeout</text>

        <path d="M 284 78 L 332 78" stroke="var(--syk-accent)" strokeWidth="1.6" markerEnd="url(#syk-arrow)" />
        <text x="308" y="60" textAnchor="middle" fill="var(--syk-muted)" fontSize="9.5">|Q| &gt; N/2</text>

        <path d="M 212 64 C 204 28, 256 28, 248 64" fill="none" stroke="var(--syk-muted)" strokeWidth="1.3" strokeDasharray="3 2" markerEnd="url(#syk-arrow-muted)" />
        <text x="230" y="24" textAnchor="middle" fill="var(--syk-muted)" fontSize="9.5">split vote → new term</text>

        <path d="M 388 108 C 388 152, 73 152, 73 112" fill="none" stroke="var(--syk-muted)" strokeWidth="1.4" markerEnd="url(#syk-arrow-muted)" />
        <text x="230" y="158" textAnchor="middle" fill="var(--syk-muted)" fontSize="9.5">discovers server with higher currentTerm</text>

        <path d="M 176 96 L 130 96" stroke="var(--syk-muted)" strokeWidth="1.3" markerEnd="url(#syk-arrow-muted)" />
        <text x="152" y="114" textAnchor="middle" fill="var(--syk-muted)" fontSize="9">new leader</text>
      </svg>
    );
  }

  if (figureKey === 'attention-matrix') {
    const tokens = ['t1', 't2', 't3', 't4', 't5'];
    const weights = [
      [0.95, 0, 0, 0, 0],
      [0.38, 0.62, 0, 0, 0],
      [0.18, 0.44, 0.38, 0, 0],
      [0.1, 0.22, 0.36, 0.32, 0],
      [0.08, 0.14, 0.24, 0.28, 0.26],
    ];
    return (
      <svg
        viewBox="0 0 420 175"
        className="w-full max-w-[420px] h-auto"
        role="img"
        aria-label="Causal scaled dot-product attention matrix"
      >
        <text x="16" y="20" fill="var(--syk-muted)" fontSize="10" fontWeight="600">
          Causal Attention Weights A_ij = softmax(q_i · k_j / √d_k)
        </text>
        {tokens.map((tok, col) => (
          <text key={`c-${tok}`} x={66 + col * 36} y="40" textAnchor="middle" fill="var(--syk-muted)" fontSize="10">
            {tok}
          </text>
        ))}
        {weights.map((row, r) => (
          <g key={tokens[r]}>
            <text x="34" y={62 + r * 22} textAnchor="middle" fill="var(--syk-muted)" fontSize="10">
              {tokens[r]}
            </text>
            {row.map((val, c) => (
              <g key={`${r}-${c}`}>
                <rect
                  x={49 + c * 36}
                  y={47 + r * 22}
                  width="32"
                  height="19"
                  rx="3"
                  fill={val > 0 ? 'var(--syk-accent)' : 'var(--syk-surface-subtle)'}
                  fillOpacity={val > 0 ? 0.18 + val * 0.72 : 0.45}
                  stroke="var(--syk-border)"
                  strokeWidth="0.8"
                />
                <text
                  x={65 + c * 36}
                  y={60 + r * 22}
                  textAnchor="middle"
                  fill={val > 0 ? 'var(--syk-text)' : 'var(--syk-muted)'}
                  fontSize="9"
                >
                  {val > 0 ? val.toFixed(2) : '-∞'}
                </text>
              </g>
            ))}
          </g>
        ))}
        <rect x="248" y="48" width="154" height="106" rx="8" fill="var(--syk-math-bg)" stroke="var(--syk-border-strong)" strokeWidth="1.2" />
        <text x="325" y="70" textAnchor="middle" fill="var(--syk-accent)" fontSize="10.5" fontWeight="600">RoPE Phase Shift</text>
        <circle cx="325" cy="110" r="28" fill="none" stroke="var(--syk-border-strong)" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="325" y1="110" x2="348" y2="96" stroke="#3b82f6" strokeWidth="2" />
        <line x1="325" y1="110" x2="340" y2="132" stroke="var(--syk-accent)" strokeWidth="2" />
        <text x="354" y="94" fill="#3b82f6" fontSize="9">R_m q</text>
        <text x="344" y="139" fill="var(--syk-accent)" fontSize="9">R_n k</text>
        <text x="275" y="148" fill="var(--syk-muted)" fontSize="8.8">Δθ = (n - m)θ_j</text>
      </svg>
    );
  }

  if (figureKey === 'crdt-lattice') {
    return (
      <svg
        viewBox="0 0 420 175"
        className="w-full max-w-[420px] h-auto"
        role="img"
        aria-label="Join-semilattice Hasse diagram showing Strong Eventual Consistency"
      >
        <line x1="210" y1="142" x2="120" y2="92" stroke="var(--syk-border-strong)" strokeWidth="1.8" />
        <line x1="210" y1="142" x2="300" y2="92" stroke="var(--syk-border-strong)" strokeWidth="1.8" />
        <line x1="120" y1="92" x2="210" y2="38" stroke="var(--syk-accent)" strokeWidth="2" />
        <line x1="300" y1="92" x2="210" y2="38" stroke="var(--syk-accent)" strokeWidth="2" />

        <rect x="164" y="16" width="92" height="32" rx="8" fill="var(--syk-accent-soft)" stroke="var(--syk-accent)" strokeWidth="1.8" />
        <text x="210" y="36" textAnchor="middle" fill="var(--syk-text)" fontSize="11.5" fontWeight="600">{'{a, b} = a ⊔ b'}</text>

        <rect x="76" y="76" width="88" height="30" rx="8" fill="var(--syk-surface-subtle)" stroke="var(--syk-border-strong)" strokeWidth="1.4" />
        <text x="120" y="95" textAnchor="middle" fill="var(--syk-text)" fontSize="11">Replica A: {'{a}'}</text>

        <rect x="256" y="76" width="88" height="30" rx="8" fill="var(--syk-surface-subtle)" stroke="var(--syk-border-strong)" strokeWidth="1.4" />
        <text x="300" y="95" textAnchor="middle" fill="var(--syk-text)" fontSize="11">Replica B: {'{b}'}</text>

        <rect x="172" y="130" width="76" height="28" rx="8" fill="var(--syk-surface-subtle)" stroke="var(--syk-border-strong)" strokeWidth="1.4" />
        <text x="210" y="148" textAnchor="middle" fill="var(--syk-muted)" fontSize="11">⊥ = ∅</text>

        <text x="148" y="55" fill="var(--syk-accent)" fontSize="9.5">merge ⊔</text>
        <text x="255" y="55" fill="var(--syk-accent)" fontSize="9.5">merge ⊔</text>
      </svg>
    );
  }

  // boundary-layer
  return (
    <svg
      viewBox="0 0 440 175"
      className="w-full max-w-[440px] h-auto"
      role="img"
      aria-label="Velocity and thermal boundary layer envelopes over heated flat plate"
    >
      <line x1="48" y1="145" x2="412" y2="145" stroke="var(--syk-text)" strokeWidth="2.2" />
      <line x1="48" y1="24" x2="48" y2="145" stroke="var(--syk-muted)" strokeWidth="1.3" />
      <text x="32" y="34" fill="var(--syk-muted)" fontSize="10">y</text>
      <text x="415" y="149" fill="var(--syk-muted)" fontSize="10">x</text>
      <text x="215" y="164" textAnchor="middle" fill="var(--syk-muted)" fontSize="9.8">Isothermal Flat Plate (T_w &gt; T_∞, Pr &gt; 1)</text>

      {/* Velocity boundary envelope delta(x) ~ sqrt(x) */}
      <path d="M 48 145 Q 170 64, 396 36" fill="none" stroke="#3b82f6" strokeWidth="2.2" />
      <text x="315" y="32" fill="#3b82f6" fontSize="10" fontWeight="600">Velocity δ(x)</text>

      {/* Thermal boundary envelope delta_T(x) = delta(x) / Pr^(1/3) */}
      <path d="M 48 145 Q 190 96, 396 76" fill="none" stroke="var(--syk-accent)" strokeWidth="2.2" strokeDasharray="5 3" />
      <text x="310" y="70" fill="var(--syk-accent)" fontSize="10" fontWeight="600">Thermal δ_T(x) ≈ δ / Pr^(1/3)</text>

      {/* Free stream arrows */}
      <line x1="12" y1="54" x2="40" y2="54" stroke="var(--syk-muted)" strokeWidth="1.4" />
      <line x1="12" y1="86" x2="40" y2="86" stroke="var(--syk-muted)" strokeWidth="1.4" />
      <text x="12" y="45" fill="var(--syk-muted)" fontSize="9.5">U_∞, T_∞</text>
    </svg>
  );
}
