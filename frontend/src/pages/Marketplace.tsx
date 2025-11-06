import { useState, useEffect } from 'react';
import axios from 'axios';
import Navbar from '../components/Navbar';

interface SwappableSlot {
  id: number;
  title: string;
  startTime: string;
  endTime: string;
  status: string;
  userId: number;
  ownerName: string;
  ownerEmail: string;
}

interface Event {
  id: number;
  title: string;
  startTime: string;
  endTime: string;
  status: string;
}

function Marketplace() {
  const [slots, setSlots] = useState<SwappableSlot[]>([]);
  const [mySwappableSlots, setMySwappableSlots] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<SwappableSlot | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSlots();
    fetchMySwappableSlots();
  }, []);

  const fetchSlots = async () => {
    try {
      const response = await axios.get('/api/swappable-slots');
      setSlots(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch swappable slots');
    } finally {
      setLoading(false);
    }
  };

  const fetchMySwappableSlots = async () => {
    try {
      const response = await axios.get('/api/events');
      const swappable = response.data.filter((e: Event) => e.status === 'SWAPPABLE');
      setMySwappableSlots(swappable);
    } catch (err: any) {
      console.error('Failed to fetch my swappable slots');
    }
  };

  const handleRequestSwap = (slot: SwappableSlot) => {
    if (mySwappableSlots.length === 0) {
      alert('You need to have at least one swappable slot to request a swap!');
      return;
    }
    setSelectedSlot(slot);
    setShowModal(true);
  };

  const handleConfirmSwap = async (mySlotId: number) => {
    if (!selectedSlot) return;

    setError('');
    try {
      await axios.post('/api/swap-request', {
        mySlotId,
        theirSlotId: selectedSlot.id,
      });
      setShowModal(false);
      setSelectedSlot(null);
      fetchSlots();
      fetchMySwappableSlots();
      alert('Swap request sent successfully!');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to send swap request');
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
        <h2>Marketplace - Available Slots</h2>
        {error && <div className="error">{error}</div>}

        {loading ? (
          <div className="loading">Loading slots...</div>
        ) : slots.length === 0 ? (
          <div className="empty-state">
            <p>No swappable slots available from other users.</p>
          </div>
        ) : (
          <div>
            {slots.map((slot) => (
              <div key={slot.id} className="card">
                <h4>{slot.title}</h4>
                <p>
                  <strong>Time:</strong> {formatDateTime(slot.startTime)} - {formatDateTime(slot.endTime)}
                </p>
                <p>
                  <strong>Owner:</strong> {slot.ownerName} ({slot.ownerEmail})
                </p>
                <button
                  className="btn btn-success"
                  onClick={() => handleRequestSwap(slot)}
                  style={{ marginTop: '1rem' }}
                >
                  Request Swap
                </button>
              </div>
            ))}
          </div>
        )}

        {showModal && selectedSlot && (
          <div className="modal" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <h3>Select Your Slot to Swap</h3>
              <p>
                You want to swap for: <strong>{selectedSlot.title}</strong>
              </p>
              <p>Select one of your swappable slots to offer:</p>
              {mySwappableSlots.length === 0 ? (
                <p className="error">You don't have any swappable slots!</p>
              ) : (
                <div>
                  {mySwappableSlots.map((slot) => (
                    <div key={slot.id} className="event-item">
                      <div className="event-info">
                        <h4>{slot.title}</h4>
                        <p>
                          {formatDateTime(slot.startTime)} - {formatDateTime(slot.endTime)}
                        </p>
                      </div>
                      <button
                        className="btn btn-success"
                        onClick={() => handleConfirmSwap(slot.id)}
                      >
                        Select This Slot
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="modal-actions">
                <button className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Marketplace;

