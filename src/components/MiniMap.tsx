import { useMemo } from 'react';
import { buildToyboxTrack, getTrackWorldPoint } from '../game/trackMath';

interface MiniMapProps {
  racers: Array<{ id: string; x: number; z: number; color: string; isPlayer: boolean }>;
  hazards: Array<{ x: number; z: number }>;
}

const SIZE = 128;
const PAD = 14;

export function MiniMap({ racers, hazards }: MiniMapProps) {
  const trackInfo = useMemo(() => {
    const track = buildToyboxTrack(160);
    const { minX, maxX, minZ, maxZ } = track.bounds;
    const spanX = maxX - minX || 1;
    const spanZ = maxZ - minZ || 1;
    const scale = (SIZE - PAD * 2) / Math.max(spanX, spanZ);
    const offsetX = PAD + ((SIZE - PAD * 2) - spanX * scale) / 2;
    const offsetZ = PAD + ((SIZE - PAD * 2) - spanZ * scale) / 2;

    const project = (x: number, z: number) => ({
      px: SIZE - (offsetX + (x - minX) * scale),
      py: offsetZ + (z - minZ) * scale,
    });

    const d = track.samples
      .map((s, i) => {
        const { px, py } = project(s.x, s.z);
        return `${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(' ') + ' Z';

    const startPt = getTrackWorldPoint(track, 0, 0);
    const finish = project(startPt.x, startPt.z);

    const gates = track.turboGates.map((g) => {
      const pt = getTrackWorldPoint(track, g.t, g.offsetLateral);
      return project(pt.x, pt.z);
    });

    return { d, project, finish, gates };
  }, []);

  return (
    <div
      className="hc-surface rounded-2xl border-2 border-[#FFD447]/60 bg-[#14213D]/90 p-1.5 shadow-lg"
      aria-label="Track minimap"
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="block h-[96px] w-[96px] sm:h-[118px] sm:w-[118px]">
        {/* Track loop */}
        <path
          d={trackInfo.d}
          fill="none"
          stroke="#1E293B"
          strokeWidth="11"
          strokeLinejoin="round"
        />
        <path
          d={trackInfo.d}
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="5"
          strokeLinejoin="round"
          opacity="0.88"
        />
        {/* Start/Finish marker */}
        <circle cx={trackInfo.finish.px} cy={trackInfo.finish.py} r="4.5" fill="#FFD447" stroke="#14213D" strokeWidth="1.5" />
        {/* Turbo Gate diamonds */}
        {trackInfo.gates.map((g, idx) => (
          <rect
            key={idx}
            x={g.px - 2.3}
            y={g.py - 2.3}
            width="4.6"
            height="4.6"
            fill="#36D9A3"
            transform={`rotate(45 ${g.px} ${g.py})`}
          />
        ))}
        {/* Hazards */}
        {hazards.map((h, idx) => {
          const { px, py } = trackInfo.project(h.x, h.z);
          return <circle key={idx} cx={px} cy={py} r="3" fill="#FF6B00" />;
        })}
        {/* Racers (player drawn last on top) */}
        {[...racers]
          .sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer))
          .map((r) => {
            const { px, py } = trackInfo.project(r.x, r.z);
            return (
              <circle
                key={r.id}
                cx={px}
                cy={py}
                r={r.isPlayer ? 5.6 : 4.2}
                fill={r.color}
                stroke={r.isPlayer ? '#FFD447' : '#F8FAFC'}
                strokeWidth={r.isPlayer ? 2.2 : 1.4}
              />
            );
          })}
      </svg>
    </div>
  );
}
