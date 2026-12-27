import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Upload, ShieldCheck, Database, AlertTriangle, RefreshCw } from 'lucide-react';
import { assetUrl } from '@/game/config';

const FRIENDLY_NAMES: Record<string, string> = {
  grimoire_persona_save_v1: '影时回廊 · 人格面具与塔罗牌',
  grimoire_tamer_save_v1: '星灵封印录 · 魔物契约',
  grimoire_ftg_save_v1: '星夜魔导格斗祭',
  grimoire_hunt_save_v1: '源初织者 · 神格狩猎',
  grimoire_autochess_save_v1: '因缘星盘 · 心象自走棋',
  grimoire_silver_palace_save_v1: '白银雾都事件簿 · 记忆宫殿',
  grimoire_cantus_save_v1: '星咏魔女交响诗 · Magia Cantus',
  grimoire_inkrush_save_v1: '墨火无间 · 武林极道试炼',
};

interface PendingImport {
  fileName: string;
  entries: Record<string, string>;
  exportedAt?: string;
}

function readAllEntries(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k !== null) out[k] = window.localStorage.getItem(k) ?? '';
    }
  } catch { /* ignore */ }
  return out;
}

function downloadJson(obj: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => { try { URL.revokeObjectURL(url); } catch { /* ignore */ } }, 2000);
}

