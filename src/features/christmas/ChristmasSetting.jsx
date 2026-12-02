import React, { useState } from 'react';
import { useNovemberHomeTheme, loadNovemberHomeTheme, saveChristmasMode } from '../../utils/novemberHomeTheme.js';
import { CHRISTMAS_PREVIEW } from './calendar.js';
import { ornamentArtwork } from './ChristmasHero.jsx';

const copy = {
  vi: {
    title: 'Giáng sinh tháng 12', description: 'Phủ giao diện Giáng sinh lên toàn bộ trang chủ, từ thanh điều hướng qua các mục học tập đến chân trang.',
    group: 'Chế độ hiển thị', modes: ['Tự động', 'Bật ngay', 'Tắt'],
    calendar: 'Tự động hiển thị từ 1/12 đến hết 31/12 hằng năm theo giờ Việt Nam.',
    preview: 'Xem trước trang chủ', saving: 'Đang lưu…', saved: 'Đã lưu cho toàn trang.',
    unavailable: 'Chưa xác nhận được cài đặt từ máy chủ.', retry: 'Tải lại', failed: 'Chưa lưu được thay đổi. Vui lòng thử lại.',
  },
  en: {
    title: 'December Christmas theme', description: 'Give the full homepage a Christmas design, from the navigation through the learning sections to the footer.',
    group: 'Display mode', modes: ['Automatic', 'Always on', 'Off'],
    calendar: 'Automatic runs from 1 to 31 December each year, Vietnam time.',
    preview: 'Preview homepage', saving: 'Saving…', saved: 'Saved for everyone.',
    unavailable: 'The server setting is not available yet.', retry: 'Reload', failed: 'Could not save the change. Please try again.',
  },
};
export default function ChristmasSetting({ language }) {
  const t = copy[language === 'en' ? 'en' : 'vi'];
  const settings = useNovemberHomeTheme();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  async function update(mode) {
    if (busy) return;
    setBusy(true);
    setFeedback('');
    try {
      const result = mode ? await saveChristmasMode(mode) : await loadNovemberHomeTheme();
      setFeedback(result.ok ? (mode ? 'saved' : '') : 'failed');
    } finally { setBusy(false); }
  }
  return <article className="settings-google-card brian-christmas-setting" aria-labelledby="christmas-setting-title">
    <div className="brian-christmas-setting__art" aria-hidden="true"><img src={ornamentArtwork} alt="" loading="lazy" /></div>
    <div className="brian-christmas-setting__body">
      <h2 id="christmas-setting-title">{t.title}</h2>
      <p>{t.description}</p>
      <fieldset disabled={busy || !settings.christmasVerified} aria-describedby="christmas-calendar">
        <legend>{t.group}</legend>
        <div className="brian-christmas-setting__modes">
          {['auto', 'on', 'off'].map((mode, i) => <label key={mode}>
            <input type="radio" name="christmas-display-mode" value={mode} checked={settings.christmasMode === mode} onChange={() => update(mode)} />
            <span>{t.modes[i]}</span>
          </label>)}
        </div>
      </fieldset>
      <p id="christmas-calendar">{t.calendar}</p>
      <a href={CHRISTMAS_PREVIEW} target="_blank" rel="noopener noreferrer">{t.preview}</a>
      {!settings.christmasVerified && <div className="brian-christmas-setting__retry">{t.unavailable} <button type="button" disabled={busy} onClick={() => update()}>{t.retry}</button></div>}
      <div role="status" aria-live="polite">{busy ? t.saving : t[feedback]}</div>
    </div>
  </article>;
}
