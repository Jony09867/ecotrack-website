// Simulated Cloud Backend for EcoTrack Citizen Portal (Demo / Prototype)
// Uses fictional demo profiles and localStorage. No identity or payment service is connected.

const STORAGE_KEY = 'ecotrack_citizen_demo_v2';
const SESSION_KEY = 'ecotrack_active_demo_v2';

export const DEMO_PROFILES = {
  'DEMO-001': {
    demoId: 'DEMO-001', accountId: 'DEMO-HOME-A', fullName: 'Demo Resident A',
    birthDate: 'Not collected', phone: 'Not collected', district: 'Example District',
    mahalla: 'Sample Sector A', address: 'Fictional Home A', residentsCount: 4,
    operator: 'Demo Sanitation Team', assignedTruck: 'Demo Truck 01',
    schedule: 'Mon · Wed · Fri · 09:30', monthlyTariff: 45000,
    balance: -45000, ecoPoints: 340, payments: []
  },
  'DEMO-002': {
    demoId: 'DEMO-002', accountId: 'DEMO-HOME-B', fullName: 'Demo Resident B',
    birthDate: 'Not collected', phone: 'Not collected', district: 'Example District',
    mahalla: 'Sample Sector B', address: 'Fictional Home B', residentsCount: 3,
    operator: 'Demo Sanitation Team', assignedTruck: 'Demo Truck 02',
    schedule: 'Tue · Thu · Sat · 08:45', monthlyTariff: 33750,
    balance: -67500, ecoPoints: 210, payments: []
  },
  'DEMO-003': {
    demoId: 'DEMO-003', accountId: 'DEMO-HOME-C', fullName: 'Demo Resident C',
    birthDate: 'Not collected', phone: 'Not collected', district: 'Example District',
    mahalla: 'Sample Sector C', address: 'Fictional Home C', residentsCount: 5,
    operator: 'Demo Sanitation Team', assignedTruck: 'Demo Truck 03',
    schedule: 'Mon · Wed · Fri · 10:15', monthlyTariff: 56250,
    balance: 12000, ecoPoints: 520, payments: []
  }
};

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...structuredClone(DEMO_PROFILES), ...JSON.parse(raw) };
  } catch {
    // ignore storage issues
  }
  return structuredClone(DEMO_PROFILES);
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

export function formatUzs(amount) {
  const abs = Math.abs(Math.round(amount)).toLocaleString('en-US').replace(/,/g, ' ');
  return `${amount < 0 ? '-' : ''}${abs} UZS`;
}

