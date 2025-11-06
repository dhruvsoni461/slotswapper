import express from 'express';
import getDb from '../database';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Get all swappable slots from other users
router.get('/swappable-slots', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    
    // Get all swappable slots that don't belong to the current user
    const slots = db.prepare(`
      SELECT 
        e.*,
        u.name as ownerName,
        u.email as ownerEmail
      FROM events e
      JOIN users u ON e.userId = u.id
      WHERE e.status = 'SWAPPABLE' AND e.userId != ?
      ORDER BY e.startTime ASC
    `).all(userId);
    
    res.json(slots);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create a swap request
router.post('/swap-request', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    const { mySlotId, theirSlotId } = req.body;

    if (!mySlotId || !theirSlotId) {
      return res.status(400).json({ error: 'mySlotId and theirSlotId are required' });
    }

    // Verify both slots exist and are SWAPPABLE
    const mySlot = db.prepare('SELECT * FROM events WHERE id = ? AND userId = ?')
      .get(mySlotId, userId) as any;
    
    if (!mySlot) {
      return res.status(404).json({ error: 'Your slot not found' });
    }

    if (mySlot.status !== 'SWAPPABLE') {
      return res.status(400).json({ error: 'Your slot must be SWAPPABLE' });
    }

    const theirSlot = db.prepare('SELECT * FROM events WHERE id = ?')
      .get(theirSlotId) as any;
    
    if (!theirSlot) {
      return res.status(404).json({ error: 'Target slot not found' });
    }

    if (theirSlot.userId === userId) {
      return res.status(400).json({ error: 'Cannot swap with your own slot' });
    }

    if (theirSlot.status !== 'SWAPPABLE') {
      return res.status(400).json({ error: 'Target slot must be SWAPPABLE' });
    }

    // Check if there's already a pending swap request for either slot
    const existingRequest = db.prepare(`
      SELECT * FROM swap_requests 
      WHERE (requesterSlotId = ? OR targetSlotId = ? OR requesterSlotId = ? OR targetSlotId = ?)
      AND status = 'PENDING'
    `).get(mySlotId, mySlotId, theirSlotId, theirSlotId) as any;

    if (existingRequest) {
      return res.status(400).json({ error: 'One of these slots already has a pending swap request' });
    }

    // Create swap request
    const result = db.prepare(`
      INSERT INTO swap_requests (requesterSlotId, targetSlotId, requesterUserId, targetUserId, status)
      VALUES (?, ?, ?, ?, 'PENDING')
    `).run(mySlotId, theirSlotId, userId, theirSlot.userId);

    // Update both slots to SWAP_PENDING
    db.prepare('UPDATE events SET status = ? WHERE id = ?').run('SWAP_PENDING', mySlotId);
    db.prepare('UPDATE events SET status = ? WHERE id = ?').run('SWAP_PENDING', theirSlotId);

    const swapRequest = db.prepare('SELECT * FROM swap_requests WHERE id = ?')
      .get(result.lastInsertRowid);
    
    res.status(201).json(swapRequest);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get swap requests (incoming and outgoing)
router.get('/swap-requests', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    
    // Incoming requests (where user is the target)
    const incoming = db.prepare(`
      SELECT 
        sr.*,
        e1.title as requesterSlotTitle,
        e1.startTime as requesterSlotStart,
        e1.endTime as requesterSlotEnd,
        u1.name as requesterName,
        e2.title as targetSlotTitle,
        e2.startTime as targetSlotStart,
        e2.endTime as targetSlotEnd
      FROM swap_requests sr
      JOIN events e1 ON sr.requesterSlotId = e1.id
      JOIN events e2 ON sr.targetSlotId = e2.id
      JOIN users u1 ON sr.requesterUserId = u1.id
      WHERE sr.targetUserId = ? AND sr.status = 'PENDING'
      ORDER BY sr.createdAt DESC
    `).all(userId);

    // Outgoing requests (where user is the requester)
    const outgoing = db.prepare(`
      SELECT 
        sr.*,
        e1.title as requesterSlotTitle,
        e1.startTime as requesterSlotStart,
        e1.endTime as requesterSlotEnd,
        e2.title as targetSlotTitle,
        e2.startTime as targetSlotStart,
        e2.endTime as targetSlotEnd,
        u2.name as targetName
      FROM swap_requests sr
      JOIN events e1 ON sr.requesterSlotId = e1.id
      JOIN events e2 ON sr.targetSlotId = e2.id
      JOIN users u2 ON sr.targetUserId = u2.id
      WHERE sr.requesterUserId = ?
      ORDER BY sr.createdAt DESC
    `).all(userId);

    res.json({ incoming, outgoing });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Respond to a swap request
router.post('/swap-response/:requestId', (req: AuthRequest, res) => {
  try {
    const db = getDb();
    const userId = req.userId!;
    const requestId = parseInt(req.params.requestId);
    const { accepted } = req.body;

    if (typeof accepted !== 'boolean') {
      return res.status(400).json({ error: 'accepted must be a boolean' });
    }

    // Get the swap request
    const swapRequest = db.prepare('SELECT * FROM swap_requests WHERE id = ?')
      .get(requestId) as any;
    
    if (!swapRequest) {
      return res.status(404).json({ error: 'Swap request not found' });
    }

    // Verify the user is the target of this request
    if (swapRequest.targetUserId !== userId) {
      return res.status(403).json({ error: 'You can only respond to requests sent to you' });
    }

    // Verify the request is still pending
    if (swapRequest.status !== 'PENDING') {
      return res.status(400).json({ error: 'This swap request has already been processed' });
    }

    if (accepted) {
      // ACCEPTED: Exchange the owners of the two slots
      const transaction = db.transaction(() => {
        // Get both slots
        const requesterSlot = db.prepare('SELECT * FROM events WHERE id = ?')
          .get(swapRequest.requesterSlotId) as any;
        const targetSlot = db.prepare('SELECT * FROM events WHERE id = ?')
          .get(swapRequest.targetSlotId) as any;

        // Exchange the userIds
        db.prepare('UPDATE events SET userId = ?, status = ? WHERE id = ?')
          .run(targetSlot.userId, 'BUSY', requesterSlot.id);
        db.prepare('UPDATE events SET userId = ?, status = ? WHERE id = ?')
          .run(requesterSlot.userId, 'BUSY', targetSlot.id);

        // Update swap request status
        db.prepare('UPDATE swap_requests SET status = ? WHERE id = ?')
          .run('ACCEPTED', requestId);
      });

      transaction();
    } else {
      // REJECTED: Set both slots back to SWAPPABLE
      const transaction = db.transaction(() => {
        db.prepare('UPDATE events SET status = ? WHERE id = ?')
          .run('SWAPPABLE', swapRequest.requesterSlotId);
        db.prepare('UPDATE events SET status = ? WHERE id = ?')
          .run('SWAPPABLE', swapRequest.targetSlotId);
        
        db.prepare('UPDATE swap_requests SET status = ? WHERE id = ?')
          .run('REJECTED', requestId);
      });

      transaction();
    }

    const updatedRequest = db.prepare('SELECT * FROM swap_requests WHERE id = ?')
      .get(requestId);
    
    res.json(updatedRequest);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

