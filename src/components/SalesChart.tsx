import React, { useState } from 'react';
import type { SalesDataPoint } from '../types/store';
import { formatBRL } from '../utils/storeLogic';

interface SalesChartProps {
  data: SalesDataPoint[];
}

export const SalesChart: React.FC<SalesChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(data.length - 1);

  const width = 640;
  const height = 220;
  const padX = 44;
  const padTop = 20;
  const padBottom = 30;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const maxRev = Math.max(...data.map((d) => d.revenue), 1000);
  const niceMax = Math.ceil(maxRev / 2000) * 2000;

  const points = data.map((d, idx) => {
    const x = padX + (data.length > 1 ? (idx / (data.length - 1)) * chartW : chartW / 2);
    const y = padTop + chartH - (d.revenue / niceMax) * chartH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + chartH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const yTicks = [0, 0.5, 1].map((ratio) => ({
    value: Math.round(niceMax * ratio),
    y: padTop + chartH - ratio * chartH,
  }));

  return (
    <div className="w-full">
      <div className="flex items-center justify-between text-xs text-slate-500 mb-3 min-h-[20px]">
        {activePoint ? (
          <div className="flex items-center gap-3 font-mono-tabular">
            <span className="font-semibold text-slate-900">{activePoint.label}</span>
            <span>Faturamento: <strong className="text-[#0B63CE]">{formatBRL(activePoint.revenue)}</strong></span>
            <span>·</span>
            <span>{activePoint.orders} pedidos</span>
          </div>
        ) : (
          <span>Passe o cursor sobre os pontos para detalhar</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-52 overflow-visible select-none"
        role="img"
        aria-label="Gráfico de faturamento por período"
      >
        <defs>
          <linearGradient id="scAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0B63CE" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0B63CE" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => (
          <g key={tick.value}>
            <line
              x1={padX}
              x2={width - padX}
              y1={tick.y}
              y2={tick.y}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
            />
            <text
              x={padX - 8}
              y={tick.y + 4}
              textAnchor="end"
              className="fill-slate-400 text-[10px] font-mono"
            >
              {tick.value >= 1000 ? `${(tick.value / 1000).toFixed(0)}k` : tick.value}
            </text>
          </g>
        ))}

        <path d={areaPath} fill="url(#scAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#0B63CE"
          strokeWidth="2.25"
          strokeLinejoin="round"
        />

        {points.map((pt, idx) => {
          const isSelected = hoveredIdx === idx;
          return (
            <g key={pt.label}>
              <text
                x={pt.x}
                y={height - 8}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono"
              >
                {pt.label}
              </text>
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 5 : 3.5}
                fill={isSelected ? '#0B63CE' : '#FFFFFF'}
                stroke="#0B63CE"
                strokeWidth="2"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={14}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
