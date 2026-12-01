// The school calendar follows Vietnam time, including on devices in other time zones.
const vietnamOffset = 7 * 60 * 60 * 1000;
export const CHRISTMAS_PREVIEW = '#/home?preview=christmas';

export function decemberWindow(now = Date.now()) {
  const schoolDate = new Date(now + vietnamOffset);
  const year = schoolDate.getUTCFullYear();
  const inDecember = schoolDate.getUTCMonth() === 11;
  const boundary = inDecember ? Date.UTC(year + 1, 0, 1) : Date.UTC(year, 11, 1);
  return { inDecember, nextChange: boundary - vietnamOffset };
}

export function resolveChristmasDisplay(mode, inDecember, preview) {
  if (preview) return 'preview';
  return mode === 'on' || (mode === 'auto' && inDecember) ? 'on' : 'off';
}
