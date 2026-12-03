import type { DetectedObject } from "@tensorflow-models/coco-ssd";
export type Track = {
  id: number;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  approaching: boolean;
};
export function obstacleTracker() {
  let previous: Track[] = [],
    next = 1;
  return (objects: DetectedObject[], width: number, height: number) => {
    const available = new Set(previous);
    previous = objects.map((p) => {
      const [left, top, w, h] = p.bbox;
      const box = {
        x: left / width,
        y: top / height,
        w: w / width,
        h: h / height,
      };
      let closest: Track | undefined,
        best = 0.23;
      for (const old of available) {
        if (old.name !== p.class) continue;
        const distance = Math.hypot(
          old.x + old.w / 2 - box.x - box.w / 2,
          old.y + old.h / 2 - box.y - box.h / 2,
        );
        if (distance < best) {
          closest = old;
          best = distance;
        }
      }
      if (closest) available.delete(closest);
      return {
        ...box,
        name: p.class,
        id: closest?.id ?? next++,
        approaching: !!closest && box.w * box.h > 1.18 * closest.w * closest.h,
      };
    });
    return previous;
  };
}
