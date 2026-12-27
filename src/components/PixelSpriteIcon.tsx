import React, { useMemo } from 'react';
import { PALETTE, SpriteMatrix } from '../game/sprites';

interface PixelSpriteIconProps {
  matrix: SpriteMatrix;
  size?: number;
  className?: string;
  label?: string;
}

export const PixelSpriteIcon: React.FC<PixelSpriteIconProps> = React.memo(
  ({ matrix, size = 24, className = '', label }) => {
    const rows = matrix.length;
    const cols = matrix[0]?.length ?? 1;

    const rects = useMemo(() => {
      const items: Array<{ x: number; y: number; fill: string; key: string }> = [];
      for (let r = 0; r < rows; r++) {
        const line = matrix[r];
        for (let c = 0; c < cols; c++) {
          const ch = line[c];
          if (ch === '.') continue;
          items.push({
            x: c,
            y: r,
            fill: PALETTE[ch] ?? '#FFFFFF',
            key: `${r}-${c}`,
          });
        }
      }
      return items;
    }, [matrix, rows, cols]);

    const aspect = cols / rows;
    const width = aspect >= 1 ? size : Math.round(size * aspect);
    const height = aspect >= 1 ? Math.round(size / aspect) : size;

    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${cols} ${rows}`}
        shapeRendering="crispEdges"
        className={`shrink-0 ${className}`}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        {rects.map((rect) => (
          <rect key={rect.key} x={rect.x} y={rect.y} width={1} height={1} fill={rect.fill} />
        ))}
      </svg>
    );
  }
);

PixelSpriteIcon.displayName = 'PixelSpriteIcon';
