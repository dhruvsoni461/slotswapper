import * as fs from 'fs';
import * as path from 'path';

export interface User {
  id: number;
  name: string;
  email: string;
  password: string;
  createdAt: string;
}

export interface Event {
  id: number;
  title: string;
  startTime: string;
  endTime: string;
  status: 'BUSY' | 'SWAPPABLE' | 'SWAP_PENDING';
  userId: number;
  createdAt: string;
}

export interface SwapRequest {
  id: number;
  requesterSlotId: number;
  targetSlotId: number;
  requesterUserId: number;
  targetUserId: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  createdAt: string;
}

interface DatabaseData {
  users: User[];
  events: Event[];
  swapRequests: SwapRequest[];
  nextUserId: number;
  nextEventId: number;
  nextSwapRequestId: number;
}

const dbPath = path.join(__dirname, '..', 'slotswapper.json');

function loadDatabase(): DatabaseData {
  if (fs.existsSync(dbPath)) {
    const data = fs.readFileSync(dbPath, 'utf-8');
    return JSON.parse(data);
  }
  return {
    users: [],
    events: [],
    swapRequests: [],
    nextUserId: 1,
    nextEventId: 1,
    nextSwapRequestId: 1
  };
}

function saveDatabase(data: DatabaseData) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

class DatabaseWrapper {
  private data: DatabaseData;

  constructor() {
    this.data = loadDatabase();
  }

  exec(sql: string) {
    // Parse and execute SQL - simplified for our use case
    // We'll handle CREATE TABLE statements
    if (sql.includes('CREATE TABLE IF NOT EXISTS')) {
      // Tables are created implicitly, so we just ensure the structure exists
      return;
    }
  }

  prepare(sql: string) {
    return new StatementWrapper(this, sql);
  }

  transaction(callback: () => void) {
    callback();
    this.save();
  }

  save() {
    saveDatabase(this.data);
  }

  getData(): DatabaseData {
    return this.data;
  }
}

class StatementWrapper {
  private db: DatabaseWrapper;
  private sql: string;

  constructor(database: DatabaseWrapper, sql: string) {
    this.db = database;
    this.sql = sql;
  }

  get(...params: any[]): any {
    const data = this.db.getData();
    const sql = this.sql.toLowerCase().trim();

    if (sql.startsWith('select')) {
      if (sql.includes('from users') && sql.includes('where email')) {
        return data.users.find(u => u.email === params[0]) || null;
      }
      if (sql.includes('from events') && sql.includes('where id') && sql.includes('and userid')) {
        return data.events.find(e => e.id === params[0] && e.userId === params[1]) || null;
      }
      if (sql.includes('from events') && sql.includes('where id')) {
        return data.events.find(e => e.id === params[0]) || null;
      }
      if (sql.includes('from swap_requests') && sql.includes('where id')) {
        return data.swapRequests.find(sr => sr.id === params[0]) || null;
      }
      if (sql.includes('from swap_requests') && sql.includes('where (requester') && sql.includes('or target')) {
        const [id1, id2, id3, id4] = params;
        return data.swapRequests.find(sr => 
          (sr.requesterSlotId === id1 || sr.targetSlotId === id2 || 
           sr.requesterSlotId === id3 || sr.targetSlotId === id4) && 
          sr.status === 'PENDING'
        ) || null;
      }
    }
    return null;
  }

