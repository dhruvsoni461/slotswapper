import { useState, useEffect } from 'react';
import axios from 'axios';
import Navbar from '../components/Navbar';

interface SwapRequest {
  id: number;
  requesterSlotId: number;
  targetSlotId: number;
  requesterUserId: number;
  targetUserId: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  requesterSlotTitle?: string;
  requesterSlotStart?: string;
  requesterSlotEnd?: string;
  requesterName?: string;
  targetSlotTitle?: string;
  targetSlotStart?: string;
  targetSlotEnd?: string;
  targetName?: string;
}

function Requests() {
  const [incoming, setIncoming] = useState<SwapRequest[]>([]);
  const [outgoing, setOutgoing] = useState<SwapRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchRequests();
    // Poll for updates every 5 seconds
    const interval = setInterval(fetchRequests, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchRequests = async () => {
    try {
      const response = await axios.get('/api/swap-requests');
      setIncoming(response.data.incoming);
      setOutgoing(response.data.outgoing);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch swap requests');
    } finally {
      setLoading(false);
    }
  };

  const handleSwapResponse = async (requestId: number, accepted: boolean) => {
    setError('');
    try {
      await axios.post(`/api/swap-response/${requestId}`, { accepted });
      fetchRequests();
      // Also refresh events in case user navigates back to dashboard
      window.dispatchEvent(new Event('refresh-events'));
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to respond to swap request');
    }
  };

  const formatDateTime = (dateTime: string) => {
    const date = new Date(dateTime);
    return date.toLocaleString();
  };

  return (
    <div>
      <Navbar />
      <div className="container">
        <h2>Swap Requests</h2>
        {error && <div className="error">{error}</div>}

        {loading ? (
          <div className="loading">Loading requests...</div>
        ) : (
          <>
            <div className="card" style={{ marginBottom: '2rem' }}>
              <h3>Incoming Requests</h3>
              {incoming.length === 0 ? (
                <div className="empty-state">
                  <p>No incoming swap requests.</p>
                </div>
              ) : (
                incoming.map((request) => (
                  <div key={request.id} className="request-item">
                    <h4>Swap Request from {request.requesterName}</h4>
                    <p>
                      <strong>They want:</strong> {request.targetSlotTitle} ({formatDateTime(request.targetSlotStart!)} - {formatDateTime(request.targetSlotEnd!)})
                    </p>
                    <p>
                      <strong>They offer:</strong> {request.requesterSlotTitle} ({formatDateTime(request.requesterSlotStart!)} - {formatDateTime(request.requesterSlotEnd!)})
                    </p>
                    <div className="request-actions">
                      <button
                        className="btn btn-success"
                        onClick={() => handleSwapResponse(request.id, true)}
                      >
                        Accept
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={() => handleSwapResponse(request.id, false)}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="card">
              <h3>Outgoing Requests</h3>
              {outgoing.length === 0 ? (
                <div className="empty-state">
                  <p>No outgoing swap requests.</p>
                </div>
              ) : (
                outgoing.map((request) => (
                  <div key={request.id} className="request-item">
                    <h4>Swap Request to {request.targetName}</h4>
                    <p>
                      <strong>You want:</strong> {request.targetSlotTitle} ({formatDateTime(request.targetSlotStart!)} - {formatDateTime(request.targetSlotEnd!)})
                    </p>
                    <p>
                      <strong>You offer:</strong> {request.requesterSlotTitle} ({formatDateTime(request.requesterSlotStart!)} - {formatDateTime(request.requesterSlotEnd!)})
                    </p>
                    <p>
                      <strong>Status:</strong> <span className={`event-status status-${request.status.toLowerCase()}`}>
                        {request.status}
                      </span>
                    </p>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Requests;

