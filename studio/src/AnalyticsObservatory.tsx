import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { exportAnalytics, loadAnalyticsOverview, purgeExpiredAnalytics } from './api';
import type { AnalyticsBreakdownItem, AnalyticsMetric, AnalyticsOverview, AnalyticsPeriod } from './types';

type Props = {
  onClose: () => void;
  onChanged: (message: string) => void;
};

const periods: AnalyticsPeriod[] = [7, 30, 90, 180];
const metricLabels: Partial<Record<AnalyticsMetric, string>> = {
  event: '事件',
  page: '页面',
  language: '语言',
  theme: '主题',
  effects: '视觉强度',
  device: '设备',
  browser: '浏览器',
  version: '版本',
  navigation_target: '导航目标',
  search_result: '搜索结果',
  preference: '偏好切换',
  resource_error: '资源错误',
  performance_page_load: '页面加载分级',
  performance_lcp: 'LCP 分级',
  performance_inp: 'INP 分级',
  performance_cls: 'CLS 分级',
};

function Breakdown({
  metric,
  items,
  limit = 8,
}: {
  metric: AnalyticsMetric;
  items: AnalyticsBreakdownItem[];
  limit?: number;
}) {
  const visible = items.slice(0, limit);
  const maximum = Math.max(1, ...visible.map((item) => item.count));
  return (
    <section className="analytics-breakdown">
      <header><span>{metricLabels[metric]}</span><b>{items.reduce((sum, item) => sum + item.count, 0).toLocaleString('zh-CN')}</b></header>
      {visible.length ? (
        <ol>
          {visible.map((item) => (
            <li key={item.value}>
              <div><span>{item.value}</span><b>{item.count.toLocaleString('zh-CN')}</b></div>
              <i aria-hidden="true"><span style={{ width: `${Math.max(2, (item.count / maximum) * 100)}%` }} /></i>
            </li>
          ))}
        </ol>
      ) : <p>当前区间没有记录。</p>}
    </section>
  );
}

