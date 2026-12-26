import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FolderPlus, KeyRound, Lock, Globe, Users } from 'lucide-react';
import { api } from '../api';
import InviteCodePill from '../components/InviteCodePill';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const [myPods, setMyPods] = useState([]);
  const [allPods, setAllPods] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [inviteInput, setInviteInput] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [joiningByCode, setJoiningByCode] = useState(false);

  const loadPods = async () => {
    try {
      const [mineRes, allRes] = await Promise.all([api.getPods('mine'), api.getPods('all')]);
      setMyPods(mineRes.pods);
      setAllPods(allRes.pods);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPods();
  }, []);

  const handleCreatePod = async (e) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      await api.createPod({ name, description, visibility });
      setName('');
      setDescription('');
      setVisibility('public');
      await loadPods();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (podId) => {
    setError('');
    try {
      await api.joinPod(podId);
      await loadPods();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleJoinByCode = async (e) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    setError('');
    setNotice('');
    setJoiningByCode(true);
    try {
      const res = await api.joinPodByCode(inviteInput.trim());
      setInviteInput('');
      if (res.status === 'pending') {
        setNotice(res.message || 'Join request sent. Waiting for pod owner approval.');
      } else {
        await loadPods();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setJoiningByCode(false);
    }
  };

  const myPodIds = new Set(myPods.map((p) => p._id));
  const discoverPods = allPods.filter((p) => !myPodIds.has(p._id));

  return (
    <div className="container">
      <div className="space-between" style={{ marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>Your Study Pods</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Organize notes, links, and discussions with your team.
          </p>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}
      {notice && (
        <div
          style={{
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            padding: '10px 12px',
            borderRadius: 8,
            fontSize: '0.88rem',
            marginBottom: 14,
          }}
        >
          {notice}
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <FolderPlus size={18} color="#2563eb" />
          Create a New Pod
        </h3>
        <form onSubmit={handleCreatePod} className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: '1 1 200px', marginBottom: 0 }}>
            <label htmlFor="pod-name">Pod Name</label>
            <input
              id="pod-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. SIH Hackathon Team"
              required
            />
          </div>
          <div className="field" style={{ flex: '2 1 240px', marginBottom: 0 }}>
            <label htmlFor="pod-desc">Description</label>
            <input
              id="pod-desc"
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Architecture docs, API links, and sprint notes"
            />
          </div>
          <div className="field" style={{ flex: '0 1 130px', marginBottom: 0 }}>
            <label htmlFor="pod-visibility">Visibility</label>
            <select
              id="pod-visibility"
              className="select"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
            >
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </div>
          <button type="submit" className="btn" disabled={creating}>
            {creating ? 'Creating...' : 'Create Pod'}
          </button>
        </form>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <form onSubmit={handleJoinByCode} className="row" style={{ alignItems: 'center' }}>
          <KeyRound size={17} color="#2563eb" />
          <strong style={{ fontSize: '0.92rem' }}>Have a private pod invite code?</strong>
          <input
            className="input"
            style={{ maxWidth: 220 }}
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            placeholder="e.g. A1B2C3D4"
          />
          <button type="submit" className="btn btn-secondary" disabled={joiningByCode}>
            {joiningByCode ? 'Joining...' : 'Join Private Pod'}
          </button>
        </form>
      </div>

      {loading ? (
        <p className="muted">Loading pods...</p>
      ) : (
        <>
          <h2 style={{ fontSize: '1.05rem', marginBottom: 12 }}>My Pods ({myPods.length})</h2>
          {myPods.length === 0 ? (
            <div className="card muted" style={{ marginBottom: 24 }}>
              You haven&apos;t joined any pods yet. Create one above or join an existing pod below.
            </div>
          ) : (
            <div className="grid-2" style={{ marginBottom: 28 }}>
              {myPods.map((pod) => (
                <div key={pod._id} className="card space-between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                      <h3 style={{ margin: 0 }}>{pod.name}</h3>
                      <span className="badge row" style={{ gap: 4 }}>
                        {pod.visibility === 'private' ? <Lock size={11} /> : <Globe size={11} />}
                        {pod.visibility || 'public'}
                      </span>
                    </div>
                    <p className="muted" style={{ margin: '0 0 10px' }}>
                      {pod.description || 'No description'}
                    </p>
                    <div className="muted row" style={{ gap: 6 }}>
                      <Users size={14} />
                      <span>{pod.members?.length || 1} members</span>
                      <span>
                        · Owner: <strong>{pod.createdBy?.name || 'Unknown'}</strong>
                      </span>
                      {String(pod.createdBy?._id || pod.createdBy) === String(user?._id) && (
                        <span className="badge">You</span>
                      )}
                      {pod.pendingMembers?.length > 0 && (
                        <span
                          className="badge"
                          style={{ background: '#fef3c7', color: '#92400e' }}
                        >
                          {pod.pendingMembers.length} pending
                        </span>
                      )}
                    </div>
                    {pod.visibility === 'private' && pod.inviteCode && (
                      <div className="muted row" style={{ marginTop: 8, fontSize: '0.82rem', gap: 6 }}>
                        <span>Invite:</span>
                        <InviteCodePill code={pod.inviteCode} />
                      </div>
                    )}
                  </div>
                  <Link to={`/pods/${pod._id}`} className="btn btn-secondary">
                    Open <ArrowRight size={14} />
                  </Link>
                </div>
              ))}
            </div>
          )}

          {discoverPods.length > 0 && (
            <>
              <h2 style={{ fontSize: '1.05rem', marginBottom: 12 }}>
                Discover Public Pods ({discoverPods.length})
              </h2>
              <div className="grid-2">
                {discoverPods.map((pod) => (
                  <div key={pod._id} className="card space-between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                        <h3 style={{ margin: 0 }}>{pod.name}</h3>
                        <span className="badge row" style={{ gap: 4 }}>
                          <Globe size={11} /> public
                        </span>
                      </div>
                      <p className="muted" style={{ margin: '0 0 12px' }}>
                        {pod.description || 'No description'}
                      </p>
                      <div className="muted row" style={{ gap: 6 }}>
                        <Users size={14} />
                        <span>{pod.members?.length || 1} members</span>
                        <span>
                          · Owner: <strong>{pod.createdBy?.name || 'Unknown'}</strong>
                        </span>
                      </div>
                    </div>
                    <button type="button" className="btn" onClick={() => handleJoin(pod._id)}>
                      Join Pod
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
