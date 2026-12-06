import { useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteContactMessage,
  exportContactMessages,
  loadContactInbox,
  retryContactEmail,
  updateContactStatus,
} from './api';
import type { ContactInbox as ContactInboxData, ContactMessage, ContactMessageStatus } from './types';

const messageStatuses: ContactMessageStatus[] = ['received', 'reviewing', 'replied', 'archived'];
const statusOrder: Array<ContactMessageStatus | 'all'> = ['all', ...messageStatuses];
const statusLabels: Record<ContactMessageStatus | 'all', string> = {
  all: '全部',
  received: '新来信',
  reviewing: '阅读中',
  replied: '已回复',
  archived: '已归档',
};
const emailLabels = {
  pending: '待同步',
  sent: '已发送',
  failed: '发送失败',
  unconfigured: '未配置邮件',
} as const;
const topicLabels: Record<string, string> = {
  'project-conversation': '项目交流',
  'research-academic': '研究与学术',
  collaboration: '合作',
  'site-feedback': '网站反馈',
  'personal-message': '朋友来信',
};

function formatDate(value: string, detail = false) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat('zh-CN', detail
    ? { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }
    : { month: '2-digit', day: '2-digit' }).format(date);
}

function emptyInbox(): ContactInboxData {
  return {
    available: true,
    retentionDays: 365,
    smtpConfigured: false,
    counts: { received: 0, reviewing: 0, replied: 0, archived: 0 },
    messages: [],
  };
}