export function AnalyticsObservatory({ onClose, onChanged }: Props) {
  const [period, setPeriod] = useState<AnalyticsPeriod>(30);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [exportPath, setExportPath] = useState('');
  const [confirmCleanup, setConfirmCleanup] = useState(false);
  const requestSequence = useRef(0);

  const refresh = useCallback(async (days: AnalyticsPeriod = period) => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError('');
    try {
      const next = await loadAnalyticsOverview(days);
      if (sequence === requestSequence.current) setOverview(next);
    } catch (reason) {
      if (sequence === requestSequence.current) setError(reason instanceof Error ? reason.message : '无法读取匿名统计。');
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void refresh(period);
  }, [period, refresh]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [busy, onClose]);

  const maxTrend = useMemo(() => Math.max(1, ...(overview?.series.map((item) => item.count) || [0])), [overview]);
  const metrics = (metric: AnalyticsMetric) => overview?.breakdowns[metric] || [];

  const handleExport = async () => {
    setBusy(true);
    setError('');
    setExportPath('');
    try {
      const result = await exportAnalytics();
      setExportPath(result.relativePath);
      onChanged('匿名统计已导出至 private/exports');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '导出匿名统计失败。');
    } finally {
      setBusy(false);
    }
  };

  const handleCleanup = async () => {
    if (!confirmCleanup) {
      setConfirmCleanup(true);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await purgeExpiredAnalytics();
      setConfirmCleanup(false);
      await refresh(period);
      onChanged(`已清理 ${result.removed} 条过期聚合记录`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '清理过期统计失败。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="analytics-observatory-backdrop">
      <aside
        className="analytics-observatory"
        role="dialog"
        aria-modal="true"
        aria-labelledby="analytics-observatory-title"
        aria-busy={loading || busy}
      >
        <header>
          <div>
            <span>ANONYMOUS ANALYTICS · PRIVATE</span>
            <h2 id="analytics-observatory-title">统计与错误观察台</h2>
            <p>只读取按日聚合与性能分级，不显示精确性能值、访客、会话、搜索词、IP 或完整 User-Agent。</p>
          </div>
          <div className="analytics-observatory__head-actions">
            <button type="button" onClick={() => void refresh()} disabled={loading || busy}>刷新</button>
            <button type="button" onClick={onClose} disabled={busy} aria-label="关闭统计与错误观察台">×</button>
          </div>
        </header>

        <div className="analytics-observatory__toolbar">
          <nav aria-label="统计区间">
            {periods.map((days) => (
              <button
                key={days}
                type="button"
                className={period === days ? 'is-active' : ''}
                aria-pressed={period === days}
                onClick={() => setPeriod(days)}
                disabled={busy}
              >
                {days} 天
              </button>
            ))}
          </nav>
          <div>
            <button type="button" onClick={() => void handleExport()} disabled={busy || loading}>导出私有 CSV</button>
            <button
              type="button"
              className={confirmCleanup ? 'is-confirming' : ''}
              onClick={() => void handleCleanup()}
              onBlur={() => setConfirmCleanup(false)}
              disabled={busy}
            >
              {confirmCleanup ? '再次点击确认清理' : '清理过期记录'}
            </button>
          </div>
        </div>

        <div className="analytics-observatory__body">
          {loading && !overview ? <div className="analytics-observatory__state"><span>READING AGGREGATES</span><p>正在读取私有聚合数据。</p></div> : null}
          {!loading && overview && !overview.available ? <div className="analytics-observatory__state"><span>ANALYTICS UNAVAILABLE</span><p>{overview.message || '匿名统计数据库当前不可用。'}</p></div> : null}
          {overview?.available ? (
            <>
              <dl className="analytics-summary">
                <div><dt>聚合事件</dt><dd>{overview.summary.events.toLocaleString('zh-CN')}</dd></div>
                <div><dt>页面访问</dt><dd>{overview.summary.pageViews.toLocaleString('zh-CN')}</dd></div>
                <div className={overview.summary.resourceErrors ? 'has-errors' : ''}><dt>资源错误</dt><dd>{overview.summary.resourceErrors.toLocaleString('zh-CN')}</dd></div>
                <div><dt>有数据日期</dt><dd>{overview.summary.activeDays}<small> / {overview.rangeDays}</small></dd></div>
              </dl>

              <section className="analytics-trend">
                <header>
                  <div><span>DAILY EVENTS</span><h3>每日事件趋势</h3></div>
                  <small>保留 {overview.retentionDays} 天 · {overview.generatedAt ? new Date(overview.generatedAt).toLocaleString('zh-CN') : '—'}</small>
                </header>
                <div role="img" aria-label={`${overview.rangeDays} 天每日匿名事件数量`}>
                  {overview.series.map((item) => (
                    <i
                      key={item.day}
                      title={`${item.day} · ${item.count}`}
                      style={{ height: `${Math.max(2, (item.count / maxTrend) * 100)}%` }}
                      className={item.count ? '' : 'is-empty'}
                    />
                  ))}
                </div>
                <footer><span>{overview.series[0]?.day || '—'}</span><span>{overview.series.at(-1)?.day || '—'}</span></footer>
              </section>

              <div className="analytics-observatory__breakdowns">
                <Breakdown metric="page" items={metrics('page')} />
                <Breakdown metric="event" items={metrics('event')} />
                <Breakdown metric="navigation_target" items={metrics('navigation_target')} />
                <Breakdown metric="resource_error" items={metrics('resource_error')} />
                <Breakdown metric="performance_page_load" items={metrics('performance_page_load')} />
                <Breakdown metric="performance_lcp" items={metrics('performance_lcp')} />
                <Breakdown metric="performance_inp" items={metrics('performance_inp')} />
                <Breakdown metric="performance_cls" items={metrics('performance_cls')} />
                <Breakdown metric="language" items={metrics('language')} />
                <Breakdown metric="theme" items={metrics('theme')} />
                <Breakdown metric="effects" items={metrics('effects')} />
                <Breakdown metric="device" items={metrics('device')} />
                <Breakdown metric="browser" items={metrics('browser')} />
                <Breakdown metric="version" items={metrics('version')} />
              </div>
            </>
          ) : null}
        </div>

        {error && <div className="analytics-observatory__notice is-error" role="alert"><span>!</span><p>{error}</p><button type="button" onClick={() => setError('')}>关闭</button></div>}
        {exportPath && <div className="analytics-observatory__notice"><span>PRIVATE EXPORT</span><code>{exportPath}</code><button type="button" onClick={() => setExportPath('')}>关闭</button></div>}
      </aside>
    </div>
  );
}
