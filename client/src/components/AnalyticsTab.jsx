import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b'];

export default function AnalyticsTab({ podId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getPodAnalytics(podId)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [podId]);

  if (loading) return <p className="muted">Loading pod analytics...</p>;
  if (error) return <div className="error-box">{error}</div>;
  if (!data) return null;

  const { summary, resourcesByTag, resourcesByType, activityByDay } = data;

  return (
    <div>
      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="muted">Total Resources</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>{summary.totalResources}</div>
        </div>
        <div className="card">
          <div className="muted">Total Comments</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>{summary.totalComments}</div>
        </div>
        <div className="card">
          <div className="muted">Pod Members</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>{summary.memberCount}</div>
        </div>
        <div className="card">
          <div className="muted">Top Tag</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>
            {summary.topTag ? `#${summary.topTag}` : '—'}
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Resources per Tag</h3>
          {resourcesByTag.length === 0 ? (
            <p className="muted">Add tagged resources to see tag distribution.</p>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={resourcesByTag}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="tag" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Resources by Type</h3>
          {resourcesByType.length === 0 ? (
            <p className="muted">No resources added yet.</p>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={resourcesByType}
                    dataKey="count"
                    nameKey="type"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {resourcesByType.map((entry, idx) => (
                      <Cell key={entry.type} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Activity by Day</h3>
        {activityByDay.length === 0 ? (
          <p className="muted">No activity recorded yet.</p>
        ) : (
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={activityByDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="resources"
                  stroke="#2563eb"
                  fill="#bfdbfe"
                  name="Resources"
                />
                <Area
                  type="monotone"
                  dataKey="comments"
                  stroke="#10b981"
                  fill="#a7f3d0"
                  name="Comments"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
