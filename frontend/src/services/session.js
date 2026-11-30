import API from "./api";

export async function logout() {
  const token = localStorage.getItem("token");
  try {
    if (token) await API.post("/auth/logout", {}, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    // Clear the local session even if the server cannot be reached.
  } finally {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.replace("/login");
  }
}
