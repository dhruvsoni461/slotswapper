import express from 'express';
import getDb from '../database';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Get all events for the logged-in user
router.get('/', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    const events = db.prepare('SELECT * FROM events WHERE userId = ? ORDER BY startTime ASC')
      .all(userId);
    res.json(events);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get a single event
router.get('/:id', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    const eventId = parseInt(req.params.id);
    
    const event = db.prepare('SELECT * FROM events WHERE id = ? AND userId = ?')
      .get(eventId, userId) as any;
    
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    
    res.json(event);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new event
router.post('/', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    const { title, startTime, endTime, status = 'BUSY' } = req.body;

    if (!title || !startTime || !endTime) {
      return res.status(400).json({ error: 'Title, startTime, and endTime are required' });
    }

    if (!['BUSY', 'SWAPPABLE', 'SWAP_PENDING'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const result = db.prepare(
      'INSERT INTO events (title, startTime, endTime, status, userId) VALUES (?, ?, ?, ?, ?)'
    ).run(title, startTime, endTime, status, userId);

    const event = db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(event);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update an event
router.put('/:id', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    const eventId = parseInt(req.params.id);
    const { title, startTime, endTime, status } = req.body;

    // Check if event exists and belongs to user
    const existingEvent = db.prepare('SELECT * FROM events WHERE id = ? AND userId = ?')
      .get(eventId, userId) as any;
    
    if (!existingEvent) {
      return res.status(404).json({ error: 'Event not found' });
    }

    // If status is being changed, validate it
    if (status && !['BUSY', 'SWAPPABLE', 'SWAP_PENDING'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    // Build update query dynamically
    const updates: string[] = [];
    const values: any[] = [];

    if (title !== undefined) {
      updates.push('title = ?');
      values.push(title);
    }
    if (startTime !== undefined) {
      updates.push('startTime = ?');
      values.push(startTime);
    }
    if (endTime !== undefined) {
      updates.push('endTime = ?');
      values.push(endTime);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      values.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(eventId, userId);
    const query = `UPDATE events SET ${updates.join(', ')} WHERE id = ? AND userId = ?`;
    
    db.prepare(query).run(...values);

    const updatedEvent = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    res.json(updatedEvent);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete an event
router.delete('/:id', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    const eventId = parseInt(req.params.id);

    // Check if event exists and belongs to user
    const existingEvent = db.prepare('SELECT * FROM events WHERE id = ? AND userId = ?')
      .get(eventId, userId) as any;
    
    if (!existingEvent) {
      return res.status(404).json({ error: 'Event not found' });
    }

    db.prepare('DELETE FROM events WHERE id = ? AND userId = ?').run(eventId, userId);
    res.json({ message: 'Event deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

