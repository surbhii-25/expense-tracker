// Initial datasets and configuration for the Expense Tracker

const INITIAL_CURRENCIES = {
  Rs: { symbol: "₹", rate: 1.0, format: (val, sym) => `${sym}${val.toLocaleString('en-IN')}` },
  USD: { symbol: "$", rate: 0.012, format: (val, sym) => `${sym}${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
  AED: { symbol: "AED", rate: 0.044, format: (val, sym) => `${sym} ${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
  Euro: { symbol: "€", rate: 0.011, format: (val, sym) => `${sym}${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
  Rub: { symbol: "₽", rate: 1.10, format: (val, sym) => `${val.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${sym}` }
};

const INITIAL_CLIENTS = [
  {
    id: "c1",
    name: "Acree Corporation",
    totalExpenses: 245600,
    paidExpenses: 185600,
    unpaidExpenses: 40000,
    unbilledExpenses: 20000,
    transactions: 45,
    lastExpense: "2025-05-30"
  },
  {
    id: "c2",
    name: "Global Infotech",
    totalExpenses: 198750,
    paidExpenses: 168750,
    unpaidExpenses: 30000,
    unbilledExpenses: 10000,
    transactions: 32,
    lastExpense: "2025-05-29"
  },
  {
    id: "c3",
    name: "Starbright Solutions",
    totalExpenses: 175300,
    paidExpenses: 145300,
    unpaidExpenses: 30000,
    unbilledExpenses: 15000,
    transactions: 28,
    lastExpense: "2025-05-28"
  },
  {
    id: "c4",
    name: "Web Tech Pvt Ltd",
    totalExpenses: 125800,
    paidExpenses: 105800,
    unpaidExpenses: 20000,
    unbilledExpenses: 8000,
    transactions: 21,
    lastExpense: "2025-05-27"
  },
  {
    id: "c5",
    name: "Digital Mavericks Inc",
    totalExpenses: 95400,
    paidExpenses: 75400,
    unpaidExpenses: 20000,
    unbilledExpenses: 12000,
    transactions: 18,
    lastExpense: "2025-05-26"
  },
  {
    id: "c6",
    name: "Future Consultancy",
    totalExpenses: 85600,
    paidExpenses: 80600,
    unpaidExpenses: 5000,
    unbilledExpenses: 3000,
    transactions: 16,
    lastExpense: "2025-05-25"
  },
  {
    id: "c7",
    name: "Orange Tech",
    totalExpenses: 65230,
    paidExpenses: 50230,
    unpaidExpenses: 15000,
    unbilledExpenses: 5450,
    transactions: 12,
    lastExpense: "2025-05-24"
  },
  {
    id: "c8",
    name: "Elite Logistics",
    totalExpenses: 54000,
    paidExpenses: 44000,
    unpaidExpenses: 10000,
    unbilledExpenses: 50000,
    transactions: 8,
    lastExpense: "2025-05-23"
  },
  {
    id: "c9",
    name: "Alpha Design Studio",
    totalExpenses: 45000,
    paidExpenses: 35000,
    unpaidExpenses: 10000,
    unbilledExpenses: 0,
    transactions: 9,
    lastExpense: "2025-05-20"
  },
  {
    id: "c10",
    name: "Vortex Labs",
    totalExpenses: 35000,
    paidExpenses: 30000,
    unpaidExpenses: 5000,
    unbilledExpenses: 0,
    transactions: 7,
    lastExpense: "2025-05-18"
  },
  {
    id: "c11",
    name: "Synergy Ventures",
    totalExpenses: 60000,
    paidExpenses: 55000,
    unpaidExpenses: 5000,
    unbilledExpenses: 0,
    transactions: 11,
    lastExpense: "2025-05-15"
  },
  {
    id: "c12",
    name: "Nexus Retailers",
    totalExpenses: 60000,
    paidExpenses: 45000,
    unpaidExpenses: 15000,
    unbilledExpenses: 0,
    transactions: 14,
    lastExpense: "2025-05-12"
  }
];

const INITIAL_CATEGORIES = [
  { name: "Office Supplies", value: 320000, color: "#3B82F6" },
  { name: "Travel", value: 245000, color: "#EF4444" },
  { name: "Software", value: 215000, color: "#10B981" },
  { name: "Marketing", value: 175000, color: "#8B5CF6" },
  { name: "Professional Fees", value: 125000, color: "#F59E0B" },
  { name: "Others", value: 165680, color: "#6B7280" }
];

const CHART_DATA = {
  daily: {
    labels: ["11 May", "12 May", "13 May", "14 May", "15 May", "16 May", "17 May", "18 May", "19 May", "20 May", "21 May", "22 May", "23 May", "24 May", "25 May", "26 May", "27 May", "28 May", "29 May", "30 May", "31 May"],
    data: [110000, 95000, 130000, 115000, 105000, 140000, 125000, 155000, 130000, 175000, 160000, 195000, 170000, 150000, 165000, 155000, 145000, 130000, 110000, 95000, 85000]
  },
  weekly: {
    labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
    data: [250000, 380000, 420000, 195680]
  },
  monthly: {
    labels: ["Dec", "Jan", "Feb", "Mar", "Apr", "May"],
    data: [980000, 1050000, 1120000, 1080000, 1190000, 1245680]
  }
};

const INITIAL_WEBHOOK_SETTINGS = {
  enabled: true,
  url: "https://api.acme-corp.com/v1/expenses-webhook",
  secret: "whsec_7d6f5a3b2c1e0f9e8d7c6b5a4f3e2d1c",
  events: {
    "expense.created": true,
    "client.added": true,
    "invoice.paid": false
  },
  logs: [
    {
      id: "whlog_1",
      event: "client.added",
      timestamp: "2026-08-03T10:15:30Z",
      status: 200,
      statusText: "OK",
      payload: {
        event: "client.added",
        timestamp: "2026-08-03T10:15:30Z",
        data: {
          id: "c8",
          name: "Elite Logistics",
          totalExpenses: 54000,
          transactions: 8
        }
      }
    },
    {
      id: "whlog_2",
      event: "expense.created",
      timestamp: "2026-08-03T12:30:45Z",
      status: 200,
      statusText: "OK",
      payload: {
        event: "expense.created",
        timestamp: "2026-08-03T12:30:45Z",
        data: {
          clientId: "c1",
          clientName: "Acree Corporation",
          amount: 15000,
          category: "Software",
          description: "Monthly server hosting fee"
        }
      }
    }
  ]
};

// Export to window object for access by app.js
window.ExpenseTrackerData = {
  currencies: INITIAL_CURRENCIES,
  clients: INITIAL_CLIENTS,
  categories: INITIAL_CATEGORIES,
  chartData: CHART_DATA,
  webhookSettings: INITIAL_WEBHOOK_SETTINGS
};
