import React, { useEffect, useState } from 'react';
import { BookOpen, Compass, X, CheckCircle2, Clock3, Sparkles } from 'lucide-react';
import { DEV_LOG, IDEA_BACKLOG } from '@/game/devlog';

export const InspirationModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = useState<'log' | 'ideas'>('log');
  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const filtered = IDEA_BACKLOG.filter((it) => filter === 'all' ? true : it.status === filter);
  const pendingCount = IDEA_BACKLOG.filter((i) => i.status === 'pending').length;
  const doneCount = IDEA_BACKLOG.filter((i) => i.status === 'done').length;

  return (
    <div className="modal-backdrop lab-backdrop" onClick={onClose}>
      <div className="insp-panel bevel-panel" onClick={(e) => e.stopPropagation()}>
        <div className="gallery-head lab-head">
          <div className="lab-title-wrap">
            <Compass size={20} color="#f0b929" />
            <div>
              <h3>灵感星图 · 版本演进档案</h3>
              <p>ACGN 跨作品灵感孵化中枢：联网热点检索 → 灵感孵化 → 代码实装 → 自动化验收 → 归档日志</p>
            </div>
          </div>
          <button className="ghost-btn" onClick={onClose}><X size={15} /> 关闭（Esc）</button>
        </div>

        <div className="lab-tabs-bar">
          <button className={tab === 'log' ? 'is-active' : ''} onClick={() => setTab('log')}><BookOpen size={14} /> 版本演进日志（{DEV_LOG.length}）</button>
          <button className={tab === 'ideas' ? 'is-active' : ''} onClick={() => setTab('ideas')}><Sparkles size={14} /> ACGN 灵感候选池（待孵化 {pendingCount} / 已实装 {doneCount}）</button>
        </div>

        {tab === 'log' ? (
          <div className="insp-scroll">
            {DEV_LOG.map((entry) => (
              <article key={entry.version} className="devlog-card">
                <div className="devlog-top">
                  <span className="devlog-ver">{entry.version}</span>
                  <span className="devlog-date">{entry.date}</span>
                  <strong className="devlog-title">{entry.title}</strong>
                </div>
                <ul className="devlog-list">
                  {entry.highlights.map((h, i) => <li key={i}>{h}</li>)}
                </ul>
              </article>
            ))}
            <p className="insp-note">每次重大版本或每 8 小时迭代（如开启定时任务）都会在此追加一条版本记录，并更新右侧灵感候选池的「已实装 / 待孵化」状态。</p>
          </div>
        ) : (
          <div className="insp-scroll">
            <div className="insp-filter-bar">
              <button className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>全部（{IDEA_BACKLOG.length}）</button>
              <button className={filter === 'pending' ? 'is-active' : ''} onClick={() => setFilter('pending')}><Clock3 size={13} /> 待孵化灵感（{pendingCount}）</button>
              <button className={filter === 'done' ? 'is-active' : ''} onClick={() => setFilter('done')}><CheckCircle2 size={13} /> 已实装进游戏（{doneCount}）</button>
            </div>
            <div className="idea-grid">
              {filtered.map((it) => (
                <div key={it.id} className={`idea-card ${it.status === 'done' ? 'is-done' : ''}`}>
                  <div className="idea-top">
                    <span className="idea-src">{it.source}</span>
                    {it.status === 'done'
                      ? <span className="idea-st done"><CheckCircle2 size={12} /> 已实装</span>
                      : <span className="idea-st pend"><Clock3 size={12} /> 候选池</span>}
                  </div>
                  <span className="idea-cat">{it.category}</span>
                  <p className="idea-text">{it.idea}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
