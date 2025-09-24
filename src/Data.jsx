import React, { useEffect, useState } from "react";
import axios from "axios";
import "./Data.css";

const BASE_URL = "https://skillswaphub-be-1.onrender.com";

export default function Data() {
  const [users, setUsers] = useState([]);
  const [skillSearch, setSkillSearch] = useState("");
  const [form, setForm] = useState({
    username: "",
    skilltoteach: "",
    skilltolearn: "",
    email: "",
    contact: "", // phone string, will be sent as { phone: "..."}
    shortdescription: "",
  });
  const [loading, setLoading] = useState(false);
  const [editUser, setEditUser] = useState(null); // will store editable fields as strings
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // helpers
  const skillsToArray = (str) => {
    if (!str) return [];
    if (Array.isArray(str)) return str;
    return String(str)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  };
  const skillsToString = (arr) => {
    if (!arr) return "";
    if (Array.isArray(arr)) return arr.join(", ");
    return String(arr);
  };

  // fetch all users
  async function fetchAll() {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}/user/getdata`);
      const fetched = res.data.result || res.data.data || res.data || [];
      setUsers(fetched);
    } catch (err) {
      console.error("Fetch error:", err);
      alert("Could not fetch users. Check backend & CORS.");
    } finally {
      setLoading(false);
    }
  }

  // search by skill (calls backend route, fallback to client-side)
  async function searchBySkill() {
    if (!skillSearch.trim()) {
      fetchAll();
      return;
    }
    setLoading(true);
    try {
      const skill = encodeURIComponent(skillSearch.trim());
      const res = await axios.get(`${BASE_URL}/user/getdata/${skill}`);
      const results = res.data.data || res.data.result || res.data;
      if (!results || results.length === 0) {
        // fallback client-side filter (handles array fields)
        const filtered = users.filter((u) => {
          const teach = skillsToString(u.skilltoteach).toLowerCase();
          const learn = skillsToString(u.skilltolearn).toLowerCase();
          const s = skillSearch.toLowerCase();
          return teach.includes(s) || learn.includes(s) || (u.username || "").toLowerCase().includes(s);
        });
        setUsers(filtered);
      } else {
        setUsers(results);
      }
    } catch (err) {
      console.error("Search error:", err);
      alert(err.response?.data?.message || "No users found with that skill.");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }

  // add user - convert skills to arrays and include required fields
  async function addUser() {
    // validate required fields from schema
    if (
      !form.username ||
      !form.skilltoteach ||
      !form.skilltolearn ||
      !form.email ||
      !form.contact ||
      !form.shortdescription
    ) {
      alert("Fill all fields (username, skills, email, contact, short description).");
      return;
    }

    const payload = {
      username: form.username,
      skilltoteach: skillsToArray(form.skilltoteach),
      skilltolearn: skillsToArray(form.skilltolearn),
      email: form.email,
      contact: { phone: form.contact }, // schema expects Object
      shortdescription: form.shortdescription,
    };

    try {
      const res = await axios.post(`${BASE_URL}/user/postdata`, payload);
      console.log("Add response:", res.data);
      alert("User added!");
      setForm({
        username: "",
        skilltoteach: "",
        skilltolearn: "",
        email: "",
        contact: "",
        shortdescription: "",
      });
      fetchAll();
    } catch (err) {
      console.error("Add error:", err, err.response?.data);
      alert(err.response?.data?.message || "Error adding user.");
    }
  }

  // open edit modal - convert arrays to comma-strings for inputs
  function openEditModal(user) {
    setEditUser({
      _id: user._id,
      username: user.username || "",
      skilltoteach: skillsToString(user.skilltoteach),
      skilltolearn: skillsToString(user.skilltolearn),
      email: user.email || "",
      contact: (user.contact && (user.contact.phone || JSON.stringify(user.contact))) || "",
      shortdescription: user.shortdescription || "",
    });
    setShowModal(true);
  }

  // save edits (convert skill strings back to arrays)
  async function saveEdit() {
    if (!editUser) return;

    // validate required fields present (schema requires all fields)
    if (
      !editUser.username ||
      !editUser.skilltoteach ||
      !editUser.skilltolearn ||
      !editUser.email ||
      !editUser.contact ||
      !editUser.shortdescription
    ) {
      alert("Fill all fields in edit form.");
      return;
    }

    const payload = {
      username: editUser.username,
      skilltoteach: skillsToArray(editUser.skilltoteach),
      skilltolearn: skillsToArray(editUser.skilltolearn),
      email: editUser.email,
      contact: { phone: editUser.contact },
      shortdescription: editUser.shortdescription,
    };

    try {
      const res = await axios.put(`${BASE_URL}/user/updatedata/${editUser._id}`, payload);
      console.log("Edit response:", res.data);
      alert("User updated!");
      setShowModal(false);
      setEditUser(null);
      fetchAll();
    } catch (err) {
      console.error("Save edit error:", err, err.response?.data);
      alert(err.response?.data?.message || "Error updating user.");
    }
  }

  // delete single user by _id
  async function deleteById(id) {
    if (!window.confirm("Delete this user?")) return;
    try {
      const res = await axios.delete(`${BASE_URL}/user/deletedata/${id}`);
      console.log("Delete response:", res.data);
      alert("User deleted!");
      fetchAll();
    } catch (err) {
      console.error("Delete error:", err, err.response?.data);
      alert(err.response?.data?.message || "Error deleting user.");
    }
  }

  // update many users who teach a skill
  async function updateAllBySkill(skillValue) {
    if (!skillValue) {
      alert("Type a skill in the 'Skill to teach' field first");
      return;
    }

    // only include fields user filled in the form
    const payload = {};
    if (form.username) payload.username = form.username;
    if (form.skilltoteach) payload.skilltoteach = skillsToArray(form.skilltoteach);
    if (form.skilltolearn) payload.skilltolearn = skillsToArray(form.skilltolearn);
    if (form.email) payload.email = form.email;
    if (form.contact) payload.contact = { phone: form.contact };
    if (form.shortdescription) payload.shortdescription = form.shortdescription;

    if (Object.keys(payload).length === 0) {
      alert("Fill at least one field to update.");
      return;
    }

    try {
      const res = await axios.put(
        `${BASE_URL}/user/updatedata/skill/${encodeURIComponent(skillValue)}`,
        payload
      );
      console.log("UpdateAll response:", res.data);
      alert("Users updated by skill.");
      fetchAll();
    } catch (err) {
      console.error("UpdateAll error:", err, err.response?.data);
      alert(err.response?.data?.message || "Error updating users by skill.");
    }
  }

  // delete many by skill
  async function deleteAllBySkill(skillValue) {
    if (!skillValue) {
      alert("Type the skill to delete in 'Skill to teach'");
      return;
    }
    if (!window.confirm(`Delete all users with skill '${skillValue}'?`)) return;
    try {
      const res = await axios.delete(
        `${BASE_URL}/user/deletedata/skill/${encodeURIComponent(skillValue)}`
      );
      console.log("DeleteAll response:", res.data);
      alert("Users deleted.");
      fetchAll();
    } catch (err) {
      console.error("DeleteAll error:", err, err.response?.data);
      alert(err.response?.data?.message || "Error deleting users by skill.");
    }
  }

  // format display of skills (array or string)
  function formatSkills(skills) {
    if (!skills) return "—";
    if (Array.isArray(skills)) return skills.join(", ");
    return String(skills).split(",").map((s) => s.trim()).join(", ");
  }

  return (
    <div className="app-root" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
      <div style={{ width: 980 }}>
        <header className="topbar">
          <h1 className="brand">Skill Swap Hub</h1>
          <div className="tag">SOBIKA</div>
        </header>

        <main className="container">
          {/* Add Form */}
          <section className="card form-card">
            <h2>Add / Update All Data</h2>
            <div className="form-grid">
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="Name"
              />
              <input
                value={form.skilltoteach}
                onChange={(e) => setForm({ ...form, skilltoteach: e.target.value })}
                placeholder="Skill to teach "
              />
              <input
                value={form.skilltolearn}
                onChange={(e) => setForm({ ...form, skilltolearn: e.target.value })}
                placeholder="Skill to learn "
              />
              <input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Email"
              />
              <input
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
                placeholder="Contact phone"
              />
              <input
                value={form.shortdescription}
                onChange={(e) => setForm({ ...form, shortdescription: e.target.value })}
                placeholder="Short description"
              />
            </div>
            <div className="actions" style={{ marginTop: 12 }}>
              <button className="btn primary" onClick={addUser}>
                Add
              </button>
              <button className="btn" onClick={() => updateAllBySkill(form.skilltoteach)}>
                Update All by Skill
              </button>
              <button className="btn danger" onClick={() => deleteAllBySkill(form.skilltoteach)}>
                Delete All by Skill
              </button>
              <button
                className="btn"
                onClick={() =>
                  setForm({
                    username: "",
                    skilltoteach: "",
                    skilltolearn: "",
                    email: "",
                    contact: "",
                    shortdescription: "",
                  })
                }
              >
                Clear
              </button>
            </div>
          </section>

          {/* Search */}
          <section className="card search-card">
            <input
              className="search-input"
              value={skillSearch}
              onChange={(e) => setSkillSearch(e.target.value)}
              placeholder="Search skills"
            />
            <div className="search-actions">
              <button className="btn" onClick={searchBySkill}>
                Search Skill
              </button>
              <button className="btn" onClick={fetchAll}>
                Show All
              </button>
            </div>
          </section>

          {/* Table */}
          <section className="card table-card">
            {loading ? (
              <div className="empty">Loading...</div>
            ) : users.length === 0 ? (
              <div className="empty">No users found.</div>
            ) : (
              <table className="user-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Skill to Teach</th>
                    <th>Skill to Learn</th>
                    <th>Email</th>
                    <th>Contact</th>
                    <th>Description</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td>{u.username || "—"}</td>
                      <td>{formatSkills(u.skilltoteach)}</td>
                      <td>{formatSkills(u.skilltolearn)}</td>
                      <td>{u.email || "—"}</td>
                      <td>{u.contact ? (u.contact.phone || JSON.stringify(u.contact)) : "—"}</td>
                      <td>{u.shortdescription || "—"}</td>
                      <td className="table-actions">
                        <button className="btn small" onClick={() => openEditModal(u)}>
                          Edit
                        </button>
                        <button className="btn small danger" onClick={() => deleteById(u._id)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </main>

        {/* Edit Modal */}
        {showModal && editUser && (
          <div className="modal-overlay">
            <div className="modal">
              <h3>Edit User</h3>
              <input value={editUser.username} onChange={(e) => setEditUser({ ...editUser, username: e.target.value })} />
              <input
                value={editUser.skilltoteach}
                onChange={(e) => setEditUser({ ...editUser, skilltoteach: e.target.value })}
              />
              <input
                value={editUser.skilltolearn}
                onChange={(e) => setEditUser({ ...editUser, skilltolearn: e.target.value })}
              />
              <input value={editUser.email} onChange={(e) => setEditUser({ ...editUser, email: e.target.value })} />
              <input value={editUser.contact} onChange={(e) => setEditUser({ ...editUser, contact: e.target.value })} />
              <input
                value={editUser.shortdescription}
                onChange={(e) => setEditUser({ ...editUser, shortdescription: e.target.value })}
              />
              <div className="modal-actions">
                <button className="btn" onClick={() => { setShowModal(false); setEditUser(null); }}>
                  Cancel
                </button>
                <button className="btn primary" onClick={saveEdit}>
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
