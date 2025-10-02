import React, { useState, useEffect } from 'react';
import axios from 'axios';

function App() {
  const [page, setPage] = useState('dashboard');
  const [dashboard, setDashboard] = useState({ income:0, expenses:0, profit:0 });

  useEffect(() => {
    const token = localStorage.getItem('token');
    axios.get('/api/dashboard', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => setDashboard(res.data))
      .catch(()=>{});
  }, []);

  return (
    <div style={{ fontFamily: 'Arial', padding: 20 }}>
      <header style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <h1>HVAC Manager</h1>
        <nav>
          <button onClick={()=>setPage('dashboard')}>Dashboard</button>
          <button onClick={()=>setPage('customers')}>Customers</button>
          <button onClick={()=>setPage('jobs')}>Jobs</button>
          <button onClick={()=>setPage('quotations')}>Quotations</button>
          <button onClick={()=>setPage('billing')}>Billing</button>
          <button onClick={()=>setPage('accounting')}>Accounting</button>
          <button onClick={()=>setPage('settings')}>Settings</button>
        </nav>
      </header>

      <main style={{ marginTop:20 }}>
        {page === 'dashboard' && (
          <div>
            <h2>Dashboard</h2>
            <div style={{ display:'flex', gap:20 }}>
              <div style={{ padding:10, border:'1px solid #ccc' }}>Income<br/><strong>₱{dashboard.income}</strong></div>
              <div style={{ padding:10, border:'1px solid #ccc' }}>Expenses<br/><strong>₱{dashboard.expenses}</strong></div>
              <div style={{ padding:10, border:'1px solid #ccc' }}>Profit<br/><strong>₱{dashboard.profit}</strong></div>
            </div>
          </div>
        )}

        {page === 'customers' && <Customers />}
        {page === 'jobs' && <Jobs />}
        {page === 'quotations' && <Quotations />}
        {page === 'billing' && <Billing />}
        {page === 'accounting' && <Accounting />}
        {page === 'settings' && <Settings />}
      </main>
    </div>
  );
}

/* Minimal placeholder components to be expanded */
function Customers() {
  return <div><h2>Customers</h2><p>Use API /api/customers to CRUD customers.</p></div>;
}
function Jobs() { return <div><h2>Job Orders</h2></div>; }
function Quotations() { return <div><h2>Quotations</h2></div>; }
function Billing() { return <div><h2>Billing</h2></div>; }
function Accounting() { return <div><h2>Accounting</h2></div>; }
function Settings() { return <div><h2>Settings</h2></div>; }

export default App;
