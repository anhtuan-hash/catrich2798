import { useEffect } from 'react';
import { installHueMotion } from './motionRuntime.mjs';
import './motion.css';
export { installHueMotion, MOTION_TARGETS } from './motionRuntime.mjs';
export default function useHueMotion(route, enabled, performance, routeKey) {
  useEffect(() => {
    if (!enabled) return;
    return installHueMotion({route, reduced: performance === 'low'});
  }, [route, enabled, performance, routeKey]);
}