export function ContactInbox({ onClose, onChanged }: { onClose: () => void; onChanged: (message: string) => void }) {
  const [filter, setFilter] = useState<ContactMessageStatus | 'all'>('all');
  const [inbox, setInbox] = useState<ContactInboxData>(emptyInbox);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [exportPath, setExportPath] = useState('');
  const requestSequence = useRef(0);

  const selected = useMemo(
    () => inbox.messages.find((message) => message.id === selectedId) || inbox.messages[0] || null,
    [inbox.messages, selectedId],
  );

  const refresh = async (nextFilter = filter) => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError('');
    try {
      const next = await loadContactInbox(nextFilter);
      if (sequence !== requestSequence.current) return;
      setInbox(next);
      setSelectedId((current) => next.messages.some((message) => message.id === current) ? current : next.messages[0]?.id || '');
    } catch (reason) {
      if (sequence !== requestSequence.current) return;
      setError(reason instanceof Error ? reason.message : '无法读取私密来信。');
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  };

  useEffect(() => {
    void refresh(filter);
  }, [filter]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [busy, onClose]);

  const runAction = async (key: string, action: () => Promise<void>, success: string) => {
    setBusy(key);
    setError('');
    try {
      await action();
      await refresh();
      onChanged(success);
      setDeleteConfirmation('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '来信操作未完成。');
    } finally {
      setBusy('');
    }
  };

  const exportHistory = async () => {
    setBusy('export');
    setError('');
    try {
      const result = await exportContactMessages();
      setExportPath(result.relativePath);
      onChanged('来信历史已导出到私有目录');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '来信历史导出失败。');
    } finally {
      setBusy('');
    }
  };

  const total = Object.values(inbox.counts).reduce((sum, count) => sum + count, 0);

  return (
    <div className="contact-inbox-backdrop">
      <section className="contact-inbox" role="dialog" aria-modal="true" aria-labelledby="contact-inbox-title">
        <header>
          <div><span>PRIVATE CORRESPONDENCE · LOCAL</span><h2 id="contact-inbox-title">私密来信</h2><p>读取联系服务的私有历史；访客信息不会进入公开网站。</p></div>
          <div className="contact-inbox__head-actions">
            <button onClick={() => void refresh()} disabled={loading || Boolean(busy)}>{loading ? '读取中…' : '刷新'}</button>
            <button onClick={exportHistory} disabled={busy === 'export' || !inbox.available}>{busy === 'export' ? '导出中…' : '导出 CSV'}</button>
            <button onClick={onClose} aria-label="关闭私密来信" disabled={Boolean(busy)}>×</button>
          </div>
        </header>

        <div className="contact-inbox__ledger">
          <aside className="contact-inbox__index">
            <div className="contact-inbox__summary">
              <span><small>MESSAGES</small><b>{String(total).padStart(2, '0')}</b></span>
              <span><small>RETENTION</small><b>{inbox.retentionDays}D</b></span>
              <span><small>EMAIL</small><b>{inbox.smtpConfigured ? 'READY' : 'LOCAL'}</b></span>
            </div>
            <nav aria-label="来信状态">
              {statusOrder.map((status) => (
                <button key={status} className={filter === status ? 'is-active' : ''} onClick={() => setFilter(status)}>
                  <span>{statusLabels[status]}</span>
                  <b>{status === 'all' ? total : inbox.counts[status]}</b>
                </button>
              ))}
            </nav>
            <div className="contact-inbox__messages" aria-live="polite" aria-busy={loading}>
              {loading ? <p className="contact-inbox__loading">正在读取私有历史…</p> : inbox.messages.map((message) => (
                <button key={message.id} className={selected?.id === message.id ? 'is-active' : ''} aria-pressed={selected?.id === message.id} onClick={() => setSelectedId(message.id)}>
                  <span>{formatDate(message.createdAt)}</span>
                  <div><b>{message.name || message.email}</b><small>{topicLabels[message.topic] || message.topic}</small><p>{message.message}</p></div>
                  <i className={`is-${message.status}`} aria-label={statusLabels[message.status]} />
                </button>
              ))}
              {!loading && inbox.available && inbox.messages.length === 0 && <div className="contact-inbox__empty"><span>NO RECORDS</span><p>当前筛选下没有来信。</p></div>}
              {!loading && !inbox.available && <div className="contact-inbox__empty"><span>INBOX UNAVAILABLE</span><p>{inbox.message || '尚未连接联系历史。'}</p></div>}
            </div>
          </aside>

          <article className="contact-inbox__detail">
            {selected ? (
              <>
                <header>
                  <div><span>{selected.locale.toUpperCase()} · {topicLabels[selected.topic] || selected.topic}</span><h3>{selected.name || '未署名来信'}</h3><a href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: stefanpao.com · ${selected.id.slice(0, 8)}`)}`}>{selected.email} ↗</a></div>
                  <time dateTime={selected.createdAt}>{formatDate(selected.createdAt, true)}</time>
                </header>
                <div className="contact-inbox__message"><p>{selected.message}</p></div>
                <dl className="contact-inbox__metadata">
                  <div><dt>记录编号</dt><dd>{selected.id}</dd></div>
                  <div><dt>处理状态</dt><dd>{statusLabels[selected.status]}</dd></div>
                  <div><dt>邮件同步</dt><dd className={`is-${selected.emailStatus}`}>{emailLabels[selected.emailStatus]}</dd></div>
                  {selected.emailError && <div className="contact-inbox__email-error"><dt>邮件错误</dt><dd>{selected.emailError}</dd></div>}
                </dl>
                <footer>
                  <div className="contact-inbox__status-actions" role="group" aria-label="更新来信状态">
                    {messageStatuses.map((status) => (
                      <button
                        key={status}
                        className={selected.status === status ? 'is-active' : ''}
                        disabled={Boolean(busy) || selected.status === status}
                        onClick={() => runAction(`status-${status}`, () => updateContactStatus(selected, status), `来信已标记为“${statusLabels[status]}”`)}
                      >
                        {busy === `status-${status}` ? '更新中…' : statusLabels[status]}
                      </button>
                    ))}
                  </div>
                  <div className="contact-inbox__record-actions">
                    {selected.emailStatus !== 'sent' && (
                      <button disabled={Boolean(busy)} onClick={() => runAction('retry-email', () => retryContactEmail(selected), '邮件同步已重新执行')}>
                        {busy === 'retry-email' ? '同步中…' : '重试邮件同步'}
                      </button>
                    )}
                    <button
                      className={deleteConfirmation === selected.id ? 'is-confirming' : ''}
                      disabled={Boolean(busy)}
                      onClick={() => deleteConfirmation === selected.id
                        ? runAction('delete', () => deleteContactMessage(selected), '来信已从私有历史删除')
                        : setDeleteConfirmation(selected.id)}
                    >
                      {busy === 'delete' ? '删除中…' : deleteConfirmation === selected.id ? '再次点击确认删除' : '删除记录'}
                    </button>
                  </div>
                </footer>
              </>
            ) : <div className="contact-inbox__detail-empty"><span>PRIVATE LEDGER</span><p>从左侧选择一封来信。</p></div>}
          </article>
        </div>

        {error && <div className="contact-inbox__error" role="alert"><span>!</span><p>{error}</p><button onClick={() => setError('')}>关闭</button></div>}
        {exportPath && <div className="contact-inbox__export"><span>CSV 已写入</span><code>{exportPath}</code><button onClick={() => setExportPath('')}>知道了</button></div>}
      </section>
    </div>
  );
}
