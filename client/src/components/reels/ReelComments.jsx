import { useEffect, useState } from 'react';
import { Edit2, Loader2, MessageCircle, Reply, Send, Trash2, X } from 'lucide-react';
import api from '../../api/client.js';
import StatusAvatar from '../status/StatusAvatar.jsx';
import { useStatusDialog } from '../status/statusUtils.js';

export default function ReelComments({ reel, onClose, onCount }) {
  const ref = useStatusDialog(onClose); const [state, setState] = useState({ comments: [], count: reel.comments, loading: true, page: 0, hasMore: false });
  const [replyLists, setReplyLists] = useState({}); const [target, setTarget] = useState(null); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const load = async (page = 1, parent = null) => {
    if (!parent) setState(previous => ({ ...previous, loading: true }));
    try {
      const { data } = await api.get(`/reels/${reel._id}/comments?page=${page}${parent ? `&parent=${parent}` : ''}`);
      if (parent) setReplyLists(previous => ({ ...previous, [parent]: { ...data, comments: page === 1 ? data.comments : [...(previous[parent]?.comments || []), ...data.comments] } }));
      else setState(previous => ({ ...data, comments: page === 1 ? data.comments : [...previous.comments, ...data.comments], loading: false }));
      onCount(data.count); setError('');
    } catch (err) { setError(err.message); setState(previous => ({ ...previous, loading: false })); }
  };
  useEffect(() => { load(); }, [reel._id]);
  const submit = async event => {
    event.preventDefault(); if (!text.trim() || busy) return; setBusy(true); setError('');
    try {
      if (target?.edit) await api.patch(`/reels/${reel._id}/comments/${target._id}`, { text });
      else { const { data } = await api.post(`/reels/${reel._id}/comments`, { text, parent: target?.parent || null }); onCount(data.count); }
      const parent = target?.parent; setText(''); setTarget(null); await load(); if (parent) await load(1, parent);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const remove = async row => {
    if (!window.confirm('Delete this comment?')) return;
    try { const { data } = await api.delete(`/reels/${reel._id}/comments/${row._id}`); onCount(data.count); await load(); if (row.parent) await load(1, row.parent); }
    catch (err) { setError(err.message); }
  };
  const comment = (row, nested = false) => <article key={row._id} className={`rl-comment ${nested ? 'rl-comment-reply' : ''}`}><StatusAvatar name={row.author?.name} src={row.author?.avatar} /><div className="rl-comment-content"><header><strong>{row.author?.name || 'Comment removed'}</strong><time>{new Date(row.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })}</time>{row.editedAt && <small>edited</small>}</header><p>{row.deleted ? 'This comment has been removed.' : row.text}</p>{!row.deleted && <div className="rl-comment-actions"><button type="button" onClick={() => { setTarget({ parent: row.parent || row._id, name: row.author?.name }); setText(''); }}><Reply size={13} /> Reply</button>{row.canEdit && <><button type="button" aria-label="Edit comment" onClick={() => { setTarget({ ...row, edit: true }); setText(row.text); }}><Edit2 size={13} /></button><button type="button" aria-label="Delete comment" onClick={() => remove(row)}><Trash2 size={13} /></button></>}</div>}{!nested && row.replies > 0 && <button type="button" className="rl-replies-toggle" onClick={() => replyLists[row._id] ? setReplyLists(previous => ({ ...previous, [row._id]: null })) : load(1, row._id)}>{replyLists[row._id] ? 'Hide replies' : `View ${row.replies} ${row.replies === 1 ? 'reply' : 'replies'}`}</button>}{!nested && replyLists[row._id] && <>{replyLists[row._id].comments.map(reply => comment(reply, true))}{replyLists[row._id].hasMore && <button type="button" className="rl-replies-toggle" onClick={() => load(replyLists[row._id].page + 1, row._id)}>More replies</button>}</>}</div></article>;
  return <div className="rl-sheet-backdrop"><section ref={ref} role="dialog" aria-modal="true" aria-label="Reel comments" className="rl-sheet" tabIndex={-1}><header className="rl-sheet-heading"><h2><MessageCircle size={19} /> Comments <span>{state.count}</span></h2><button className="rl-icon" type="button" aria-label="Close comments" onClick={onClose}><X /></button></header><div className="rl-comments-list">{state.comments.map(row => comment(row))}{state.loading && <div role="status" className="rl-loading"><Loader2 className="animate-spin" /> Loading comments…</div>}{!state.loading && !state.comments.length && <div className="rl-empty"><MessageCircle size={30} /><p>Start the conversation.</p></div>}{state.hasMore && !state.loading && <button type="button" className="rl-btn" onClick={() => load(state.page + 1)}>More comments</button>}</div>{error && <div className="rl-error" role="alert">{error}<button type="button" onClick={() => load()}>Retry</button></div>}<form className="rl-comment-form" onSubmit={submit}>{target && <div className="rl-replying">{target.edit ? 'Editing comment' : `Replying to ${target.name}`}<button type="button" aria-label="Cancel reply or edit" onClick={() => { setTarget(null); setText(''); }}><X size={15} /></button></div>}<label className="rl-sr-only" htmlFor="rl-new-comment">Comment</label><textarea id="rl-new-comment" value={text} maxLength={2000} rows={2} placeholder="Write a comment…" onChange={event => setText(event.target.value)} required disabled={busy} /><button className="rl-icon" type="submit" aria-label={target?.edit ? 'Save comment' : 'Send comment'} disabled={busy || !text.trim()}>{busy ? <Loader2 className="animate-spin" /> : <Send size={21} />}</button></form></section></div>;
}
