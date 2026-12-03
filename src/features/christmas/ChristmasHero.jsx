import React, { useContext } from 'react';
import { ChristmasDisplay } from './presentation.js';

export const ornamentArtwork = new URL('./paper-ornaments.webp', import.meta.url).href;

export default function ChristmasHero({ language, actions, onEdit, children }) {
  const vi = language !== 'en';
  const preview = useContext(ChristmasDisplay) === 'preview';
  const ornaments = new URL('./december/winter-ornaments.webp', import.meta.url).href;
  const village = new URL('./december/winter-village.webp', import.meta.url).href;
  return <section className="brian-christmas-hero" aria-labelledby="brian-christmas-title">
    <picture className="brian-christmas-hero__art" aria-hidden="true">
      <source media="(max-width:700px)" srcSet={ornaments} />
      <img src={vi ? village : ornaments} alt="" width="961" height="293" fetchPriority="high" />
    </picture>
    <div className="brian-christmas-hero__copy">
      <span className="brian-christmas-hero__month"><i aria-hidden="true" />{vi ? 'Tháng mười hai' : 'December'}</span>
      <h1 data-lettering={vi || undefined} id="brian-christmas-title">{vi ? 'Giáng sinh' : 'Merry'}{' '}<em>{vi ? 'an lành' : 'Christmas'}</em></h1>
      <p>{vi ? 'Brian English chúc thầy cô và các em một mùa Giáng sinh ấm áp, an lành và nhiều cảm hứng học tập.' : 'Wishing our teachers and students a warm and joyful Christmas from Brian English.'}</p>
      <div className="brian-christmas-hero__actions" data-guest-allow="public-home-navigation">{actions}</div>
      {preview && <a href="#/home" className="brian-christmas-hero__exit" data-guest-allow="public-home-navigation">{vi ? 'Thoát xem trước' : 'Exit preview'}</a>}
    </div>
    {children}
    {onEdit && <button className="brian-christmas-hero__edit" type="button" onClick={onEdit}>{vi ? 'Chỉnh sửa Hero' : 'Edit Hero'}</button>}
  </section>;
}