function stampNow(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export const SaveBackupModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [entries, setEntries] = useState<Record<string, string>>(() => readAllEntries());
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);

  // 捕获阶段隔离 Esc / Space / Enter / 方向键，防止穿透触发主站快捷键
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.code === 'Space' || e.key === 'Enter' || e.key.startsWith('Arrow')) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const totalBytes = useMemo(() => Object.values(entries).reduce((acc, v) => acc + v.length * 2, 0), [entries]);
  const totalKb = (totalBytes / 1024).toFixed(1);
  const knownKeys = useMemo(() => Object.keys(entries).filter((k) => FRIENDLY_NAMES[k]).sort(), [entries]);

  const handleExport = () => {
    const all = readAllEntries();
    const payload = {
      format: 'grimoire-save-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      keyCount: Object.keys(all).length,
      data: all,
    };
    downloadJson(payload, `幻界书库-世界线存档备份-${stampNow()}.json`);
    setNotice(`已导出 ${Object.keys(all).length} 个本地存档/设置键到 JSON 文件。`);
    setError(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setNotice(null);
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setError('文件超过 12MB，不像是本站导出的存档备份。');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      let map: Record<string, unknown> | null = null;
      let exportedAt: string | undefined;
      if (parsed && typeof parsed === 'object' && parsed.format === 'grimoire-save-backup' && parsed.data && typeof parsed.data === 'object') {
        map = parsed.data;
        exportedAt = typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined;
      } else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        map = parsed as Record<string, unknown>;
      }
      if (!map) {
        setError('文件内容不是有效的存档备份对象。');
        return;
      }
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(map)) {
        if (typeof v === 'string' && k.length > 0 && k.length < 200) clean[k] = v;
      }
      if (Object.keys(clean).length === 0) {
        setError('文件中没有可识别的字符串存档条目。');
        return;
      }
      setPending({ fileName: file.name, entries: clean, exportedAt });
    } catch (err) {
      setError(`读取或解析 JSON 失败：${String(err)}`);
    }
  };

  const confirmRestore = () => {
    if (!pending) return;
    try {
      // 恢复前先把当前世界线兜底导出一份，防误覆盖
      downloadJson({
        format: 'grimoire-save-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        note: '自动兜底快照（恢复前当前浏览器状态）',
        data: readAllEntries(),
      }, `恢复前自动兜底备份-${stampNow()}.json`);
      for (const [k, v] of Object.entries(pending.entries)) {
        window.localStorage.setItem(k, v);
      }
      setRestored(true);
      setPending(null);
      setNotice(`成功写入 ${Object.keys(pending.entries).length} 个存档键！（已自动下载恢复前兜底备份）点击右下角「刷新页面生效」即可带着旧世界线继续旅程。`);
      setError(null);
    } catch (err) {
      setError(`写入 localStorage 失败（可能超出浏览器配额）：${String(err)}`);
    }
  };

  return createPortal(
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 100500, background: 'rgba(6, 10, 20, 0.82)', backdropFilter: 'blur(7px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      data-testid="save-backup-mask"
    >
      <div
        style={{ width: '100%', maxWidth: 820, maxHeight: '90vh', overflowY: 'auto', borderRadius: 14, background: 'linear-gradient(160deg, #101a30 0%, #0b1222 100%)', color: '#e5edf9', border: '1px solid rgba(245, 198, 90, 0.45)', boxShadow: '0 24px 80px rgba(0,0,0,0.65)', padding: '22px 26px' }}
        onMouseDown={(e) => e.stopPropagation()}
        data-testid="save-backup-modal"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src={assetUrl('art/face_elaina_smile.jpg')} alt="伊蕾娜" style={{ width: 46, height: 46, borderRadius: '50%', objectFit: 'cover', border: '2px solid #f5c65a' }} />
            <div>
              <div style={{ fontSize: 12, color: '#f5c65a', fontWeight: 800, letterSpacing: 2 }}>旅法师记事本 · 世界线保险柜</div>
              <h3 style={{ margin: '2px 0 0', fontSize: 23, fontWeight: 900 }}>本地存档备份与恢复</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            data-testid="sb-close"
            style={{ background: 'rgba(255,255,255,0.06)', color: '#e5edf9', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8, padding: '8px 13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
          >
            <X size={15} /> 关闭
          </button>
        </div>

        <div style={{ background: 'rgba(245,198,90,0.08)', border: '1px solid rgba(245,198,90,0.25)', borderRadius: 10, padding: '11px 14px', fontSize: 13, lineHeight: 1.75, color: '#d6dfef', marginBottom: 16 }}>
          <b style={{ color: '#f5c65a' }}>伊蕾娜的小提醒：</b>「所有特别篇的进度都存在这台电脑的浏览器 localStorage 里。换浏览器、清缓存或重装前，先点下面的『导出世界线备份』存一份 JSON 文件吧——旅行再久，记忆也不能弄丢！」
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <div style={{ flex: 1, minWidth: 200, background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.3)', borderRadius: 10, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15, color: '#7dd3fc', marginBottom: 6 }}>
              <Database size={16} /> 当前世界线状态
            </div>
            <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.7 }}>
              本地共 <b style={{ color: '#fff' }} data-testid="sb-key-count">{Object.keys(entries).length}</b> 个存档/设置键，约 <b style={{ color: '#fff' }}>{totalKb}</b> KB。<br />
              已识别特别篇独立存档 <b style={{ color: '#fff' }}>{knownKeys.length}</b> 个（其余为主游戏存档与静音设置等）。
            </div>
            <button
              onClick={handleExport}
              data-testid="sb-export-btn"
              style={{ marginTop: 12, width: '100%', background: 'linear-gradient(90deg, #d97706, #f59e0b)', color: '#1a1004', border: 'none', borderRadius: 8, padding: '10px 14px', fontWeight: 900, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <Download size={16} /> 导出世界线备份（.json）
            </button>
          </div>

          <div style={{ flex: 1, minWidth: 200, background: 'rgba(139,92,246,0.09)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 10, padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15, color: '#c4b5fd', marginBottom: 6 }}>
              <Upload size={16} /> 从备份文件恢复
            </div>
            <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.7 }}>
              选择之前导出的 `.json` 备份文件。<br />
              恢复前会<b>自动下载一份当前存档的兜底备份</b>，并需二次确认，绝不静默覆盖。
            </div>
            <label
              style={{ marginTop: 12, width: '100%', boxSizing: 'border-box', background: 'rgba(139,92,246,0.85)', color: '#fff', borderRadius: 8, padding: '10px 14px', fontWeight: 900, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              data-testid="sb-import-label"
            >
              <Upload size={16} /> 选择备份 JSON 文件
              <input type="file" accept=".json,application/json" onChange={handleFileChange} data-testid="sb-import-input" style={{ display: 'none' }} />
            </label>
          </div>
        </div>

        {error && (
          <div style={{ background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.5)', color: '#fecaca', borderRadius: 8, padding: '10px 12px', fontSize: 13, marginBottom: 12 }} data-testid="sb-error">
            <AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />{error}
          </div>
        )}
        {notice && (
          <div style={{ background: 'rgba(16,185,129,0.13)', border: '1px solid rgba(16,185,129,0.45)', color: '#a7f3d0', borderRadius: 8, padding: '10px 12px', fontSize: 13, lineHeight: 1.7, marginBottom: 12 }} data-testid="sb-notice">
            <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />{notice}
          </div>
        )}

        {pending && (
          <div style={{ background: 'rgba(245,198,90,0.1)', border: '2px solid rgba(245,198,90,0.6)', borderRadius: 10, padding: 14, marginBottom: 14 }} data-testid="sb-confirm-box">
            <b style={{ color: '#f5c65a', fontSize: 15 }}>确认恢复这条世界线吗？</b>
            <div style={{ fontSize: 13, color: '#e2e8f0', marginTop: 6, lineHeight: 1.7 }}>
              文件：<code>{pending.fileName}</code><br />
              备份时间：{pending.exportedAt || '未知'} · 将写入 <b>{Object.keys(pending.entries).length}</b> 个键（同名键会被覆盖，其它现有键保留）。<br />
              点击确认时会先自动下载一份「恢复前当前状态」的兜底 JSON。
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <button onClick={confirmRestore} data-testid="sb-restore-confirm" style={{ background: '#22c55e', color: '#052e16', border: 'none', borderRadius: 8, padding: '9px 18px', fontWeight: 900, cursor: 'pointer' }}>确认覆盖恢复</button>
              <button onClick={() => setPending(null)} data-testid="sb-restore-cancel" style={{ background: 'transparent', color: '#cbd5e1', border: '1px solid rgba(255,255,255,0.25)', borderRadius: 8, padding: '9px 16px', cursor: 'pointer' }}>取消</button>
            </div>
          </div>
        )}

        {restored && (
          <div style={{ marginBottom: 14 }}>
            <button onClick={() => window.location.reload()} data-testid="sb-reload-btn" style={{ width: '100%', background: 'linear-gradient(90deg, #0ea5e9, #6366f1)', color: '#fff', border: 'none', borderRadius: 8, padding: '11px 16px', fontWeight: 900, fontSize: 15, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <RefreshCw size={16} /> 刷新页面生效，带着恢复的世界线出发
            </button>
          </div>
        )}

        <details style={{ fontSize: 12.5, color: '#94a3b8' }}>
          <summary style={{ cursor: 'pointer', color: '#cbd5e1' }}>查看已识别的特别篇存档键明细（{knownKeys.length}）</summary>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.8 }}>
            {knownKeys.map((k) => <li key={k}><b style={{ color: '#e2e8f0' }}>{FRIENDLY_NAMES[k]}</b>：<code>{k}</code>（{((entries[k]?.length || 0) * 2 / 1024).toFixed(1)} KB）</li>)}
            {knownKeys.length === 0 && <li>当前还没有写入特别篇存档——去任意特别篇打一局再来导出吧！</li>}
          </ul>
        </details>
      </div>
    </div>,
    document.body,
  );
};

export default SaveBackupModal;
