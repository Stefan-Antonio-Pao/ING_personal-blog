import { useEffect, useState } from 'react';
import type { GitCommitResult, GitReview } from './types';

function DiffBlock({ title, source, empty }: { title: string; source: string; empty: string }) {
  return <details className="git-diff-block" open={Boolean(source)}><summary><span>{title}</span><b>{source ? `${source.split(/\r?\n/u).length} LINES` : 'EMPTY'}</b></summary>{source ? <pre>{source}</pre> : <p>{empty}</p>}</details>;
}

function VersionRecord({
  review,
  result,
  committing,
  onCommit,
}: {
  review: GitReview;
  result: GitCommitResult | null;
  committing: boolean;
  onCommit: (message: string) => Promise<boolean>;
}) {
  const [message, setMessage] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    setConfirmed(false);
  }, [review.revision]);

  const submit = async () => {
    if (!confirmed || message.trim().length < 4) return;
    if (await onCommit(message.trim())) {
      setMessage('');
      setConfirmed(false);
    }
  };

  return (
    <section className="version-record">
      <header>
        <div><span>COMMIT CHANGES</span><h3>记录版本</h3></div>
        <b>LOCAL ONLY</b>
      </header>
      {result && result.commit.hash === review.head && review.files.length === 0 ? (
        <div className="version-record__success">
          <span>{result.commit.shortHash}</span>
          <div><b>{result.commit.message}</b><small>完整构建通过；版本已写入当前本地分支，没有执行 Push。</small></div>
        </div>
      ) : review.canCommit ? (
        <div className="version-record__form">
          <label><span>版本说明</span><input value={message} onChange={(event) => setMessage(event.target.value)} maxLength={120} placeholder="例如：content: update project archive" disabled={committing} /></label>
          <label className="version-record__confirmation"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} disabled={committing} /><span>我已审阅上方文件与差异，确认全部属于本次版本范围。</span></label>
          <div><p>记录前会重新执行完整公开站构建；构建失败或范围发生变化时不会提交。</p><button onClick={submit} disabled={committing || !confirmed || message.trim().length < 4}>{committing ? '构建与记录中…' : '记录当前版本'}</button></div>
        </div>
      ) : (
        <div className="version-record__blocked">
          <span>暂不能记录</span>
          <ul>{review.commitBlockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
        </div>
      )}
    </section>
  );
}

export function GitReviewPanel({
  review,
  onRefresh,
  onClose,
  onCommit,
  refreshing,
  committing,
  commitResult,
}: {
  review: GitReview;
  onRefresh: () => void;
  onClose: () => void;
  onCommit: (message: string) => Promise<boolean>;
  refreshing: boolean;
  committing: boolean;
  commitResult: GitCommitResult | null;
}) {
  return (
    <aside className="git-review-panel" aria-label="Git 版本差异与版本记录">
      <header><div><span>VERSION REVIEW · LOCAL</span><h2>版本差异</h2><p>先审阅当前项目范围，再写入本地版本历史；此处不执行 Push。</p></div><div><button onClick={onRefresh} disabled={refreshing || committing}>{refreshing ? '读取中…' : '刷新'}</button><button onClick={onClose} aria-label="关闭版本差异" disabled={committing}>×</button></div></header>
      {!review.available ? <div className="git-review-empty"><span>NO REPOSITORY</span><p>{review.message || '当前目录没有可读取的 Git 仓库。'}</p></div> : (
        <div className="git-review-panel__body">
          <section className="git-review-meta">
            <div><span>BRANCH</span><b>{review.branch}</b></div>
            <div><span>HEAD</span><b>{review.head ? review.head.slice(0, 8) : 'INITIAL'}</b></div>
            <div><span>SCOPE</span><b>{review.scope}</b></div>
            <div><span>CHANGED</span><b>{review.files.length}</b></div>
          </section>
          {review.warnings?.map((warning) => <p className="git-review-warning" key={warning}><span>!</span>{warning}</p>)}
          <section className="git-file-list"><header><span>WORKTREE</span><b>{review.files.length.toString().padStart(2, '0')}</b></header>{review.files.length ? review.files.map((file) => <div key={`${file.status}-${file.path}`}><span>{file.status.trim() || 'M'}</span><code>{file.path}</code></div>) : <p>当前项目范围没有改动。</p>}</section>
          <DiffBlock title="未暂存差异" source={review.diff} empty="没有可显示的未暂存行差异。未跟踪文件将在“工作区”中单独列出。" />
          <DiffBlock title="已暂存差异" source={review.stagedDiff} empty="当前没有已暂存的行差异。" />
          <VersionRecord review={review} result={commitResult} committing={committing} onCommit={onCommit} />
        </div>
      )}
    </aside>
  );
}
