
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Handshake,
  Bell,
  Plus,
  ArrowRight,
  Clock
} from "lucide-react";
import API from "../services/api";
import { logout } from "../services/session";

export default function Dashboard() {
  const [itemCount, setItemCount] = useState(0);
  const [lendingCount, setLendingCount] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  let firstName = "";
  try {
    firstName = JSON.parse(localStorage.getItem("user") || "{}").name?.trim().split(/\s+/)[0] || "";
  } catch {
    // Dashboard data still loads from the API when the cached profile is unavailable.
  }

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const token = localStorage.getItem("token");

        const config = {
          headers: {
            Authorization: `Bearer ${token}`
          }
        };

        const [itemsRes, lendingsRes, notificationsRes] =
          await Promise.all([
            API.get("/items", config),
            API.get("/lendings", config),
            API.get("/notifications", config)
          ]);

        const items = itemsRes.data.items || [];
        const lendings = lendingsRes.data.lendings || [];
        const notifications =
          notificationsRes.data.notifications || [];

        setItemCount(items.length);
        setLendingCount(lendings.length);
        setNotificationCount(
          notifications.filter((notification) => !notification.isRead).length
        );

        setRecentActivity(lendings.slice(0, 3));
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Failed to load dashboard data"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [refreshKey]);

  return (
    <div className="dashboard-page">
      <aside className="sidebar">
        <h2 className="sidebar-brand">
          WhoHasIt<span>?</span>
        </h2>

        <nav aria-label="Main navigation">
          <Link to="/dashboard" className="active">
            <LayoutDashboard size={19} /> Dashboard
          </Link>
          <Link to="/items">
            <Package size={19} /> My Items
          </Link>
          <Link to="/lendings">
            <Handshake size={19} /> My Lendings
          </Link>
          <Link to="/notifications">
            <Bell size={19} /> Notifications
          </Link>
        </nav>

        <button className="logout-link" onClick={logout}>Log out</button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>Dashboard</h1>
            <p>Welcome to WhoHasIt!</p>
          </div>

          <Link to="/notifications" className="notification-link" aria-label={`${notificationCount} unread notifications`}>
            <Bell size={21} />
            {notificationCount > 0 && <span>{notificationCount}</span>}
          </Link>
        </header>

        {error && <div className="form-error" role="alert"><p>{error}</p><button className="secondary-button" onClick={() => { setLoading(true); setError(""); setRefreshKey((key) => key + 1); }}>Try again</button></div>}

        <section className="welcome-section">
          <div>
            <p className="eyebrow">Your sharing, in one place</p>
            <h2>{firstName ? `Welcome back, ${firstName}.` : "Welcome to WhoHasIt."}</h2>
            <p>
              Keep your belongings organized and know what’s out, who has it, and when it’s due back.
            </p>
            <Link to="/items" className="primary-button">
              Manage your items <ArrowRight size={17} />
            </Link>
          </div>
          <Package size={75} />
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <Package size={25} />
            <h3>{loading ? "…" : error ? "—" : itemCount}</h3>
            <p>Items you own</p>
            <Link to="/items">
              View items <ArrowRight size={15} />
            </Link>
          </div>

          <div className="stat-card">
            <Handshake size={25} />
            <h3>{loading ? "…" : error ? "—" : lendingCount}</h3>
            <p>Lending records</p>
            <Link to="/lendings">
              View lendings <ArrowRight size={15} />
            </Link>
          </div>

          <div className="stat-card">
            <Bell size={25} />
            <h3>{loading ? "…" : error ? "—" : notificationCount}</h3>
            <p>Unread updates</p>
            <Link to="/notifications">
              View updates <ArrowRight size={15} />
            </Link>
          </div>
        </section>

        <section className="activity-section">
          <div className="section-heading">
            <div><p className="eyebrow">At a glance</p><h2>Recent activity</h2></div>
            <Link to="/lendings">Lending history <ArrowRight size={15} /></Link>
          </div>

            {loading ? (
              <p role="status">Loading your activity…</p>
            ) : error ? (
              <p>Your activity is unavailable until the dashboard reloads.</p>
            ) : recentActivity.length === 0 ? (
              <div className="empty-state">
                <Clock size={34} />
                <h3>Your activity will show up here</h3>
                <p>When you lend or borrow something, you’ll find the latest update here.</p>
                <Link to="/items" className="secondary-button">Browse your items</Link>
              </div>
            ) : (
              <div className="activity-list">
                {recentActivity.map((lending) => {
                  const state = lending.status === "returned"
                    ? "Returned"
                    : lending.borrowerAcknowledged
                      ? "Receipt confirmed"
                      : "Awaiting receipt";
                  return (
                    <div className="activity-row" key={lending._id}>
                      <span className="activity-icon"><Handshake size={18} /></span>
                      <div>
                        <strong>{lending.item?.name || "Item"}</strong>
                        <p>{state} · {lending.status === "returned" ? "Back with its owner" : `Borrowed by ${lending.borrower?.name || "a borrower"}`}</p>
                      </div>
                      <span className={`status-pill ${lending.status === "returned" ? "returned" : "active"}`}>{state}</span>
                    </div>
                  );
                })}
              </div>
            )}
        </section>

        <section className="quick-actions">
          <h2>Quick Actions</h2>
          <Link to="/items">
            <Plus size={18} /> Manage Items
          </Link>
          <Link to="/lendings">
            <Handshake size={18} /> View Lendings
          </Link>
        </section>
      </main>
    </div>
  );
}