  all(...params: any[]): any[] {
    const data = this.db.getData();
    const sql = this.sql.toLowerCase().trim();

    if (sql.startsWith('select')) {
      if (sql.includes('from events') && sql.includes('where userid') && sql.includes('order by')) {
        return data.events.filter(e => e.userId === params[0])
          .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
      }
      if (sql.includes('from events e') && sql.includes('join users u') && 
          sql.includes('where e.status') && sql.includes('and e.userid !=')) {
        const userId = params[0];
        return data.events
          .filter(e => e.status === 'SWAPPABLE' && e.userId !== userId)
          .map(e => {
            const user = data.users.find(u => u.id === e.userId);
            return {
              ...e,
              ownerName: user?.name || '',
              ownerEmail: user?.email || ''
            };
          })
          .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
      }
      if (sql.includes('from swap_requests sr') && sql.includes('where sr.targetuserid') && sql.includes('and sr.status')) {
        const userId = params[0];
        return data.swapRequests
          .filter(sr => sr.targetUserId === userId && sr.status === 'PENDING')
          .map(sr => {
            const requesterSlot = data.events.find(e => e.id === sr.requesterSlotId);
            const targetSlot = data.events.find(e => e.id === sr.targetSlotId);
            const requester = data.users.find(u => u.id === sr.requesterUserId);
            return {
              ...sr,
              requesterSlotTitle: requesterSlot?.title,
              requesterSlotStart: requesterSlot?.startTime,
              requesterSlotEnd: requesterSlot?.endTime,
              requesterName: requester?.name,
              targetSlotTitle: targetSlot?.title,
              targetSlotStart: targetSlot?.startTime,
              targetSlotEnd: targetSlot?.endTime
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
      if (sql.includes('from swap_requests sr') && sql.includes('where sr.requesteruserid')) {
        const userId = params[0];
        return data.swapRequests
          .filter(sr => sr.requesterUserId === userId)
          .map(sr => {
            const requesterSlot = data.events.find(e => e.id === sr.requesterSlotId);
            const targetSlot = data.events.find(e => e.id === sr.targetSlotId);
            const target = data.users.find(u => u.id === sr.targetUserId);
            return {
              ...sr,
              requesterSlotTitle: requesterSlot?.title,
              requesterSlotStart: requesterSlot?.startTime,
              requesterSlotEnd: requesterSlot?.endTime,
              targetSlotTitle: targetSlot?.title,
              targetSlotStart: targetSlot?.startTime,
              targetSlotEnd: targetSlot?.endTime,
              targetName: target?.name
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
    }
    return [];
  }

  run(...params: any[]): { lastInsertRowid: number; changes: number } {
    const data = this.db.getData();
    const sql = this.sql.toLowerCase().trim();
    let lastInsertRowid = 0;
    let changes = 0;

    if (sql.startsWith('insert')) {
      if (sql.includes('into users')) {
        const user: User = {
          id: data.nextUserId++,
          name: params[0],
          email: params[1],
          password: params[2],
          createdAt: new Date().toISOString()
        };
        data.users.push(user);
        lastInsertRowid = user.id;
        changes = 1;
      } else if (sql.includes('into events')) {
        const event: Event = {
          id: data.nextEventId++,
          title: params[0],
          startTime: params[1],
          endTime: params[2],
          status: params[3],
          userId: params[4],
          createdAt: new Date().toISOString()
        };
        data.events.push(event);
        lastInsertRowid = event.id;
        changes = 1;
      } else if (sql.includes('into swap_requests')) {
        const swapRequest: SwapRequest = {
          id: data.nextSwapRequestId++,
          requesterSlotId: params[0],
          targetSlotId: params[1],
          requesterUserId: params[2],
          targetUserId: params[3],
          status: params[4],
          createdAt: new Date().toISOString()
        };
        data.swapRequests.push(swapRequest);
        lastInsertRowid = swapRequest.id;
        changes = 1;
      }
    } else if (sql.startsWith('update')) {
      if (sql.includes('events set status') && sql.includes('where id')) {
        const status = params[0];
        const id = params[1];
        const event = data.events.find(e => e.id === id);
        if (event) {
          event.status = status as any;
          changes = 1;
        }
      } else if (sql.includes('events set') && sql.includes('where id') && sql.includes('and userid')) {
        // Handle dynamic updates - parse the SQL to extract field names and values
        const originalSql = this.sql;
        const eventId = params[params.length - 2];
        const userId = params[params.length - 1];
        const event = data.events.find(e => e.id === eventId && e.userId === userId);
        
        if (event) {
          // Parse SET clause to find which fields to update
          const setMatch = originalSql.match(/SET\s+(.+?)\s+WHERE/i);
          if (setMatch) {
            const setClause = setMatch[1];
            const fields = setClause.split(',').map(f => f.trim());
            
            let paramIndex = 0;
            for (const field of fields) {
              if (field.includes('title = ?')) {
                event.title = params[paramIndex++];
              } else if (field.includes('startTime = ?')) {
                event.startTime = params[paramIndex++];
              } else if (field.includes('endTime = ?')) {
                event.endTime = params[paramIndex++];
              } else if (field.includes('status = ?')) {
                event.status = params[paramIndex++] as any;
              }
            }
          }
          changes = 1;
        }
      } else if (sql.includes('events set userid') && sql.includes('where id')) {
        const userId = params[0];
        const status = params[1];
        const id = params[2];
        const event = data.events.find(e => e.id === id);
        if (event) {
          event.userId = userId;
          event.status = status as any;
          changes = 1;
        }
      } else if (sql.includes('swap_requests set status') && sql.includes('where id')) {
        const status = params[0];
        const id = params[1];
        const swapRequest = data.swapRequests.find(sr => sr.id === id);
        if (swapRequest) {
          swapRequest.status = status as any;
          changes = 1;
        }
      }
    } else if (sql.startsWith('delete')) {
      if (sql.includes('from events') && sql.includes('where id') && sql.includes('and userid')) {
        const id = params[0];
        const userId = params[1];
        const index = data.events.findIndex(e => e.id === id && e.userId === userId);
        if (index !== -1) {
          data.events.splice(index, 1);
          changes = 1;
        }
      }
    }

    this.db.save();
    return { lastInsertRowid, changes };
  }
}

let dbInstance: DatabaseWrapper | null = null;

export function initDatabase() {
  if (!dbInstance) {
    dbInstance = new DatabaseWrapper();
    // Initialize tables (structure is handled by the data structure)
    console.log('Database initialized');
  }
}

export default function getDb(): DatabaseWrapper {
  if (!dbInstance) {
    initDatabase();
  }
  return dbInstance!;
}
