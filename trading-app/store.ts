// ─── Simulation result (Result tab) ──────────────────────────────────────────
let _result: any = null;
export function setSimulationResult(data: any) { _result = data; }
export function getSimulationResult()           { return _result;  }

// ─── Paper trading session ────────────────────────────────────────────────────
let _paperSession: any = null;
export function setPaperSession(data: any) { _paperSession = data; }
export function getPaperSession()          { return _paperSession;  }

// ─── Logged-in user ───────────────────────────────────────────────────────────
type User = { id: number; username: string };
let _user: User | null = null;
export function setCurrentUser(user: User | null) { _user = user; }
export function getCurrentUser()                  { return _user;  }
export function clearCurrentUser()                { _user = null;  }