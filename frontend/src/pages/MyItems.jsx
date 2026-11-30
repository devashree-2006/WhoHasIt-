
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard, Package, Handshake, Bell,
  Plus, Trash2, X
} from "lucide-react";
import API from "../services/api";
import { logout } from "../services/session";

export default function MyItems() {
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [lendingItem, setLendingItem] = useState(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [borrowerEmail, setBorrowerEmail] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  const token = localStorage.getItem("token");
  const config = {
    headers: { Authorization: `Bearer ${token}` }
  };

  const fetchItems = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await API.get("/items", config);
      setItems(response.data.items || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load items");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // This async loader sets state after the protected API request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchItems();
    // This page loads once on entry; the loader itself is async.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddItem = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const response = await API.post(
        "/items",
        { name, category, description },
        config
      );

      setItems((prev) => [...prev, response.data.item]);
      setName("");
      setCategory("");
      setDescription("");
      setShowForm(false);
      setError("");
      setMessage("Item added successfully!");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add item");
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = async (id) => {
    if (!window.confirm("Remove this item from your list?")) return;
    setDeletingId(id);
    try {
      await API.delete(`/items/${id}`, config);
      setItems((prev) => prev.filter((item) => item._id !== id));
      setMessage("Item removed successfully!");
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete item");
    } finally {
      setDeletingId("");
    }
  };

const handleLendItem = async (e) => {
  e.preventDefault();
  setSaving(true);

  try {
    await API.post(
      "/lendings",
      {
        itemId: lendingItem._id,
        borrowerEmail,
        expectedReturnDate
      },
      config
    );

    setLendingItem(null);
    setBorrowerEmail("");
    setExpectedReturnDate("");
    setMessage("Item lent successfully!");
    setError("");

    await fetchItems();
  } catch (err) {
    setError(err.response?.data?.message || "Failed to lend item");
  } finally {
    setSaving(false);
  }
};

  const availableItems = items.filter(
    (item) => item.availability === "available"
  ).length;

  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const firstReturnDate = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, "0")}-${String(tomorrowDate.getDate()).padStart(2, "0")}`;

  return (
    <div className="dashboard-page">
      <aside className="sidebar">
        <h2 className="sidebar-brand">WhoHasIt<span>?</span></h2>
        <nav aria-label="Main navigation">
          <Link to="/dashboard"><LayoutDashboard size={19} /> Dashboard</Link>
          <Link to="/items" className="active"><Package size={19} /> My Items</Link>
          <Link to="/lendings"><Handshake size={19} /> My Lendings</Link>
          <Link to="/notifications"><Bell size={19} /> Notifications</Link>
        </nav>
        <button className="logout-link" onClick={logout}>Log out</button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>My Items</h1>
            <p>Manage the belongings you own and share.</p>
          </div>
          <button className="primary-button" onClick={() => { setShowForm((visible) => !visible); setLendingItem(null); }} disabled={saving}>
            <Plus size={18} /> {showForm ? "Close form" : "Add Item"}
          </button>
        </header>

        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="form-notice" role="status">{message}</p>}

        {showForm && (
          <section className="activity-section">
            <div className="dashboard-header">
              <h2>Add New Item</h2>
              <button onClick={() => setShowForm(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddItem}>
              <label htmlFor="item-name">Item Name</label>
              <input id="item-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Enter item name" required />

              <label htmlFor="item-category">Category</label>
              <input id="item-category" value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)} placeholder="Eg: Electronics, Books" required />

              <label htmlFor="item-description">Description</label>
              <textarea id="item-description" value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your item" />

              <button className="primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save Item"}</button>
            </form>
          </section>
        )}

        {lendingItem && (
          <section className="activity-section">
            <div className="dashboard-header">
              <h2>Lend: {lendingItem.name}</h2>
              <button onClick={() => setLendingItem(null)}><X size={20} /></button>
            </div>

            <form onSubmit={handleLendItem}>
              <label htmlFor="borrower-email">Borrower’s email address</label>
              <input
                id="borrower-email"
                type="email"
                autoComplete="email"
                value={borrowerEmail}
                onChange={(e) => setBorrowerEmail(e.target.value)}
                placeholder="name@example.com"
                required
              />

              <label htmlFor="expected-return-date">Expected Return Date</label>
              <input
                id="expected-return-date"
                type="date"
                min={firstReturnDate}
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                required
              />

              <button className="primary-button" type="submit" disabled={saving}>
                {saving ? "Saving…" : "Confirm Lending"}
              </button>
            </form>
          </section>
        )}

        <section className="stats-grid">
          <div className="stat-card">
            <Package size={25} />
            <h3>{loading ? "…" : items.length}</h3>
            <p>Total Items Added</p>
          </div>
          <div className="stat-card">
            <Package size={25} />
            <h3>{loading ? "…" : availableItems}</h3>
            <p>Available Items</p>
          </div>
        </section>

        <section className="activity-section">
          <h2>Your Items</h2>

          {loading ? (
            <p>Loading items...</p>
          ) : error && items.length === 0 ? (
            <div className="empty-state">
              <p>We couldn’t load your items.</p>
              <button className="secondary-button" onClick={fetchItems}>Try again</button>
            </div>
          ) : items.length === 0 ? (
            <div className="empty-state"><h3>No items yet</h3><p>Add an item to start keeping track of things you lend.</p><button className="primary-button" onClick={() => setShowForm(true)}>Add your first item</button></div>
          ) : (
            <div className="stats-grid">
              {items.map((item) => (
                <div className="stat-card" key={item._id}>
                  <Package size={25} />
                  <h3>{item.name}</h3>
                  <p>{item.category}</p>
                  <p>{item.description}</p>
                  <span className={`item-status ${item.availability}`}>{item.availability === "available" ? "Available" : "With borrower"}</span>

                  {item.availability === "available" && (
                    <button className="secondary-button" onClick={() => { setShowForm(false); setLendingItem(item); }}>
                      <Handshake size={16} /> Lend Item
                    </button>
                  )}

                  {item.availability === "available" ? (
                    <button className="secondary-button" disabled={deletingId === item._id} onClick={() => deleteItem(item._id)}>
                      <Trash2 size={16} /> {deletingId === item._id ? "Removing…" : "Remove"}
                    </button>
                  ) : <p className="muted-note">You can remove this item after it’s returned.</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
