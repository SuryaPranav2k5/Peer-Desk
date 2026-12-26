import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Globe, Link as LinkIcon, Lock, LogOut, Paperclip, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api';
import AnalyticsTab from '../components/AnalyticsTab';
import InvitePopover from '../components/InvitePopover';
import MembersPopover from '../components/MembersPopover';
import { useAuth } from '../context/AuthContext';

export default function PodPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [pod, setPod] = useState(null);
  const [resources, setResources] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);
  const [tab, setTab] = useState('resources');
  const [q, setQ] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('note');
  const [content, setContent] = useState('');
  const [url, setUrl] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPodAndResources = useCallback(
    async (searchQ = q, tagFilter = selectedTag) => {
      try {
        const [podRes, resRes] = await Promise.all([
          api.getPod(id),
          api.getResources({ podId: id, q: searchQ, tag: tagFilter }),
        ]);
        setPod(podRes.pod);
        setResources(resRes.resources);
        if (!searchQ && !tagFilter) {
          const set = new Set();
          resRes.resources.forEach((r) => (r.tags || []).forEach((t) => set.add(t)));
          setAvailableTags(Array.from(set).sort());
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [id, q, selectedTag]
  );

  useEffect(() => {
    loadPodAndResources('', '');
  }, [id]);

  const allTags = availableTags;

  const handleSearch = (e) => {
    e.preventDefault();
    loadPodAndResources(q, selectedTag);
  };

  const handleTagToggle = (tag) => {
    const next = selectedTag === tag ? '' : tag;
    setSelectedTag(next);
    loadPodAndResources(q, next);
  };

  const handleCreateResource = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await api.createResource({
        podId: id,
        title,
        type,
        content: type === 'note' ? content : '',
        url: type !== 'note' ? url : '',
        tags,
      });

      setTitle('');
      setContent('');
      setUrl('');
      setTagsInput('');
      setShowAdd(false);
      await loadPodAndResources(q, selectedTag);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const renderTypeIcon = (resourceType) => {
    if (resourceType === 'link') return <LinkIcon size={15} />;
    if (resourceType === 'file') return <Paperclip size={15} />;
    return <FileText size={15} />;
  };

  const handleDeletePod = async () => {
    if (!window.confirm('Delete this pod and all its resources?')) return;
    try {
      await api.deletePod(id);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLeavePod = async () => {
    try {
      await api.leavePod(id);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRotateInvite = async () => {
    try {
      const res = await api.rotateInvite(id);
      setPod(res.pod);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAcceptRequest = async (userId) => {
    try {
      const res = await api.acceptJoinRequest(id, userId);
      setPod(res.pod);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRejectRequest = async (userId) => {
    try {
      const res = await api.rejectJoinRequest(id, userId);
      setPod(res.pod);
    } catch (err) {
      setError(err.message);
    }
  };

  const isPodCreator = pod && String(pod.createdBy?._id || pod.createdBy) === String(user?._id);

  if (loading) {
    return (
      <div className="container">
        <p className="muted">Loading pod...</p>
      </div>
    );
  }

  return (
    <div className="container">
      <Link to="/" className="muted row" style={{ marginBottom: 14, display: 'inline-flex' }}>
        <ArrowLeft size={15} /> Back to Dashboard
      </Link>

      {error && <div className="error-box">{error}</div>}

      {pod && (
        <div className="space-between" style={{ marginBottom: 16 }}>
          <div>
            <h1 style={{ margin: 0 }}>{pod.name}</h1>
            {pod.description && (
              <p className="muted" style={{ margin: '4px 0 6px' }}>
                {pod.description}
              </p>
            )}
            <div className="muted row" style={{ marginTop: 6, gap: 8 }}>
              <span
                className="badge row"
                style={{ gap: 4 }}
                title={
                  pod.visibility === 'private'
                    ? 'Private pod: hidden from public discovery; requires invite code and owner approval'
                    : 'Public pod: visible to all users and open to join'
                }
              >
                {pod.visibility === 'private' ? (
                  <>
                    <Lock size={11} /> Private · Invite + Approval
                  </>
                ) : (
                  <>
                    <Globe size={11} /> Public · Open to Join
                  </>
                )}
              </span>
              <span>·</span>
              <span>
                Owner: <strong>{pod.createdBy?.name || 'Unknown'}</strong>
              </span>
              <span>·</span>
              <MembersPopover
                members={pod.members || []}
                createdById={pod.createdBy?._id || pod.createdBy}
                currentUserId={user?._id}
              />
            </div>
          </div>
          <div className="row">
            {pod.visibility === 'private' && pod.inviteCode && (
              <InvitePopover
                podName={pod.name}
                code={pod.inviteCode}
                isOwner={isPodCreator}
                onRotate={handleRotateInvite}
              />
            )}
            {tab === 'resources' && (
              <button type="button" className="btn" onClick={() => setShowAdd((v) => !v)}>
                <Plus size={16} />
                {showAdd ? 'Cancel' : 'Add Resource'}
              </button>
            )}
            {isPodCreator ? (
              <button type="button" className="btn btn-danger" onClick={handleDeletePod}>
                <Trash2 size={15} /> Delete Pod
              </button>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={handleLeavePod}>
                <LogOut size={15} /> Leave Pod
              </button>
            )}
          </div>
        </div>
      )}

      {isPodCreator && pod?.pendingMembers?.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: 18,
            borderColor: '#fde68a',
            background: '#fffbeb',
          }}
        >
          <h3 style={{ marginTop: 0, marginBottom: 10, fontSize: '0.98rem' }}>
            Pending Join Requests ({pod.pendingMembers.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {pod.pendingMembers.map((reqUser) => (
              <div key={reqUser._id} className="space-between">
                <div>
                  <strong>{reqUser.name}</strong>{' '}
                  <span className="muted">({reqUser.email})</span>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '5px 12px', fontSize: '0.84rem' }}
                    onClick={() => handleAcceptRequest(reqUser._id)}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '5px 12px', fontSize: '0.84rem' }}
                    onClick={() => handleRejectRequest(reqUser._id)}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="tabs">
        <button
          type="button"
          className={`tab ${tab === 'resources' ? 'active' : ''}`}
          onClick={() => setTab('resources')}
        >
          Resources ({resources.length})
        </button>
        <button
          type="button"
          className={`tab ${tab === 'analytics' ? 'active' : ''}`}
          onClick={() => setTab('analytics')}
        >
          Analytics
        </button>
      </div>

      {tab === 'analytics' ? (
        <AnalyticsTab podId={id} />
      ) : (
        <>
          {showAdd && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 style={{ marginTop: 0 }}>Share a Resource</h3>
              <form onSubmit={handleCreateResource}>
                <div className="row">
                  <div className="field" style={{ flex: '2 1 260px' }}>
                    <label htmlFor="res-title">Title</label>
                    <input
                      id="res-title"
                      className="input"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. JWT Auth Middleware Notes"
                      required
                    />
                  </div>
                  <div className="field" style={{ flex: '1 1 140px' }}>
                    <label htmlFor="res-type">Type</label>
                    <select
                      id="res-type"
                      className="select"
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                    >
                      <option value="note">Note</option>
                      <option value="link">Link</option>
                      <option value="file">File URL</option>
                    </select>
                  </div>
                </div>

                {type === 'note' ? (
                  <div className="field">
                    <label htmlFor="res-content">Note Content</label>
                    <textarea
                      id="res-content"
                      className="textarea"
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Write your notes, decisions, or code snippets..."
                      required
                    />
                  </div>
                ) : (
                  <div className="field">
                    <label htmlFor="res-url">{type === 'link' ? 'Link URL' : 'File URL'}</label>
                    <input
                      id="res-url"
                      className="input"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://..."
                      required
                    />
                  </div>
                )}

                <div className="field">
                  <label htmlFor="res-tags">Tags (comma separated)</label>
                  <input
                    id="res-tags"
                    className="input"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="backend, auth, mongodb"
                  />
                </div>

                <button type="submit" className="btn" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Resource'}
                </button>
              </form>
            </div>
          )}

          <div className="card" style={{ marginBottom: 18 }}>
            <form onSubmit={handleSearch} className="row">
              <div style={{ flex: '1 1 260px', position: 'relative' }}>
                <input
                  className="input"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search resources with MongoDB full-text search..."
                />
              </div>
              <button type="submit" className="btn">
                <Search size={15} /> Search
              </button>
              {(q || selectedTag) && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setQ('');
                    setSelectedTag('');
                    loadPodAndResources('', '');
                  }}
                >
                  Clear
                </button>
              )}
            </form>

            {allTags.length > 0 && (
              <div className="row" style={{ marginTop: 12 }}>
                <span className="muted">Filter by tag:</span>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`tag ${selectedTag === tag ? 'active' : ''}`}
                    onClick={() => handleTagToggle(tag)}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {resources.length === 0 ? (
            <div className="card muted">
              No resources found. Add your first note, link, or file above.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {resources.map((res) => (
                <div key={res._id} className="card space-between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div className="row" style={{ marginBottom: 6 }}>
                      <span className="badge row" style={{ gap: 4 }}>
                        {renderTypeIcon(res.type)}
                        {res.type}
                      </span>
                      <Link
                        to={`/resources/${res._id}`}
                        style={{ fontWeight: 600, fontSize: '1.02rem', color: 'var(--text)' }}
                      >
                        {res.title}
                      </Link>
                    </div>

                    {res.type === 'note' ? (
                      <p className="muted" style={{ margin: '0 0 10px' }}>
                        {res.content.length > 180 ? `${res.content.slice(0, 180)}...` : res.content}
                      </p>
                    ) : (
                      <p style={{ margin: '0 0 10px', fontSize: '0.88rem' }}>
                        <a href={res.url} target="_blank" rel="noreferrer">
                          {res.url}
                        </a>
                      </p>
                    )}

                    <div className="row" style={{ gap: 8 }}>
                      {(res.tags || []).map((t) => (
                        <span key={t} className="tag" onClick={() => handleTagToggle(t)}>
                          #{t}
                        </span>
                      ))}
                      <span className="muted" style={{ marginLeft: 'auto' }}>
                        by {res.uploadedBy?.name || 'Member'} ·{' '}
                        {new Date(res.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <Link to={`/resources/${res._id}`} className="btn btn-secondary">
                    Discuss
                  </Link>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
