import React from 'react';

export const Glyph: React.FC<{ name: string; size?: number; className?: string }> = ({ name, size = 22, className }) => {
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const p = (children: React.ReactNode) => <svg width={size} height={size} viewBox="0 0 24 24" className={className} {...s}>{children}</svg>;
  switch (name) {
    case 'star':
      return p(<path d="M12 2.5 L14.6 9 L21.5 9.4 L16 14 L17.8 21 L12 17 L6.2 21 L8 14 L2.5 9.4 L9.4 9 Z" fill="currentColor" fillOpacity={0.25} />);
    case 'bolt':
      return p(<path d="M13 2 L4 14 H11 L10 22 L20 9 H13 Z" />);
    case 'book':
      return p(<><path d="M4 4 H18 A2 2 0 0 1 20 6 V20 H6 A2 2 0 0 1 4 18 Z" /><path d="M4 17 H20 M8 9 H16" /></>);
    case 'wind':
      return p(<><path d="M3 8 H16 A2.5 2.5 0 1 0 13.5 5.5" /><path d="M3 13 H19 A2.5 2.5 0 1 1 16.5 15.5" /><path d="M3 18 H12" /></>);
    case 'heart':
      return p(<path d="M12 20 C12 20 3.5 14.8 3.5 8.5 C3.5 5.5 5.8 3.5 8.5 3.5 C10 3.5 11.2 4.2 12 5.3 C12.8 4.2 14 3.5 15.5 3.5 C18.2 3.5 20.5 5.5 20.5 8.5 C20.5 14.8 12 20 12 20 Z" />);
    case 'coin':
      return p(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5 L13.6 10.6 L17 11 L14.5 13.4 L15.2 16.8 L12 15.2 L8.8 16.8 L9.5 13.4 L7 11 L10.4 10.6 Z" strokeWidth={1.2} /></>);
    case 'gem':
      return p(<><path d="M7 3 H17 L21 9 L12 21 L3 9 Z" /><path d="M3 9 H21 M7 3 L12 9 L17 3 M12 9 V21" strokeWidth={1.1} /></>);
    case 'shield':
      return p(<><path d="M12 3 L20 6 V12 C20 17 12 21 12 21 C12 21 4 17 4 12 V6 Z" /><path d="M9 12 L11 14 L15 9.5" /></>);
    case 'mirror':
      return p(<><circle cx="12" cy="10" r="6.5" /><path d="M12 16.5 V22 M8 22 H16 M8.5 10 A3.5 3.5 0 0 1 12 6.5" /></>);
    case 'snow':
      return p(<><path d="M12 2 V22 M4 7 L20 17 M20 7 L4 17 M9 4 L12 7 L15 4 M9 20 L12 17 L15 20" /></>);
    case 'ring':
      return p(<><circle cx="12" cy="12" r="7" strokeDasharray="3 3" /><circle cx="12" cy="5" r="2" fill="currentColor" /><circle cx="18" cy="15" r="2" fill="currentColor" /><circle cx="6" cy="15" r="2" fill="currentColor" /></>);
    case 'eye':
      return p(<><path d="M2 12 C5 6 19 6 22 12 C19 18 5 18 2 12 Z" /><circle cx="12" cy="12" r="3" /></>);
    case 'drop':
      return p(<path d="M12 3 C12 3 5.5 11 5.5 15 A6.5 6.5 0 0 0 18.5 15 C18.5 11 12 3 12 3 Z" />);
    case 'users':
      return p(<><circle cx="9" cy="8" r="3" /><path d="M3 20 C3 15 15 15 15 20 M16 5 A3 3 0 0 1 16 11 M17 14 C20 15 21 18 21 20" /></>);
    default:
      return p(<path d="M12 3 L21 12 L12 21 L3 12 Z" />);
  }
};

export const SPEAKER_META: Record<string, { name: string; img?: string; color: string }> = {
  elaina: { name: '伊蕾娜', img: 'art/face_elaina.jpg', color: '#f0b929' },
  elaina_smile: { name: '伊蕾娜', img: 'art/face_elaina_smile.jpg', color: '#f0b929' },
  frieren: { name: '芙莉莲', img: 'art/face_frieren.jpg', color: '#5eead4' },
  frieren_cast: { name: '芙莉莲', img: 'art/face_frieren_cast.jpg', color: '#5eead4' },
  frieren_happy: { name: '芙莉莲', img: 'art/face_frieren_happy.jpg', color: '#5eead4' },
  aura: { name: '阿乌拉', img: 'art/face_aura.jpg', color: '#e879f9' },
  kirito: { name: '桐人', img: 'art/face_kirito.jpg', color: '#f59e0b' },
  asuna: { name: '亚丝娜', img: 'art/face_asuna.jpg', color: '#fb7185' },
  heathcliff: { name: '希兹克利夫', img: 'art/face_heathcliff.jpg', color: '#fbbf24' },
  fern: { name: '菲伦', img: 'art/face_fern.jpg', color: '#a78bfa' },
  laios: { name: '莱欧斯', img: 'art/face_laios.jpg', color: '#fbbf24' },
  marcille: { name: '玛露希尔', img: 'art/face_marcille.jpg', color: '#4ade80' },
  senshi: { name: '森西', img: 'art/face_senshi.jpg', color: '#d97706' },
  chilchuck: { name: '奇尔查克', img: 'art/face_chilchuck.jpg', color: '#d6a57c' },
  luna: { name: '露娜', img: 'art/face_luna.jpg', color: '#a78bfa' },
  igor: { name: '伊格尔', img: 'art/face_igor.jpg', color: '#60a5fa' },
  elizabeth: { name: '伊丽莎白', img: 'art/face_elizabeth.jpg', color: '#38bdf8' },
  saya: { name: '沙耶', color: '#94a3b8' },
  narrator: { name: '旅人旁白', color: '#d6c9b4' },
  maple: { name: '梅普露', img: 'art/face_maple.jpg', color: '#c084fc' },
  sally: { name: '莎莉', img: 'art/face_sally.jpg', color: '#a78bfa' },
  zhouyuan: { name: '周元', img: 'art/face_zhouyuan.jpg', color: '#fbbf24' },
  zy: { name: '周元', img: 'art/face_zhouyuan.jpg', color: '#fbbf24' },
  yaoyao: { name: '夭夭', img: 'art/face_yaotao.jpg', color: '#67e8f9' },
  yy: { name: '夭夭', img: 'art/face_yaotao.jpg', color: '#67e8f9' },
  tuntun: { name: '吞吞', color: '#fb7185' },
  tt: { name: '吞吞', color: '#fb7185' },
  nar: { name: '旁白', color: '#d6c9b4' },
  wh: { name: '武煌', color: '#f43f5e' },
  sy: { name: '圣元法相', color: '#fef08a' },
  yui: { name: '结衣', color: '#fbbf24' },
  mai: { name: '麻衣', color: '#f472b6' },
  system: { name: '系统公告', color: '#34d399' },
  will: { name: '威尔', img: 'art/face_will.jpg', color: '#38bdf8' },
  elfaria: { name: '爱尔法莉亚', img: 'art/face_elfaria.jpg', color: '#a5f3fc' },
  elf: { name: '爱尔法莉亚', img: 'art/face_elfaria.jpg', color: '#a5f3fc' },
  edwalth: { name: '艾德沃', img: 'art/face_edwalth.jpg', color: '#facc15' },
  ed: { name: '艾德沃', img: 'art/face_edwalth.jpg', color: '#facc15' },
  azdaha: { name: '阿兹达哈卡', color: '#c084fc' },
  coco: { name: '可可', img: 'art/face_coco.jpg', color: '#60a5fa' },
  qifrey: { name: '奇弗利', color: '#60a5fa' },
  roxy: { name: '洛琪希', img: 'art/face_roxy.jpg', color: '#38bdf8' },
  megumin: { name: '惠惠', img: 'art/face_megumin.jpg', color: '#ef4444' },
  mahat: { name: '马哈特', img: 'art/face_mahat.jpg', color: '#fbbf24' },
  balkan: { name: '巴尔坎', color: '#f43f5e' },
};

export function speakerImg(speaker: string): string | undefined {
  const m = SPEAKER_META[speaker];
  if (!m || !m.img) return undefined;
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return `${base}${m.img}`;
}
