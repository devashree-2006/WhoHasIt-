
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Handshake,
  Bell,
  CheckCheck,
  Info
} from "lucide-react";
import API from "../services/api";
import { logout } from "../services/session";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const typeLabels = { reminder: "Reminder", extension: "Return date request", return: "Return update", general: "Account update" };

  const markRead = async (id) => {
    setBusyId(id);
    try {
      await API.put(`/notifications/${id}/read`, {}, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      setNotifications((items) => items.map((item) => item._id === id ? { ...item, isRead: true } : item));
      setError("");
    } catch (err) { setError(err.response?.data?.message || "Could not update notification"); }
    finally { setBusyId(""); }
  };

  useEffect(() => {
    const fetchNotifications = async () => {
      setLoading(true);
      setError("");
      try {
        const token = localStorage.getItem("token");

        const response = await API.get("/notifications", {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        setNotifications(response.data.notifications || []);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Failed to load notifications"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchNotifications();
  }, [refreshKey]);

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  return (
    <div className="dashboard-page">
      <aside className="sidebar">
        <h2 className="sidebar-brand">
          WhoHasIt<span>?</span>
        </h2>

        <nav aria-label="Main navigation">
          <Link to="/dashboard">
            <LayoutDashboard size={19} /> Dashboard
          </Link>
          <Link to="/items">
            <Package size={19} /> My Items
          </Link>
          <Link to="/lendings">
            <Handshake size={19} /> My Lendings
          </Link>
          <Link to="/notifications" className="active">
            <Bell size={19} /> Notifications
          </Link>
        </nav>

        <button className="logout-link" onClick={logout}>Log out</button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>Notifications</h1>
            <p>Stay updated about your lending activities.</p>
          </div>
          <Bell size={30} />
        </header>

        <section className="stats-grid">
          <div className="stat-card">
            <Bell size={25} />
            <h3>{loading ? "…" : error ? "—" : notifications.length}</h3>
            <p>Total Notifications</p>
          </div>

          <div className="stat-card">
            <CheckCheck size={25} />
            <h3>{loading ? "…" : error ? "—" : unreadCount}</h3>
            <p>Unread Notifications</p>
          </div>
        </section>

        <section className="activity-section">
          <h2>Recent Notifications</h2>

          {loading ? (
            <p>Loading notifications...</p>
          ) : error ? (
            <div className="empty-state"><p className="form-error" role="alert">{error}</p><button className="secondary-button" onClick={() => setRefreshKey((key) => key + 1)}>Try again</button></div>
          ) : notifications.length === 0 ? (
            <div className="empty-state">
              <Info size={45} />
              <h3>You're all caught up!</h3>
              <p>Your reminders and updates will appear here.</p>
            </div>
          ) : (
            notifications.map((notification) => (
              <div className={`stat-card notification-card${notification.isRead ? "" : " unread"}`} key={notification._id}>
                <Bell size={20} />
                <h3>{notification.message}</h3>
                <p>{typeLabels[notification.type] || "Update"}</p>
                <p>
                  {notification.isRead ? "Read" : "Unread"}
                </p>
                {!notification.isRead && <button className="secondary-button" disabled={busyId === notification._id} onClick={() => markRead(notification._id)}>{busyId === notification._id ? "Saving…" : "Mark as read"}</button>}
              </div>
            ))
          )}
        </section>
      </main>
    </div>
  );
}