export const mockServer = {
  getSession() {
    try {
      const id = localStorage.getItem(SESSION_KEY);
      if (!id) return null;
      const db = loadDb();
      return db[id] || null;
    } catch {
      return null;
    }
  },

  logout() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  },

  async loginWithDemoId(rawInput) {
    const clean = String(rawInput || '').trim().toUpperCase();
    await new Promise((r) => setTimeout(r, 350));

    const db = loadDb();
    if (!Object.hasOwn(DEMO_PROFILES, clean)) {
      throw new Error('Select one of the fictional demo profiles. Do not enter a real identity number.');
    }
    try {
      localStorage.setItem(SESSION_KEY, clean);
    } catch {
      // ignore
    }
    return {
      profile: db[clean],
      latencyMs: 118 + Math.floor(Math.random() * 44)
    };
  },

  async submitCitizenReport({ demoId, reason, note }) {
    await new Promise((r) => setTimeout(r, 550));
    const db = loadDb();
    const user = db[demoId];
    if (!user) throw new Error('Session expired.');
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const report = {
      id: `RPT-${Math.floor(1000 + Math.random() * 9000)}`,
      demoId: user.demoId,
      citizenName: user.fullName,
      address: `${user.address}, ${user.district}`,
      mahalla: user.mahalla,
      assignedTruck: user.assignedTruck,
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      reason: reason || 'Missed scheduled pickup',
      note: note?.trim() || user.address,
      status: 'Submitted'
    };
    user.reports = [report, ...(user.reports || [])];
    user.notifications = [
      {
        id: `NTF-${Date.now()}`,
        time: report.date,
        title: `Report ${report.id} submitted`,
        body: `Sent to ${user.operator} for verification.`,
        read: false
      },
      ...(user.notifications || [])
    ];
    saveDb(db);
    return { profile: user, report };
  },

  getAllReports() {
    const db = loadDb();
    const list = [];
    Object.values(db).forEach((u) => {
      (u.reports || []).forEach((r) => {
        list.push({
          ...r,
          demoId: r.demoId || u.demoId,
          citizenName: r.citizenName || u.fullName,
          address: r.address || `${u.address}, ${u.district}`,
          mahalla: r.mahalla || u.mahalla,
          assignedTruck: r.assignedTruck || u.assignedTruck
        });
      });
    });
    if (list.length === 0) {
      list.push({
        id: 'DEMO-RPT-01',
        demoId: 'DEMO-002',
        citizenName: 'Demo Resident B',
        address: 'Fictional Home B, Example District',
        mahalla: 'Sample Sector B',
        assignedTruck: 'Demo Truck 02',
        date: 'Demo date',
        reason: 'Truck skipped our street',
        note: 'Courtyard gate B',
        status: 'Submitted'
      });
    }
    return list;
  },

  async updateReportStatus({ demoId, reportId, nextStatus }) {
    await new Promise((r) => setTimeout(r, 380));
    const db = loadDb();
    const user = db[demoId];
    if (!user) return null;
    const target = (user.reports || []).find((r) => r.id === reportId);
    if (target) {
      target.status = nextStatus;
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const time = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const msgMap = {
        Verified: `Operator verified report ${reportId} against GPS route logs.`,
        Dispatched: `Recovery crew (${user.assignedTruck}) dispatched to ${user.mahalla}.`,
        Resolved: `Missed pickup ${reportId} confirmed cleared by operator.`
      };
      user.notifications = [
        {
          id: `NTF-${Date.now()}`,
          time,
          title: `Report ${reportId}: ${nextStatus}`,
          body: msgMap[nextStatus] || `Status updated to ${nextStatus}.`,
          read: false
        },
        ...(user.notifications || [])
      ];
      saveDb(db);
    }
    return user;
  },

  async redeemEcoPoints({ demoId, points = 200, uzsValue = 5000 }) {
    await new Promise((r) => setTimeout(r, 520));
    const db = loadDb();
    const user = db[demoId];
    if (!user) throw new Error('Session expired.');
    if ((user.ecoPoints || 0) < points) {
      throw new Error(`You need at least ${points} EcoPoints to redeem this reward.`);
    }
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const txn = {
      id: `ECO-${now.getFullYear()}-${Math.floor(100000 + Math.random() * 899999)}`,
      date: dateStr,
      provider: 'EcoRewards',
      amount: uzsValue,
      status: 'Credited',
      note: `Redeemed ${points} EcoPoints cashback`
    };
    user.ecoPoints -= points;
    user.balance += uzsValue;
    user.payments = [txn, ...(user.payments || [])];
    user.notifications = [
      {
        id: `NTF-${Date.now()}`,
        time: dateStr,
        title: `+${formatUzs(uzsValue)} EcoPoints cashback`,
        body: `Redeemed ${points} pts into your utility account balance.`,
        read: false
      },
      ...(user.notifications || [])
    ];
    saveDb(db);
    return { profile: user, transaction: txn };
  },

  markNotificationsRead(demoId) {
    const db = loadDb();
    const user = db[demoId];
    if (!user) return null;
    user.notifications = (user.notifications || []).map((n) => ({ ...n, read: true }));
    saveDb(db);
    return user;
  },

  toggleAlertSetting(demoId, enabled) {
    const db = loadDb();
    const user = db[demoId];
    if (!user) return null;
    user.alertEnabled = Boolean(enabled);
    saveDb(db);
    return user;
  },

  async processPayment({ demoId, amount, provider, note }) {
    await new Promise((r) => setTimeout(r, 950));
    const numAmount = Math.round(Number(amount) || 0);
    if (numAmount < 5000) {
      throw new Error('Minimum payment amount is 5 000 UZS.');
    }

    const db = loadDb();
    const user = db[demoId];
    if (!user) throw new Error('Session expired. Please sign in again.');

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const txn = {
      id: `TXN-${now.getFullYear()}-${Math.floor(100000 + Math.random() * 899999)}`,
      date: dateStr,
      provider,
      amount: numAmount,
      status: 'Paid',
      note: note || `Waste utility fee (${provider})`
    };

    user.balance += numAmount;
    user.ecoPoints += Math.round(numAmount / 1000);
    user.payments = [txn, ...(user.payments || [])];
    user.notifications = [
      {
        id: `NTF-${Date.now()}`,
        time: dateStr,
        title: `Demo payment recorded · ${formatUzs(numAmount)}`,
        body: `Sample receipt ${txn.id} created locally (+${Math.round(numAmount / 1000)} demo EcoPoints).`,
        read: false
      },
      ...(user.notifications || [])
    ];
    saveDb(db);

    return {
      profile: user,
      transaction: txn,
      latencyMs: 164 + Math.floor(Math.random() * 60)
    };
  },

  buildReceiptText(profile, txn) {
    return [
      '==========================================',
      '        ECOTRACK SAMPLE RECEIPT           ',
      '     Smart Waste Coordination Platform    ',
      '==========================================',
      `Transaction ID : ${txn.id}`,
      `Date & Time    : ${txn.date}`,
      `Status         : SIMULATED · NO MONEY MOVED`,
      '------------------------------------------',
      `Citizen        : ${profile.fullName}`,
      `DEMO ID        : ${profile.demoId}`,
      `Account ID     : ${profile.accountId}`,
      `Address        : ${profile.address}`,
      `Operator       : ${profile.operator}`,
      '------------------------------------------',
      `Payment Method : ${txn.provider}`,
      `Amount Paid    : ${formatUzs(txn.amount)}`,
      `Current Balance: ${formatUzs(profile.balance)}`,
      '==========================================',
      'Illustrative demo only. No payment was processed.',
      'ecotrack · group 25 · concept simulation'
    ].join('\n');
  }
};
