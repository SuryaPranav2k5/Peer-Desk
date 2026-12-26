import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function ResourceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [resource, setResource] = useState(null);
  const [podCreatedBy, setPodCreatedBy] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editTags, setEditTags] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = async () => {
    try {
      const [resData, commentsData] = await Promise.all([
        api.getResource(id),
        api.getComments(id),
      ]);
      setResource(resData.resource);
      setPodCreatedBy(resData.podCreatedBy);
      setComments(commentsData.comments);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const startEditing = () => {
    if (!resource) return;
    setEditTitle(resource.title || '');
    setEditContent(resource.content || '');
    setEditUrl(resource.url || '');
    setEditTags((resource.tags || []).join(', '));
    setEditing(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!resource) return;
    setError('');
    setSavingEdit(true);
    try {
      const tags = editTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const updated = await api.updateResource(resource._id, {
        title: editTitle,
        content: resource.type === 'note' ? editContent : undefined,
        url: resource.type !== 'note' ? editUrl : undefined,
        tags,
      });
      setResource(updated.resource);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      await api.addComment(id, commentText);
      setCommentText('');
      const updated = await api.getComments(id);
      setComments(updated.comments);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteResource = async () => {
    if (!resource) return;
    try {
      await api.deleteResource(resource._id);
      navigate(`/pods/${resource.podId}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await api.deleteComment(id, commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
    } catch (err) {
      setError(err.message);
    }
  };

  const isPodCreator = podCreatedBy && String(podCreatedBy) === String(user?._id);
  const canManageResource =
    resource &&
    (isPodCreator || String(resource.uploadedBy?._id || resource.uploadedBy) === String(user?._id));

  if (loading) {
    return (
      <div className="container">
        <p className="muted">Loading resource...</p>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: 820 }}>
      {resource && (
        <Link
          to={`/pods/${resource.podId}`}
          className="muted row"
          style={{ marginBottom: 14, display: 'inline-flex' }}
        >
          <ArrowLeft size={15} /> Back to Pod
        </Link>
      )}

      {error && <div className="error-box">{error}</div>}

      {resource && (
        <>
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="space-between" style={{ marginBottom: 10 }}>
              <span className="badge">{resource.type}</span>
              {canManageResource && (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => (editing ? setEditing(false) : startEditing())}
                  >
                    <Pencil size={14} /> {editing ? 'Cancel' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={handleDeleteResource}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              )}
            </div>

            {editing ? (
              <form onSubmit={handleSaveEdit}>
                <div className="field">
                  <label htmlFor="edit-title">Title</label>
                  <input
                    id="edit-title"
                    className="input"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                  />
                </div>
                {resource.type === 'note' ? (
                  <div className="field">
                    <label htmlFor="edit-content">Content</label>
                    <textarea
                      id="edit-content"
                      className="textarea"
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      required
                    />
                  </div>
                ) : (
                  <div className="field">
                    <label htmlFor="edit-url">URL</label>
                    <input
                      id="edit-url"
                      className="input"
                      value={editUrl}
                      onChange={(e) => setEditUrl(e.target.value)}
                      required
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="edit-tags">Tags (comma separated)</label>
                  <input
                    id="edit-tags"
                    className="input"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn" disabled={savingEdit}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            ) : (
              <>
                <h1 style={{ marginTop: 0, marginBottom: 8 }}>{resource.title}</h1>
                <p className="muted" style={{ marginTop: 0 }}>
                  Shared by <strong>{resource.uploadedBy?.name || 'Member'}</strong> on{' '}
                  {new Date(resource.createdAt).toLocaleString()}
                </p>

                {resource.type === 'note' ? (
                  <div
                    style={{
                      whiteSpace: 'pre-wrap',
                      background: '#f8fafc',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: 14,
                      marginTop: 12,
                    }}
                  >
                    {resource.content}
                  </div>
                ) : (
                  <div style={{ marginTop: 12 }}>
                    <a href={resource.url} target="_blank" rel="noreferrer" className="btn">
                      Open {resource.type === 'link' ? 'Link' : 'File'} <ExternalLink size={14} />
                    </a>
                  </div>
                )}

                {(resource.tags || []).length > 0 && (
                  <div className="row" style={{ marginTop: 14 }}>
                    {resource.tags.map((t) => (
                      <span key={t} className="tag">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquare size={18} color="#2563eb" />
              Discussion ({comments.length})
            </h3>

            <form onSubmit={handleAddComment} style={{ marginBottom: 18 }}>
              <div className="field">
                <textarea
                  className="textarea"
                  style={{ minHeight: 72 }}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Ask a question or leave a decision note..."
                  required
                />
              </div>
              <button type="submit" className="btn" disabled={submitting}>
                {submitting ? 'Posting...' : 'Post Comment'}
              </button>
            </form>

            {comments.length === 0 ? (
              <p className="muted">No comments yet. Start the discussion above.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {comments.map((c) => {
                  const canDeleteComment =
                    isPodCreator ||
                    String(c.authorId?._id || c.authorId) === String(user?._id);

                  return (
                    <div
                      key={c._id}
                      style={{
                        borderTop: '1px solid var(--border)',
                        paddingTop: 12,
                      }}
                    >
                      <div className="space-between" style={{ marginBottom: 4 }}>
                        <div>
                          <strong>{c.authorId?.name || 'Member'}</strong>{' '}
                          <span className="muted">
                            · {new Date(c.createdAt).toLocaleString()}
                          </span>
                        </div>
                        {canDeleteComment && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                            onClick={() => handleDeleteComment(c._id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                      <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{c.text}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
