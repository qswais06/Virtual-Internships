"use client";
import { useRef, useState } from "react";
import type { TableExhibit } from "../types";
import { formatCell } from "./format";
import s from "./reader.module.css";

// Validated categorical slots 1 to 3 from the dataviz reference palette (light surface).
const SERIES = ["#2a78d6", "#eb6834", "#1baf7a"];
const W = 680, H = 280, M = { l: 56, r: 16, t: 14, b: 44 };

function niceStep(range: number, ticks = 5) {
  const raw = range / ticks;
  const mag = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9)));
  const norm = raw / mag;
  return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
}

// A rounded data end with a square baseline, for positive (grows up) or negative bars.
function barPath(x: number, y0: number, y1: number, w: number) {
  const up = y1 < y0, h = Math.abs(y1 - y0), r = Math.min(4, h, w / 2);
  if (h < 0.5) return "";
  return up
    ? `M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + w - r} Q${x + w},${y1} ${x + w},${y1 + r} V${y0} Z`
    : `M${x},${y0} V${y1 - r} Q${x},${y1} ${x + r},${y1} H${x + w - r} Q${x + w},${y1} ${x + w},${y1 - r} V${y0} Z`;
}

export default function ExhibitChart({ exhibit }: { exhibit: TableExhibit }) {
  const spec = exhibit.chart!;
  const [hover, setHover] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const xi = exhibit.columns.findIndex(c => c.key === spec.x);
  const series = spec.series.map(key => ({ key, idx: exhibit.columns.findIndex(c => c.key === key), col: exhibit.columns.find(c => c.key === key)! }));
  const labels = exhibit.rows.map(r => String(r[xi] ?? ""));
  const values = exhibit.rows.map(r => series.map(sr => (typeof r[sr.idx] === "number" ? (r[sr.idx] as number) : null)));

  const flat = spec.stacked ? values.map(v => v.reduce<number>((acc, b) => acc + (b ?? 0), 0)) : values.flat().filter((v): v is number => v !== null);
  const lo = Math.min(0, ...flat), hi = Math.max(0, ...flat);
  const step = niceStep(hi - lo || 1);
  const yMin = Math.floor(lo / step) * step, yMax = Math.ceil(hi / step) * step;

  const pw = W - M.l - M.r, ph = H - M.t - M.b;
  const band = pw / labels.length;
  const y = (v: number) => M.t + ph - ((v - yMin) / (yMax - yMin || 1)) * ph;
  const xc = (i: number) => M.l + band * i + band / 2;
  const ticks: number[] = [];
  for (let t = yMin; t <= yMax + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000);
  const every = Math.ceil(labels.length / 12);
  const barW = spec.stacked ? Math.min(24, band * 0.6) : Math.min(24, (band * 0.72 - (series.length - 1) * 2) / series.length);

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.floor((px - M.l) / band);
    setHover(i >= 0 && i < labels.length ? i : null);
  }

  const tip = hover !== null && (
    <div className={s.chartTip} style={{ left: `${(xc(hover) / W) * 100}%` }}>
      <strong>{labels[hover]}</strong>
      {series.map((sr, k) => <span key={sr.key}><i style={{ background: SERIES[k] }} />{sr.col.label}: {formatCell(values[hover][k], sr.col.format)}</span>)}
    </div>
  );

  return (
    <div className={s.chart} ref={wrap}>
      {series.length > 1 && (
        <ul className={s.legend}>{series.map((sr, k) => <li key={sr.key}><i style={{ background: SERIES[k] }} />{sr.col.label}</li>)}</ul>
      )}
      <div className={s.chartArea}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${spec.label ?? exhibit.title}. The table view has every value.`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          {ticks.map(t => (
            <g key={t}>
              <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} className={t === 0 ? s.axisZero : s.gridLine} />
              <text x={M.l - 8} y={y(t) + 4} textAnchor="end" className={s.tick}>{t.toLocaleString("en-US")}</text>
            </g>
          ))}
          {labels.map((l, i) => i % every === 0 && <text key={l + i} x={xc(i)} y={H - M.b + 18} textAnchor="middle" className={s.tick}>{l}</text>)}
          {hover !== null && <rect x={M.l + band * hover} y={M.t} width={band} height={ph} className={s.hoverBand} />}
          {spec.type === "bar" && values.map((row, i) => {
            if (spec.stacked) {
              let acc = 0;
              return row.map((v, k) => {
                if (v === null || v <= 0) return null;
                const y0 = y(acc) - (acc > 0 ? 1 : 0), y1 = y(acc + v) + 1;
                acc += v;
                const top = k === row.length - 1;
                return <path key={k} d={top ? barPath(xc(i) - barW / 2, y0, y1, barW) : `M${xc(i) - barW / 2},${y0} V${y1} H${xc(i) + barW / 2} V${y0} Z`} fill={SERIES[k]} />;
              });
            }
            const groupW = series.length * barW + (series.length - 1) * 2;
            return row.map((v, k) => v === null ? null : <path key={k} d={barPath(xc(i) - groupW / 2 + k * (barW + 2), y(0), y(v), barW)} fill={SERIES[k]} />);
          })}
          {spec.type === "line" && series.map((sr, k) => {
            const pts = values.map((row, i) => row[k] === null ? null : [xc(i), y(row[k] as number)] as const).filter(Boolean) as (readonly [number, number])[];
            return (
              <g key={sr.key}>
                <path d={pts.map((p, j) => `${j ? "L" : "M"}${p[0]},${p[1]}`).join(" ")} fill="none" stroke={SERIES[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {hover !== null && values[hover][k] !== null && <circle cx={xc(hover)} cy={y(values[hover][k] as number)} r={5} fill={SERIES[k]} stroke="#fff" strokeWidth={2} />}
                {pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={4} fill={SERIES[k]} stroke="#fff" strokeWidth={2} />}
              </g>
            );
          })}
        </svg>
        {tip}
      </div>
    </div>
  );
}
